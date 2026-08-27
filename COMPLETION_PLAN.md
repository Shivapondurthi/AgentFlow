# Agentflow_AI — Project Completion Plan

**Companion to:** `project_overview.txt` (the SDD specification — single source of truth for *what*)
**This document owns:** the *how* and the *order* — sequencing, exit criteria, and the decisions that override the spec.
**Status date:** 2026-08-26
**Goal:** a fully functional app — an operator can describe an automation in plain English, watch it become a graph, execute it through the agent chain, and see every agent event stream live with a full audit trail.

---

## 1. The core idea, in one paragraph

Agentflow_AI is an **operator console for agentic automation**. A user writes a plain-English prompt ("when an invoice email arrives, log it to a sheet and ping #finance"). An AI generator turns that into a **graph** of trigger / action / AI / logic nodes, rendered on a React Flow canvas. The same graph is then **executed on the backend by five cooperating agents** — a planner that orders the work, an executor that calls the real integration, a validator that checks required fields, a recovery agent that classifies failures and decides retry-vs-escalate, and a monitor that emits timeline events. Every step is persisted as an execution log and streamed to the browser over Socket.IO. The differentiator versus n8n or Zapier is that **explicit agentic layer** on top of the workflow engine: the run is not a dumb sequence, it is a supervised one.

Three consequences shape every phase below:

- **The graph is the contract.** Frontend node shape, backend executor, and AI generator output must agree exactly, or the product silently breaks. This is locked in §4.
- **The timeline is the product.** If an operator cannot see *why* a run failed, the agentic layer is worthless. One log row per agent event is non-negotiable.
- **Degradation must be graceful.** No API key, no Redis, no OAuth app should ever mean "app won't start". Every external dependency needs a working fallback.

---

## 2. Where the build actually stands

Verified by reading every file in `client/` and `server/` on 2026-08-26.

### Built and working

| Area | Detail |
|---|---|
| Repo scaffold | `client/` (Next 15 Pages Router, React 19, Tailwind 3, Zustand 4, Axios, `@xyflow/react` 12, `socket.io-client`, lucide-react) and `server/` (Express 4, `@supabase/supabase-js`, bcryptjs, jsonwebtoken, helmet, morgan, compression, cors, dotenv, express-validator, express-rate-limit) |
| Server core | `app.js` with helmet, CORS pinned to `CLIENT_URL`, 2 MB JSON limit, compression, morgan, `GET /api/health` reporting `dataLayer`, a 404 handler and `errorHandler` |
| Data layer | `config/db.js` — Supabase client when configured, in-memory `Map` store when not; `isSupabaseEnabled()` gate |
| Auth vertical slice | Functionally complete: `authRoutes` (rate limit 50/15 min, express-validator rules), `authController`, `authService` (bcrypt cost 12, JWT sign), `userModel` (dual-mode repository), `middleware/auth.js` (incl. a working `requireRole`), `validate.js`, `asyncHandler`. Canonical error codes were retrofitted in Phase 0 (task 1.6, pulled forward) |
| Socket scaffold | `config/socket.js` — JWT handshake auth, `user:<id>` rooms, `execution:subscribe` / `unsubscribe`, `emitAgentEvent`, `emitUserNotification`. Written but **not yet installable** (see blockers) |
| Client foundation | `_app.js`, landing, login, register, stub dashboard, `AppShell` (5 nav items + notifications drawer shell), `ProtectedRoute`, `MetricGrid`, `api.js` (Axios + 401 auto-logout interceptor + `apiSuccess`/`apiFailure` helpers), `socket.js` service, persisted `authStore` |
| Design tokens | `globals.css` defines `.card`, `.btn-primary`, `.btn-secondary`, `.input-field`, `.badge`; `tailwind.config.js` defines the `brand` palette. **Reuse these — do not invent new component styles.** |
| Database schema | `supabase/schema.sql` already defines **all seven tables** covering every spec field: `users`, `workflows`, `executions`, `execution_logs`, `integrations`, `notifications`, `agent_memory`. Most carry status/provider CHECK constraints, owner FKs and indexes — but `agent_memory` has no FKs, index or checks, and `updated_at` has no trigger anywhere (see 0.9) |

That schema file is the single biggest head start in the repo. Phases 2, 4, 5 and 6 need **no new migrations** — the tables are already designed and match the spec's collection list.

### Blockers — fix before anything else

1. **The server cannot boot.** `server.js` requires `./config/socket`, which requires `socket.io`. That package is absent from both `server/package.json` and `server/node_modules`. `npm start` dies with `MODULE_NOT_FOUND`.
2. **Persistence is off.** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are empty in `server/.env`, so the app silently runs on the in-memory fallback and every user is lost on restart. `schema.sql` has never been applied.
3. **No version control history.** All files are untracked; there is not a single commit. A multi-phase build without commit boundaries has no rollback.

### Missing — the actual work

Entire directories that the spec requires and that **do not exist**: `server/src/agents/`, `server/src/integrations/`, `server/src/queues/`.

- **Models:** workflow, execution, executionLog, integration, notification, agentMemory (only `userModel` exists)
- **Services:** workflow, execution, ai, integration, notification (only `authService` exists)
- **Controllers / routes:** workflow, execution, integration, notification (only auth exists)
- **Utils:** `crypto.js` for AES-256-GCM credential encryption
- **Client pages:** `/workflows`, `/workflows/builder`, `/workflows/[id]`, `/executions`, `/executions/[id]`, `/integrations`, `/settings` — of the five `AppShell` nav links, only `/dashboard` resolves, so **four of five currently 404**
- **Client components:** `WorkflowCanvas`, `NodePalette`, `NodeConfigPanel`, `PromptInputPanel`, `GraphPreviewPanel`, `WorkflowToolbar`, real `NotificationsDrawer`, `ExecutionTimeline`
- **Client state:** `workflowStore`
- **Project-wide:** no tests, no seed script, no single-command dev runner, no README

### Honest completion estimate

| Spec phase | State |
|---|---|
| Phase 1 — setup, auth, shell | ~85% (auth done; `/settings` missing; dashboard is a stub) |
| Phase 2 — workflow CRUD + canvas | 0% |
| Phase 3 — AI generation | 0% |
| Phase 4 — agent orchestration | 0% |
| Phase 5 — integrations | 0% (schema table exists) |
| Phase 6 — queues, real-time, notifications | ~10% (socket scaffold written, uninstallable) |

**Overall: roughly 15% of the spec is implemented.** The 15% is high quality and the patterns are right — the auth slice is a good template to copy for every later slice.

---

## 3. Locked decisions (these override `project_overview.txt`)

Confirmed 2026-08-26. Each one resolves a genuine fork in the road.

### D1 — Supabase/Postgres is the database, not MongoDB

The spec names MongoDB and Mongoose throughout. The code went a different way and that pivot is now **canonical**. Reasons: `schema.sql` already models all seven tables with real constraints, the `userModel` repository pattern already gives clean dual-mode access, and the Postgres checks (status enums, provider enums) enforce spec rules the DB layer would otherwise have to police in JS.

**Consequence:** every mention of MongoDB, Mongoose, "collections", or `never call Mongo from a controller` in the spec reads as Supabase/Postgres, "tables", and `never call Supabase from a controller`. Access stays behind the model layer so the swap remains possible. Phase 7 amends the spec text.

Two sub-decisions ride along with this one. **Model files use the existing `camelCaseModel.js` convention** (`workflowModel.js`, not the spec's `Workflow.js`), matching the `userModel.js` already on disk — the spec's PascalCase names were Mongoose-schema names and no longer apply. And **`agentMemoryModel.js` is added**, closing a hole in the spec, which requires an AgentMemory collection but never lists a model file for it.

### D2 — Integrations are mock-first behind a real adapter seam

Real OAuth for Gmail, Slack, Discord and Sheets means registering four developer apps and holding eight secrets before a single workflow can run. Instead: build `baseIntegration.js` and give every provider **two modes** — `mock` (log the call, return a deterministic fake response) when secrets are absent, `live` when they are present. Mode is per-provider and surfaced in the UI and the execution timeline.

**Consequence:** the app is end-to-end functional today, and going live later is a config change, not a rewrite. The OAuth endpoints in the spec are still built — they just short-circuit to a mock connection when no client secret exists.

### D3 — Deterministic AI generation first, LLM keys later

The rule-based builder is not a fallback afterthought, it is **Phase 3's primary deliverable**, built behind a provider interface. OpenRouter and Gemini slot in as `provider` implementations the moment a key appears in `.env`.

**Consequence:** prompt-to-workflow demos with zero API keys and zero cost, and the LLM path inherits a schema validator that was already proven against deterministic output. Every generation response reports which provider produced it.

### D4 — Redis is optional

Per the spec's own instruction, `queues/executionQueue.js` uses BullMQ on Redis when `REDIS_URL` is set and an in-process queue when it is not. Both paths must be tested in Phase 6.

### D5 — Light theme only; the theme toggle is a stub

The spec contradicts itself: the landing page requires "dark theme support" while the UI section mandates a "clean, light-themed" operator console, and `globals.css` hard-codes `bg-slate-50 text-slate-900` on `body`. Resolution: **ship light-only.** `/settings` still renders a theme control, disabled and labelled as planned, so the spec's settings surface is honoured without a full dark palette audit across seven new pages.

**Consequence:** no `dark:` variants are written in Phases 1–6. If dark mode is wanted later it is one focused pass over the shared tokens in `globals.css`, not a retrofit of every component — which is exactly why every page must use `.card` / `.btn-primary` / `.input-field` rather than raw colour classes.

### D6 — The validation agent checks input config, not output fields

The spec says "Validation Agent: Verifies required **output** fields." This plan validates required **input** fields — diffing `data.requiredFields` against `data.config` *before* the node runs.

**Why:** catching a missing Slack channel before the API call produces an actionable `MISSING_FIELDS` error the recovery agent can escalate, whereas checking after the call means the failure already happened and the diagnosis is guesswork. Output-shape checking still occurs, as part of the execution agent's result handling.

**Consequence:** `MISSING_FIELDS` means "the operator did not finish configuring this node", and `requiredFields` on the node contract (§4) is what makes it possible.

### Process rule carried over from the spec

The spec's Codex instructions require reporting **the list of files created or changed at the end of every phase**. That is treated as a standing exit criterion for all eight phases below and is not repeated in each one.

---

## 4. Cross-cutting contracts

Fix these once, here, before Phase 2. Drift in any one of them is the most likely way this build breaks.

### API response envelope

Already established in `app.js` — every route conforms, no exceptions:

```
Success:  { "success": true,  "data": <payload> }
Failure:  { "success": false, "error": { "code": "UPPER_SNAKE", "message": "human readable" } }
```

The shape is already established in `app.js` and `errorHandler.js`, and the client already depends on it: `api.js` reads `error.response.data.error.message`. Note that `validate.js` adds a third key, `details`, for field-level validation errors — that is allowed.

### Canonical error codes

`VALIDATION_ERROR` · `UNAUTHORIZED` · `FORBIDDEN` · `NOT_FOUND` · `CONFLICT` · `RATE_LIMIT` · `INTEGRATION_NOT_CONNECTED` · `AUTH_EXPIRED` · `API_FAILURE` · `MISSING_FIELDS` · `TRANSIENT` · `INTERNAL_ERROR`

The middle group doubles as the recovery agent's failure taxonomy, so classification and HTTP surfacing share one vocabulary. `RATE_LIMIT` is spelled to match the spec's taxonomy exactly.

**Implemented in Phase 0.** `server/src/utils/httpError.js` provides a factory per code, `errorHandler` maps status → code with no `REQUEST_ERROR` default left anywhere, and `middleware/rateLimit.js` exists so `express-rate-limit` cannot answer 429 in plain text and bypass the envelope. Every code above is now reachable and smoke-tested. **Throw through the helpers; never hand-build an error object** — that is how the vocabulary stays closed.


### Node contract (the most important object in the system)

The AI generator emits it, the canvas renders it, the config panel edits it, the execution agent runs it. One shape:

```js
{
  id: "node_1",
  type: "trigger" | "action" | "ai" | "logic",
  position: { x: 0, y: 0 },
  data: {
    label: "Send Slack message",
    provider: "slack" | "gmail" | "discord" | "google-sheets" | "openrouter" | "gemini" | null,
    operation: "postMessage",
    config: { channel: "#finance", text: "..." },
    requiredFields: ["channel", "text"]   // validation agent reads this
  }
}
```

Edges: `{ id, source, target, animated: true }`.

`requiredFields` living on the node is what lets the validation agent stay pure — it needs no provider knowledge, it just diffs `requiredFields` against `config`.

### Agent event contract

Streamed over Socket.IO **and** persisted to `execution_logs`, so the live timeline and the reloaded timeline render from the same shape:

```js
{
  executionId, workflowId, nodeId,
  agent: "planner" | "execution" | "validation" | "recovery" | "monitoring",
  level: "info" | "warning" | "error" | "success",
  message: "…",
  metadata: {},
  createdAt: "ISO-8601"
}
```

This camelCase shape is the **API and socket** contract. The `execution_logs` table is snake_case (`execution_id`, `node_id`, `created_at`), so `executionLogModel` owns the mapping in both directions — that translation is the single thing standing between the two timelines matching, and Phase 6's exit criterion tests it directly.

### Layering rules (from the spec, enforced in review)

Controllers parse and shape only, never touching the database. Services own all business logic. Agents are pure — no HTTP, no DB, no direct integration calls; they receive a context object and return a result plus events. Integrations sit behind `baseIntegration`. Every secret comes from `process.env`.

---

## 5. Phase-by-phase plan

Each phase ends in something demonstrable, gets its own commit, and must satisfy its exit criteria before the next begins. Phase numbering matches the spec; **Phase 0** and **Phase 7** are additions this plan makes.

### Phase 0 — Stabilize and unblock

*Nothing else can proceed until the server boots and data survives a restart.*

| # | Task | Files |
|---|---|---|
| 0.1 | Add `socket.io` to server dependencies and install | `server/package.json` |
| 0.2 | Confirm boot: `GET /api/health` → 200 | — |
| 0.3 | Create the Supabase project, run `schema.sql` in the SQL editor, fill `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | `server/.env`, `supabase/schema.sql` |
| 0.4 | Generate a 32-byte hex `CREDENTIAL_ENCRYPTION_KEY` and a strong `JWT_SECRET` | `server/.env` |
| 0.5 | Root `package.json` with a zero-dependency dev runner so one `npm run dev` starts both apps | `package.json` (new), `scripts/dev.js` (new) |
| 0.6 | `README.md` quickstart: prerequisites, env setup, run, verify | `README.md` (new) |
| 0.7 | Smoke script: health → register → login → me, asserting the envelope | `server/scripts/smoke.js` (new) |
| 0.8 | Confirm `.gitignore` covers `node_modules`, `.env`, `server.log`; make the initial commit | `.gitignore` |
| 0.9 | Schema hardening: add FKs + an index to `agent_memory`, an owner index to `integrations`, and a shared `set_updated_at` trigger for `users` / `workflows` / `integrations` (today `updated_at` never advances) | `supabase/schema.sql` |

**Deps added:** `socket.io` (server). The root stays dependency-free — `scripts/dev.js` replaces `concurrently`, so a clone needs no root `npm install`.

**Status — complete except where noted.** Delivered beyond the task list: `server/src/utils/httpError.js` plus an `errorHandler` rewrite (task 1.6 pulled forward, because the smoke test proved duplicate-email and bad-password both returned `REQUEST_ERROR` instead of `CONFLICT` / `UNAUTHORIZED`); `middleware/rateLimit.js`, because `express-rate-limit`'s default 429 is `text/plain` and silently broke the envelope the Axios layer parses; `config/socket.js` rewritten so a missing `socket.io` module degrades to no-op emitters instead of killing boot; `config/env.js` now loads `.env` by absolute path (cwd-relative loading gave the root and `server/` two different configs) and refuses to boot in production on a placeholder `JWT_SECRET`; `scripts/generate-keys.js`; `README.md`; `client/.env.example`; and FK/index/trigger hardening in `schema.sql` with an `ensure_fk` helper that retro-fits all eleven foreign keys by column rather than by constraint name. Smoke: **27/27 passing**.

**Still open:** task 0.3 needs the Supabase project created by hand, so `dataLayer` currently reports `memory-fallback` and the restart-persistence criterion is unverified. Task 0.1's `npm install` has not run in this environment (blocked registry), so `socket.io` is declared but absent and real-time logs as disabled at boot — `npm run install:all` on a normal machine clears it. Task 0.8's commit is being handled outside this environment. `schema.sql` is statically verified but has never been executed against a live Postgres.

**Exit criteria:** `npm run dev` starts both apps cleanly · `/api/health` reports `dataLayer: "supabase"` · register → login → dashboard works and **the account still exists after a server restart** · smoke script passes · one commit exists.

---

### Phase 1 (completion) — Close out auth and the shell

*Small remainder. Kill the 404s so the app feels whole.*

| # | Task | Files |
|---|---|---|
| 1.1 | `/settings` page: profile, role, config-health indicators (data layer, JWT, encryption key, Redis, AI provider), **security controls** (change password, active-session/token info) and a **disabled theme control** per D5 | `client/src/pages/settings.js` |
| 1.2 | Extend `GET /api/health` with a `config` block reporting **booleans only** for key presence — never values | `server/src/app.js` |
| 1.3 | Thin placeholder pages for `/workflows`, `/executions`, `/integrations` so no nav link 404s | `client/src/pages/…` |
| 1.4 | Role support in `ProtectedRoute` (`admin` \| `operator`), pairing with the `requireRole` already present server-side | `client/src/components/ProtectedRoute/index.js` |
| 1.5 | Shared `EmptyState` and `Skeleton` components — every later page needs them | `client/src/components/…` (new) |
| 1.6 | ~~Error-code retrofit~~ — **done in Phase 0.** `errorHandler` maps status → canonical code, `authService` throws through `httpError` helpers, and `middleware/rateLimit.js` keeps 429 inside the envelope | ✅ `server/src/utils/httpError.js`, `middleware/errorHandler.js`, `middleware/rateLimit.js`, `services/authService.js` |

**Exit criteria:** all five sidebar links resolve · `/settings` shows real config health · duplicate registration returns `CONFLICT` and bad login returns `UNAUTHORIZED` · no console errors · never logs or returns a secret value.

---

### Phase 2 — Workflow CRUD and the canvas

*The biggest frontend phase. Copy the auth slice's layering exactly.*

**Backend**

| # | Task |
|---|---|
| 2.1 | `workflowModel` — dual-mode repository, **every query scoped by `owner_id`** |
| 2.2 | `workflowService` — CRUD, search, pagination, filtering, duplicate, `version` increment on update, and full round-trip of **`trigger_config`** and **`tags`** (both columns already exist and are spec-required) |
| 2.3 | `workflowController` + `workflowRoutes` with express-validator on body and query |
| 2.4 | `GET /api/workflows/dashboard` — aggregated workflow and execution stats |

Endpoints, exactly as specified: `GET /api/workflows` (paginated, filterable, searchable) · `POST /api/workflows` · `GET /api/workflows/:id` · `PUT /api/workflows/:id` · `POST /api/workflows/:id/duplicate` · `DELETE /api/workflows/:id` · `GET /api/workflows/dashboard`.

**Frontend**

| # | Task |
|---|---|
| 2.5 | `workflowStore` (Zustand) — current graph, dirty flag, selected node |
| 2.6 | `/workflows` — list with search, status filter, pagination, create and delete |
| 2.7 | `WorkflowCanvas` — React Flow, four custom node types, animated edges, connect and delete |
| 2.8 | `NodePalette` — drag-to-create, grouped by node type |
| 2.9 | `NodeConfigPanel` — right panel, schema-driven fields for the selected node |
| 2.10 | `WorkflowToolbar` — save, duplicate, rename, status toggle, dirty indicator |
| 2.11 | `/workflows/[id]` — palette left, canvas center, config right |
| 2.12 | Replace dashboard stubs with real `/api/workflows/dashboard` numbers |
| 2.13 | **Trigger config + tags UI** — a trigger section on the editor (manual / schedule / webhook) writing `trigger_config`, plus tag add/remove and tag filtering on the list page |

**Deps:** none new — `@xyflow/react` is already installed.

**Exit criteria:** create a workflow in the UI, drag in three nodes, connect them, configure each, save, hard-reload → **the graph returns exactly as saved** · trigger config and tags survive the same round-trip · duplicate produces an independent copy at version 1 · deleting is scoped (another user's ID returns `NOT_FOUND`, not their data) · dashboard shows real counts.

**Watch out:** React Flow v12 needs an explicit parent height or the canvas renders 0px. Debounce autosave; do not write on every node drag.

---

### Phase 3 — Prompt-to-workflow generation

| # | Task |
|---|---|
| 3.1 | `aiService` with a provider interface and `resolveProvider()` → `openrouter` \| `gemini` \| `deterministic` |
| 3.2 | Deterministic builder: intent keywords → template graphs for the four spec scenarios (send email, invoice routing, Slack/Discord notify, sheet append) |
| 3.3 | **Graph normalizer/validator** — coerce any provider output to §4's node contract; reject unknown node types, invent missing positions, drop dangling edges. Never trust raw LLM JSON. |
| 3.4 | `POST /api/workflows/generate` → `{ nodes, edges, meta: { provider, confidence } }` |
| 3.5 | OpenRouter adapter (primary when `OPENROUTER_API_KEY` set) with a strict JSON-shape system prompt |
| 3.6 | Gemini adapter (fallback when `GEMINI_API_KEY` set) |
| 3.7 | `/workflows/builder` — `PromptInputPanel`, `GraphPreviewPanel`, canvas, toolbar, "Save as workflow" |
| 3.8 | Provider badge in the UI so the operator always knows what generated the graph |

**Deps:** `@google/generative-ai` (server, optional — OpenRouter needs only `fetch`).

**Exit criteria:** with **no keys configured**, five sample prompts each produce a valid, runnable, connected graph · the badge reads `deterministic` · adding a key switches the provider with no code change · malformed LLM JSON degrades to deterministic instead of 500-ing · a generated graph saves and reopens in the Phase 2 editor.

---

### Phase 4 — Agent orchestration and execution lifecycle

*The heart of the product. Do not start before Phase 2 persists graphs reliably.*

| # | Task |
|---|---|
| 4.1 | `plannerAgent` — topological node order from edges + a confidence score |
| 4.2 | `executionAgent` — run one node via `integrationService` or `aiService` |
| 4.3 | `validationAgent` — diff `data.requiredFields` against `data.config`, emit `MISSING_FIELDS` |
| 4.4 | `recoveryAgent` — classify into `MISSING_FIELDS` \| `API_FAILURE` \| `AUTH_EXPIRED` \| `RATE_LIMIT` \| `TRANSIENT`, decide `retry_with_backoff` vs `escalate` |
| 4.5 | `monitoringAgent` — emit one timeline event per step |
| 4.6 | `orchestrator.js` — chain the five agents, probe LangGraph, report `langGraph: 'available' \| 'not-installed'` per run |
| 4.7 | `executionModel`, `executionLogModel` (owns the camelCase ↔ snake_case mapping from §4), `agentMemoryModel` |
| 4.8 | `executionService` — status machine, runtime workflow snapshot, duration, `retryCount`, **`current_node` updated as the run advances** (this is what resume reads to continue from), and **one `execution_logs` row per agent event** |
| 4.9 | **Wire `agent_memory` for real** — planner writes its confidence score, executor writes each node's output under `{agentId, key, value}` so downstream nodes can reference upstream results, recovery reads prior attempts. Without this the table stays dead and node-to-node data flow is impossible |
| 4.10 | `executionController` + `executionRoutes` |
| 4.11 | `/executions` — list with status badges, duration, filter, sort, pagination |
| 4.12 | `/executions/[id]` — timeline with colour-coded agent badges, pause/resume/cancel |

Endpoints: `POST /api/workflows/:id/execute` · `GET /api/executions` · `GET /api/executions/:id` · `GET /api/executions/:id/timeline` · `POST /api/executions/:id/pause` · `POST /api/executions/:id/resume` · `POST /api/executions/:id/cancel`.

Status machine: `PENDING → RUNNING → COMPLETED | FAILED | RETRYING | PAUSED | CANCELLED`. The `workflow_snapshot` is written **at run start and never mutated** — editing a workflow must not rewrite history.

*The spec also requires live Socket.IO updates on the `/executions` list; that arrives in 6.6 once the socket layer exists.*

**Deps:** `@langchain/langgraph` (server, optional — the orchestrator must work without it).

**Exit criteria:** executing a saved workflow completes and persists · the timeline contains **at least one log per agent** · `current_node` tracks the live position and a paused run resumes from it rather than restarting · `agent_memory` has rows after a run, and a node can consume an upstream node's output · a deliberately misconfigured node yields `MISSING_FIELDS` and an escalate decision, not a crash · a transient failure retries with visible backoff · pause/resume/cancel each move status correctly · agents contain no HTTP or DB imports (grep-verifiable).

---

### Phase 5 — Integrations, mock-first (per D2)

| # | Task |
|---|---|
| 5.1 | `utils/crypto.js` — AES-256-GCM encrypt/decrypt with `CREDENTIAL_ENCRYPTION_KEY`, random IV per record, **no plaintext ever logged** |
| 5.2 | `baseIntegration.js` — `{ provider, operations, connect(), test(), execute(op, config, credentials) }` |
| 5.3 | Gmail adapter — `sendMail`, `readMail` (mock + live) |
| 5.4 | Slack adapter — `postMessage`, `subscribeEvents` (mock + live) |
| 5.5 | Discord adapter — `postBotMessage` (mock + live) |
| 5.6 | Google Sheets adapter — `appendRow`, `readRange` (mock + live) |
| 5.7 | `integrationModel` + `integrationService` — encrypted token storage, **per-connection `scopes` persisted and surfaced** (spec-required column), mode resolution, expiry checks |
| 5.8 | OAuth routes; short-circuit to a mock connection when no client secret exists |
| 5.9 | `/integrations` — four provider cards, connect/reconnect/disconnect, status, clear **mock vs live** badge |

Endpoints: `GET /api/integrations` · `GET /api/integrations/status` · `GET /api/integrations/oauth/:provider/start` · `GET /api/integrations/oauth/:provider/callback` · `GET /api/integrations/oauth/error` · `POST /api/integrations`.

**Deps:** `googleapis` (server, only needed for live Gmail/Sheets).

**Exit criteria:** connect mock Slack → run a notify workflow → the mock send is logged and the timeline shows success · **disconnect it and the timeline shows `INTEGRATION_NOT_CONNECTED`, not a 500** · an expired token surfaces `AUTH_EXPIRED` · encrypt/decrypt round-trips · `grep` finds no logged credential · switching a provider to live requires only `.env` changes.

---

### Phase 6 — Queues, real-time streaming, notifications

| # | Task |
|---|---|
| 6.1 | `queues/executionQueue.js` — BullMQ + ioredis when `REDIS_URL` is set, in-process queue when not |
| 6.2 | Worker that consumes execution jobs; BullMQ backoff honours the recovery agent's decision |
| 6.3 | Wire `emitAgentEvent` into the service layer so **every** agent step streams (agents stay pure) |
| 6.4 | `notificationModel` + `notificationService` — success, failure, escalation |
| 6.5 | `GET /api/notifications`, plus `PATCH /api/notifications/:id/read` and `PATCH /api/notifications/read-all` — **declared additions**, not spec endpoints, but required by the spec's `is_read` column and the drawer's unread badge |
| 6.6 | Client socket subscribe/unsubscribe on the execution detail page **and live row updates on the `/executions` list** (spec-required), with reconnect-and-resubscribe handling |
| 6.7 | Real `NotificationsDrawer` with an unread badge, replacing the `AppShell` placeholder |
| 6.8 | Dashboard live execution feed **and the spec's separate "AI activity feed"** — recent generation and AI-node events, distinct from the execution panel |

**Deps:** `bullmq`, `ioredis` (server).

**Exit criteria:** with the execution page open, a run streams events **live with no refresh** · the `/executions` list updates status without a reload · reload shows an identical timeline from the DB, proving the camelCase ↔ snake_case mapping is correct · a notification appears in the drawer and the unread badge clears on read · the whole flow works **both** with and without `REDIS_URL` · a dropped socket reconnects and resubscribes.

---

### Phase 7 — Hardening, verification, developer experience

*The difference between "demoable" and "fully functional".*

| # | Task |
|---|---|
| 7.1 | Tests with the built-in `node:test` runner (no heavy new deps): auth + canonical error codes, workflow CRUD + ownership scoping, deterministic generator, graph normalizer, `executionLogModel` camelCase ↔ snake_case round-trip, orchestrator happy path + failure path, integration mock, crypto round-trip |
| 7.2 | `seed.js` — demo operator, three workflows, sample executions and logs |
| 7.3 | UX pass: skeleton loaders, empty states, error boundaries, responsive breakpoints on every page |
| 7.4 | Security audit against the spec checklist: bcrypt 12, JWT verification, encrypted credentials at rest, helmet, CORS pinned, rate limits, validation on every body, no secret logging, explicit integration errors |
| 7.5 | Amend `project_overview.txt` for D1–D6 so the spec stops contradicting the code |
| 7.6 | Complete `README.md`: architecture, env reference, run, test, deploy notes |
| 7.7 | Full end-to-end walkthrough of the spec's Final Expected Outcome |

**Exit criteria:** `npm test` green · a fresh clone reaches a working app in ≤ 5 commands · the spec no longer contradicts the code · **the complete spec sentence is demonstrable end to end**: describe in English → graph on canvas → save → execute through the agent chain → live agent events → automatic recovery or escalation → notification → full audit trail.

---

## 6. Sequencing and dependencies

```
Phase 0  ──►  Phase 1  ──►  Phase 2  ──┬──►  Phase 3  ──┐
(unblock)     (shell)      (CRUD +     │   (generation) │
                           canvas)     │                ├──►  Phase 4  ──►  Phase 6  ──►  Phase 7
                                       └──►  Phase 5  ──┘   (orchestration) (realtime)   (harden)
                                            (integrations)
```

Phase 2 is the true gate: generation has nowhere to save without it, and orchestration has nothing to run. Phases 3 and 5 are independent of each other and can be built in either order or in parallel. Phase 4 needs both (it executes graphs from 3 against providers from 5). Phase 6 needs 4 to have events worth streaming.

**Recommended review checkpoints:** after Phase 0 (it boots and persists), after Phase 2 (the editor is real), after Phase 4 (the agent chain runs), after Phase 7 (done).

---

## 7. Risk register

| Risk | Impact | Mitigation |
|---|---|---|
| Node-contract drift between generator, canvas and executor | High — silent breakage across three layers | §4 is the single definition; Phase 3's normalizer is the only writer of node objects; test it |
| LLM returns malformed JSON | Medium — generation 500s | Normalizer validates and coerces; fall back to deterministic rather than error |
| Agents accumulate HTTP/DB imports as shortcuts | High — orchestration becomes untestable | Grep for `require('axios'\|'../config/db')` inside `agents/` as a Phase 4 exit check |
| Silent in-memory fallback masks missing config | Medium — "my data vanished" | `/api/health` already exposes `dataLayer`; surface it on `/settings` in Phase 1.1 |
| React Flow v12 canvas renders 0px | Low, very common | Explicit parent height in `WorkflowCanvas` |
| Credential leakage into logs | Critical | Encrypt at rest, log provider + operation only, grep audit in 7.4 |
| Execution history mutates when a workflow is edited | Medium — audit trail worthless | `workflow_snapshot` written once at run start, never updated |
| `agent_memory` gets created but never used | Medium — a required table stays dead and nodes can't consume upstream output | Task 4.9 wires it explicitly and Phase 4's exit criteria test for rows |
| Error codes stay as `REQUEST_ERROR` because the auth slice "already works" | Medium — the client can never branch on a code | ✅ Closed in Phase 0 via `httpError.js` + `errorHandler` map, smoke-tested |
| Scope creep into a real n8n | High — nothing ships | Exit criteria are the definition of done; extras go in a backlog, not a phase |

---

## 8. Complete dependency additions

| Phase | Package | Side | Required? |
|---|---|---|---|
| 0 | `socket.io` | server | **Yes — fixes the boot blocker** |
| 0 | `concurrently` | root (dev) | Convenience |
| 3 | `@google/generative-ai` | server | Optional (Gemini path) |
| 4 | `@langchain/langgraph` | server | Optional (orchestrator must run without it) |
| 5 | `googleapis` | server | Optional (live Gmail/Sheets) |
| 6 | `bullmq`, `ioredis` | server | Yes (in-memory fallback still required) |

No frontend dependencies need to be added — `@xyflow/react`, `socket.io-client`, `zustand`, `axios` and `lucide-react` are already installed.
