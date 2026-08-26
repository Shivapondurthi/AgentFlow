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

create index if not exists users_email_idx on public.users (lower(email));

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
  workflow_id uuid not null,
  node_id text,
  agent text not null check (agent in ('planner','execution','validation','recovery','monitoring')),
  level text not null check (level in ('info','warning','error','success')),
  message text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists execution_logs_execution_idx on public.execution_logs (execution_id);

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

-- Notifications (Phase 6)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  workflow_id uuid,
  execution_id uuid,
  type text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_owner_idx on public.notifications (owner_id);

-- AgentMemory (Phase 4)
create table if not exists public.agent_memory (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid,
  execution_id uuid,
  agent_id text not null,
  key text not null,
  value jsonb,
  confidence_score numeric,
  created_at timestamptz not null default now()
);
