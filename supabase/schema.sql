-- Agentflow_AI Supabase schema (Phase 1)
-- Run this in the Supabase SQL editor for your project.

create extension if not exists "pgcrypto";

-- Users (JWT auth handled by our Express API, bcrypt cost 12)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'operator' check (role in ('admin', 'operator')),
  last_login timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- `email text not null unique` above is case-sensitive, so Ada@x.com and
-- ada@x.com could both exist. The API lowercases before every write and lookup,
-- but the database should not have to trust it. This unique index enforces it
-- and serves the case-insensitive lookups too, which is why the older
-- non-unique users_email_idx is dropped.
create unique index if not exists users_email_lower_key on public.users (lower(email));
drop index if exists public.users_email_idx;

-- Workflows (Phase 2)
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  description text default '',
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'archived')),
  trigger_config jsonb not null default '{}'::jsonb,
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workflows_owner_idx on public.workflows (owner_id);

-- Executions (Phase 4)
create table if not exists public.executions (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  owner_id uuid not null references public.users(id) on delete cascade,
  workflow_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'PENDING' check (status in ('PENDING','RUNNING','COMPLETED','FAILED','RETRYING','PAUSED','CANCELLED')),
  current_node text,
  start_time timestamptz,
  end_time timestamptz,
  duration integer,
  inputs jsonb default '{}'::jsonb,
  outputs jsonb default '{}'::jsonb,
  error jsonb,
  retry_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists executions_owner_idx on public.executions (owner_id);
create index if not exists executions_workflow_idx on public.executions (workflow_id);

-- ExecutionLogs (Phase 4/6)
create table if not exists public.execution_logs (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid not null references public.executions(id) on delete cascade,
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  node_id text,
  agent text not null check (agent in ('planner','execution','validation','recovery','monitoring')),
  level text not null check (level in ('info','warning','error','success')),
  message text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists execution_logs_execution_idx on public.execution_logs (execution_id);
create index if not exists execution_logs_agent_idx on public.execution_logs (execution_id, agent);

-- Integrations (Phase 5)
create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  provider text not null check (provider in ('gmail','slack','google-sheets','discord','openrouter','gemini')),
  is_connected boolean not null default false,
  scopes text[] not null default '{}',
  credentials text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);

create index if not exists integrations_owner_idx on public.integrations (owner_id);

-- Notifications (Phase 6)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  workflow_id uuid references public.workflows(id) on delete cascade,
  execution_id uuid references public.executions(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_owner_idx on public.notifications (owner_id);

-- AgentMemory (Phase 4)
-- Agents read this back mid-run keyed by (execution_id, agent_id, key), so the
-- composite index below is the hot path, not an afterthought.
create table if not exists public.agent_memory (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid references public.workflows(id) on delete cascade,
  execution_id uuid references public.executions(id) on delete cascade,
  agent_id text not null,
  key text not null,
  value jsonb,
  confidence_score numeric,
  created_at timestamptz not null default now()
);

create index if not exists agent_memory_lookup_idx on public.agent_memory (execution_id, agent_id, key);
create index if not exists agent_memory_workflow_idx on public.agent_memory (workflow_id);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- The API sets updated_at on some writes and forgets it on others, so the
-- column drifts. A trigger makes it trustworthy no matter who runs the UPDATE.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists workflows_set_updated_at on public.workflows;
create trigger workflows_set_updated_at
  before update on public.workflows
  for each row execute function public.set_updated_at();

drop trigger if exists integrations_set_updated_at on public.integrations;
create trigger integrations_set_updated_at
  before update on public.integrations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Retro-fit for databases created before this revision
-- `create table if not exists` is a no-op on an existing table, so foreign keys
-- added in a later revision never land on a database that already ran an earlier
-- copy of this file. ensure_fk() closes that gap for every FK in the schema.
--
-- It tests whether the column already participates in a single-column foreign
-- key rather than testing for a constraint *name*: a database whose FK was
-- hand-created under a different name would otherwise receive a second,
-- duplicate constraint, since postgres happily allows identical FKs under
-- distinct names.
--
-- If a call fails with a foreign-key violation you have orphan rows (children
-- pointing at parents that no longer exist) — delete those rows, then re-run.
-- ---------------------------------------------------------------------------
create or replace function public.ensure_fk(
  child regclass,
  child_column text,
  parent regclass
)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  constraint_name text;
begin
  if exists (
    select 1
    from pg_constraint c
    join pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = c.conkey[1]
    where c.conrelid = child
      and c.contype = 'f'
      and cardinality(c.conkey) = 1
      and a.attname = child_column
  ) then
    return;
  end if;

  select format('%s_%s_fkey', cl.relname, child_column)
    into constraint_name
    from pg_class cl
   where cl.oid = child;

  execute format(
    'alter table %s add constraint %I foreign key (%I) references %s (id) on delete cascade',
    child::text,
    constraint_name,
    child_column,
    parent::text
  );
end;
$$;

select public.ensure_fk('public.workflows'::regclass,      'owner_id',     'public.users'::regclass);
select public.ensure_fk('public.executions'::regclass,     'owner_id',     'public.users'::regclass);
select public.ensure_fk('public.executions'::regclass,     'workflow_id',  'public.workflows'::regclass);
select public.ensure_fk('public.execution_logs'::regclass, 'execution_id', 'public.executions'::regclass);
select public.ensure_fk('public.execution_logs'::regclass, 'workflow_id',  'public.workflows'::regclass);
select public.ensure_fk('public.integrations'::regclass,   'owner_id',     'public.users'::regclass);
select public.ensure_fk('public.notifications'::regclass,  'owner_id',     'public.users'::regclass);
select public.ensure_fk('public.notifications'::regclass,  'workflow_id',  'public.workflows'::regclass);
select public.ensure_fk('public.notifications'::regclass,  'execution_id', 'public.executions'::regclass);
select public.ensure_fk('public.agent_memory'::regclass,   'workflow_id',  'public.workflows'::regclass);
select public.ensure_fk('public.agent_memory'::regclass,   'execution_id', 'public.executions'::regclass);
