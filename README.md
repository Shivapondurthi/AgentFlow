# Agentflow_AI

Describe an automation in plain English and get back a workflow that actually runs. A chain of cooperating agents plans the workflow, executes it node by node, validates each result, recovers from failures on its own, and reports what happened while it happens.

The project is built spec-first: [`project_overview.txt`](project_overview.txt) is the source of truth for what gets built, and [`COMPLETION_PLAN.md`](COMPLETION_PLAN.md) is the phased route from here to a fully functional app. Read the plan before adding anything substantial — it records the decisions that override the spec and why.

**Current state: end of Phase 0.** Auth works end to end, the app shell renders, and the server boots cleanly. The workflow editor, the agent chain, and the integrations are Phases 2 through 6.

## Prerequisites

Node.js 20 or newer, and nothing else. The version matters: the tooling uses `node --watch` and the global `fetch`, both of which need 20+. Check with `node --version`.

A Supabase project is strongly recommended but not required to start — see [Database](#database) for what you lose without one.

## Quickstart

```bash
npm run install:all     # installs server/ and client/ (the root has no dependencies)
npm run keys            # generates JWT_SECRET + CREDENTIAL_ENCRYPTION_KEY into server/.env
npm run dev             # starts the API on :5000 and the UI on :3000
```

Then open http://localhost:3000, register an account, and you land on the dashboard.

`npm run keys` creates `server/.env` from `server/.env.example` if it is missing, fills in any blank or placeholder secret, and never prints the values it wrote. It leaves existing secrets alone unless you pass `--force`. Rotating is destructive: a new `JWT_SECRET` logs every user out, and a new `CREDENTIAL_ENCRYPTION_KEY` makes stored OAuth credentials permanently undecryptable.

`npm run dev` runs both apps in one terminal with `[server]` and `[client]` prefixes, and Ctrl+C stops both. It is deliberately dependency-free — no `concurrently` to install — so the root `package.json` needs no `npm install` of its own. To run just one side, use `npm run dev:server` or `npm run dev:client`.

## Database

Without Supabase configured the server falls back to an in-memory store. Everything works, but **all data is lost on restart**, so registering an account and then restarting the server means the account is gone. The server prints a loud warning at boot when it is in this mode, and `/api/health` reports `dataLayer: "memory-fallback"`.

To get real persistence, create a project at [supabase.com](https://supabase.com), open the SQL editor, paste in [`supabase/schema.sql`](supabase/schema.sql) and run it. Then copy the URL and the **service role** key from Project Settings → API into `server/.env`:

```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

Restart the server and `/api/health` should report `dataLayer: "supabase"`.

The service role key bypasses row-level security, which is intentional here — authorization is enforced in the Express layer by owner scoping, and the key never reaches the browser. Keep it server-side only.

`schema.sql` is idempotent and safe to re-run — every statement in it is guarded. It creates all seven tables, and its trailing `ensure_fk` calls retro-fit all eleven foreign keys onto a database that was created from an earlier revision of the file, matching on the column rather than the constraint name so a hand-named constraint does not get duplicated. The file has been statically verified but not executed against a live Postgres; the Supabase SQL editor will report any error immediately if one slipped through.

## Verify

```bash
curl http://localhost:5000/api/health
npm run smoke
```

The smoke script boots the app in-process on a random port and runs 27 assertions across health, registration, login, the protected `/api/auth/me` route, 404 routing, and rate limiting — checking status codes, the response envelope, and the canonical error codes on every call. It exits non-zero on any failure, so it works as a pre-commit gate. Point it at an already-running server with `BASE_URL=http://localhost:5000 npm run smoke`, which skips the rate-limit section so it does not lock your dev box out for fifteen minutes.

## Configuration

Every variable lives in `server/.env` (see `server/.env.example`). Blank is valid for all of them — features degrade rather than crash — with one exception: a production boot rejects a missing or placeholder `JWT_SECRET`.

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `production` enables the secret guard and hides 5xx detail |
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:3000` | CORS allow-list origin |
| `JWT_SECRET` | insecure dev fallback | Set by `npm run keys`. Development warns on the fallback; production refuses to boot if it is missing, a known placeholder, or under 32 characters |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CREDENTIAL_ENCRYPTION_KEY` | empty | 32-byte hex for AES-256-GCM credential storage. Set by `npm run keys`. Not read by anything until Phase 5 |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | empty | Empty → in-memory fallback |
| `REDIS_URL` | empty | Reserved for the Phase 6 BullMQ queue; unused today |
| `OPENROUTER_API_KEY` / `GEMINI_API_KEY` | empty | Reserved for Phase 3 AI generation; unused today |
| `OPENROUTER_MODEL` | `anthropic/claude-3.5-sonnet` | Phase 3 |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Phase 3 |

The client reads `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL`, both of which default to localhost, so `client/.env.local` is only needed when the API lives elsewhere.

## API contract

Every response uses the same envelope, which is what makes the client's error handling uniform:

```json
{ "success": true, "data": { } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

`code` is drawn from a fixed vocabulary — `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMIT`, `INTEGRATION_NOT_CONNECTED`, `AUTH_EXPIRED`, `MISSING_FIELDS`, `API_FAILURE`, `TRANSIENT`, `INTERNAL_ERROR` — and the last five double as the recovery agent's failure taxonomy from Phase 4, which is why they are worth getting right early. Throw them with the helpers in `server/src/utils/httpError.js` rather than constructing errors by hand, and build rate limiters through `server/src/middleware/rateLimit.js`, whose only purpose is to stop `express-rate-limit` answering 429 in plain text and breaking the envelope.

Implemented so far:

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | no | Status, uptime, data layer, realtime state |
| `POST` | `/api/auth/register` | no | Create account, returns user + JWT |
| `POST` | `/api/auth/login` | no | Returns user + JWT |
| `GET` | `/api/auth/me` | yes | Current user from the bearer token |

The remaining 22 endpoints in the spec arrive with their phases: workflows and the dashboard summary in Phase 2, AI generation in Phase 3, executions in Phase 4, integrations in Phase 5, notifications in Phase 6.

## Architecture

```
client/            Next.js 15 (Pages Router), React 19, Tailwind 3, Zustand, React Flow
  src/pages/         routes — landing, login, register, dashboard
  src/components/    AppShell, ProtectedRoute, MetricGrid
  src/services/      axios instance with JWT + 401 interceptors, socket.io client
  src/store/         Zustand auth store, persisted to localStorage

server/            Express 4
  src/config/        env, Supabase client, socket.io bootstrap
  src/routes/        thin — validation rules then controller
  src/controllers/   HTTP in, HTTP out, no business logic
  src/services/      business logic
  src/models/        data access (Supabase or in-memory)
  src/middleware/    auth, validate, errorHandler, rateLimit
  src/utils/         asyncHandler, httpError
  scripts/           smoke.js, generate-keys.js

supabase/schema.sql  seven tables: users, workflows, executions, execution_logs,
                     integrations, notifications, agent_memory
```

Requests flow route → validate → controller → service → model, and each layer only talks to the next. Controllers never touch the database and models never format HTTP responses; keeping that boundary is what will let Phase 4's agents call the same services the HTTP layer does.

The other load-bearing idea is graceful degradation: no optional dependency should be a boot requirement. Two are implemented today — a missing Supabase config falls back to the in-memory store, and a missing `socket.io` module turns the real-time emitters into no-ops instead of crashing the process. Both report their state in `/api/health` under `dataLayer` and `realtime`. Phases 3, 5 and 6 add the same treatment for AI providers (falling back to deterministic template generation), Redis (falling back to an in-process queue), and each integration provider, and each should extend the health payload as it lands.

## Security

Passwords are bcrypt-hashed at cost 12 and never returned by any endpoint. JWTs are signed with `JWT_SECRET` and expire after `JWT_EXPIRES_IN`; with `NODE_ENV=production` the server refuses to start on a missing, placeholder, or too-short secret rather than signing tokens with a value that is public in this repo. `POST /api/auth/register` and `POST /api/auth/login` are rate-limited to 50 requests per 15 minutes per IP, and the 429 uses the same envelope as every other error. Login returns an identical error for an unknown email and a wrong password, so the endpoint cannot be used to enumerate accounts. `helmet` sets security headers, CORS is restricted to `CLIENT_URL`, and JSON bodies are capped at 2 MB.

Phase 5 will encrypt third-party OAuth tokens with AES-256-GCM using `CREDENTIAL_ENCRYPTION_KEY` before storing them; the key is generated already, but nothing reads it yet.

`server/.env` is gitignored, as are `*.pem`, `*.key`, `client_secret*.json`, `service-account*.json` and `token.json`. The `.env.example` templates are tracked on purpose. Never commit a real key; if one leaks, rotate it at the provider rather than only rewriting history.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Server + client together, prefixed output |
| `npm run dev:server` / `npm run dev:client` | One side only |
| `npm run install:all` | Install both workspaces |
| `npm run keys` | Generate or rotate secrets in `server/.env` |
| `npm run smoke` / `npm test` | 27-assertion end-to-end check |
| `npm start` | Production server (client needs `npm --prefix client run build` first) |
