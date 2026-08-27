#!/usr/bin/env node
/**
 * Agentflow_AI smoke test — Phase 0 verification.
 *
 * Boots the Express app in-process on an ephemeral port and exercises the
 * health check plus the full auth flow, asserting the response envelope
 * contract from COMPLETION_PLAN.md §4 on every call.
 *
 *   node scripts/smoke.js              # self-hosted (default)
 *   BASE_URL=http://localhost:5000 node scripts/smoke.js
 *
 * Exits 0 if every check passes, 1 otherwise. No dependencies — uses the
 * global fetch built into Node 20+.
 */
process.env.NODE_ENV = process.env.NODE_ENV || 'test'; // silences morgan; must precede requires

let passed = 0;
const failures = [];

const check = (label, condition, detail = '') => {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

const section = (name) => console.log(`\n${name}`);

/**
 * Accepts either `http://host:5000` or `http://host:5000/api` — every route this
 * script calls is under /api, and forgetting the suffix produced a confusing
 * wall of 404s.
 */
const normalizeBase = (raw) => {
  const trimmed = raw.replace(/\/+$/, '');
  return /\/api$/.test(trimmed) ? trimmed : `${trimmed}/api`;
};

/** Fetch returning status + parsed body, tolerating non-JSON responses. */
const call = async (base, path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON response — assertions below will catch it */
  }
  return { status: res.status, body: json };
};

const main = async () => {
  let server = null;
  const externalBase = process.env.BASE_URL;
  let base = externalBase ? normalizeBase(externalBase) : null;

  if (!base) {
    const app = require('../src/app');
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    base = `http://127.0.0.1:${server.address().port}/api`;
    console.log(`Self-hosted app on ${base}`);
  } else {
    console.log(`Testing existing server at ${base}`);
  }

  // ── Health ────────────────────────────────────────────────
  section('Health');
  const health = await call(base, '/health');
  check('GET /health returns 200', health.status === 200, `got ${health.status}`);
  check('envelope has success: true', health.body?.success === true);
  check('reports a dataLayer', typeof health.body?.data?.dataLayer === 'string', health.body?.data?.dataLayer);
  check('reports realtime status', typeof health.body?.data?.realtime?.enabled === 'boolean');

  const usingMemory = health.body?.data?.dataLayer === 'memory-fallback';
  if (usingMemory) {
    console.log('    note: in-memory fallback — set SUPABASE_URL to test real persistence');
  }

  // ── Register ──────────────────────────────────────────────
  section('Registration');
  const email = `smoke-${Date.now()}@example.com`;
  const password = 'SmokeTest123';

  const reg = await call(base, '/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Test', email, password },
  });
  check('POST /auth/register returns 201 or 200', [200, 201].includes(reg.status), `got ${reg.status}`);
  check('returns a JWT', typeof reg.body?.data?.token === 'string' && reg.body.data.token.length > 20);
  check('returns the user', reg.body?.data?.user?.email === email, reg.body?.data?.user?.email);
  check('never leaks password_hash', reg.body?.data?.user?.password_hash === undefined);

  const dupe = await call(base, '/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Test', email, password },
  });
  check('duplicate email is rejected with 409', dupe.status === 409, `got ${dupe.status}`);
  check(
    'duplicate email uses code CONFLICT',
    dupe.body?.error?.code === 'CONFLICT',
    `got ${dupe.body?.error?.code}`
  );

  const weak = await call(base, '/auth/register', {
    method: 'POST',
    body: { name: 'X', email: `weak-${Date.now()}@example.com`, password: 'short' },
  });
  check('weak password is rejected (400/422)', [400, 422].includes(weak.status), `got ${weak.status}`);
  check('validation uses code VALIDATION_ERROR', weak.body?.error?.code === 'VALIDATION_ERROR', `got ${weak.body?.error?.code}`);
  check('validation includes field details', Array.isArray(weak.body?.error?.details));

  // ── Login ─────────────────────────────────────────────────
  section('Login');
  const login = await call(base, '/auth/login', { method: 'POST', body: { email, password } });
  check('POST /auth/login returns 200', login.status === 200, `got ${login.status}`);
  check('returns a JWT', typeof login.body?.data?.token === 'string');

  const badLogin = await call(base, '/auth/login', {
    method: 'POST',
    body: { email, password: 'WrongPassword123' },
  });
  check('wrong password is rejected with 401', badLogin.status === 401, `got ${badLogin.status}`);
  check(
    'bad credentials use code UNAUTHORIZED',
    badLogin.body?.error?.code === 'UNAUTHORIZED',
    `got ${badLogin.body?.error?.code}`
  );

  // ── Protected route ───────────────────────────────────────
  section('Protected route');
  const token = login.body?.data?.token;
  const me = await call(base, '/auth/me', { token });
  check('GET /auth/me with a token returns 200', me.status === 200, `got ${me.status}`);
  check('returns the correct user', me.body?.data?.email === email || me.body?.data?.user?.email === email);

  const noAuth = await call(base, '/auth/me');
  check('GET /auth/me without a token returns 401', noAuth.status === 401, `got ${noAuth.status}`);

  const badToken = await call(base, '/auth/me', { token: 'not-a-real-token' });
  check('GET /auth/me with a bad token returns 401', badToken.status === 401, `got ${badToken.status}`);

  // ── Routing ───────────────────────────────────────────────
  section('Routing');
  const missing = await call(base, '/does-not-exist');
  check('unknown route returns 404', missing.status === 404, `got ${missing.status}`);
  check('404 uses code NOT_FOUND', missing.body?.error?.code === 'NOT_FOUND', `got ${missing.body?.error?.code}`);

  // ── Rate limiting ─────────────────────────────────────────
  // Must run last: it deliberately exhausts the shared auth limiter. Skipped
  // against an external server so a dev box isn't locked out for 15 minutes.
  if (!externalBase) {
    section('Rate limiting');
    let limited = null;
    for (let i = 0; i < 80 && !limited; i += 1) {
      const res = await call(base, '/auth/login', {
        method: 'POST',
        body: { email: `flood-${i}@example.com`, password: 'WrongPassword123' },
      });
      if (res.status === 429) limited = res;
    }
    check('auth limiter eventually returns 429', limited !== null, 'never rate-limited in 80 attempts');
    check('429 is JSON, not plain text', limited?.body !== null && limited?.body !== undefined);
    check('429 uses code RATE_LIMIT', limited?.body?.error?.code === 'RATE_LIMIT', `got ${limited?.body?.error?.code}`);
    check('429 keeps the failure envelope', limited?.body?.success === false);
  }

  if (server) await new Promise((resolve) => server.close(resolve));

  // ── Summary ───────────────────────────────────────────────
  const total = passed + failures.length;
  console.log(`\n${'─'.repeat(52)}`);
  if (failures.length === 0) {
    console.log(`PASS  ${passed}/${total} checks`);
    process.exit(0);
  }
  console.log(`FAIL  ${passed}/${total} checks — ${failures.length} failing:`);
  failures.forEach((f) => console.log(`      · ${f}`));
  process.exit(1);
};

main().catch((err) => {
  console.error('\nSmoke test crashed before finishing:');
  console.error(err);
  process.exit(1);
});
