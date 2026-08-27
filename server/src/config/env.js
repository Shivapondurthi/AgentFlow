const path = require('path');

// Load server/.env by absolute path, not via cwd. Scripts get launched from both
// server/ (npm run dev) and the repo root (npm run smoke), and a cwd-relative
// load silently produced two different configurations depending on which.
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

// These placeholders are committed to the repo, so they are public knowledge.
const DEV_JWT_FALLBACK = 'dev-only-jwt-secret-change-me';
const KNOWN_PLACEHOLDERS = new Set([
  DEV_JWT_FALLBACK,
  'replace-with-a-long-random-string', // .env.example default — 33 chars, so a
  'changeme', // length check alone would let the first one through
]);
const jwtSecret = process.env.JWT_SECRET || DEV_JWT_FALLBACK;

// A production deploy that forgets JWT_SECRET would sign tokens with the
// placeholder above — anyone reading the repo could forge an admin token. Refuse
// to boot rather than come up quietly insecure.
if (nodeEnv === 'production' && (KNOWN_PLACEHOLDERS.has(jwtSecret) || jwtSecret.length < 32)) {
  console.error('FATAL: JWT_SECRET is missing, still a placeholder, or shorter than 32 characters.');
  console.error('Run `npm run keys` to generate one, then restart.');
  process.exit(1);
}

if (nodeEnv === 'development' && KNOWN_PLACEHOLDERS.has(jwtSecret)) {
  console.warn('WARNING: JWT_SECRET is not set — using an insecure development fallback.');
  console.warn('         Run `npm run keys` to generate real secrets.');
}

// Booleans only — never the values. GET /api/health and /settings both read
// this so a missing key is visible without the secret ever leaving the process.
const configPresence = {
  hasJwtSecret: !KNOWN_PLACEHOLDERS.has(jwtSecret) && jwtSecret.length >= 32,
  hasEncryptionKey: Boolean(process.env.CREDENTIAL_ENCRYPTION_KEY),
  hasRedis: Boolean(process.env.REDIS_URL),
  hasOpenRouter: Boolean(process.env.OPENROUTER_API_KEY),
  hasGemini: Boolean(process.env.GEMINI_API_KEY),
};

const env = {
  nodeEnv,
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  credentialEncryptionKey: process.env.CREDENTIAL_ENCRYPTION_KEY || '',
  supabase: {
    url: process.env.SUPABASE_URL || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },
  redisUrl: process.env.REDIS_URL || '',
  ai: {
    openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    openRouterModel: process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
  },
  configPresence,
};

module.exports = env;
