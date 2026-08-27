#!/usr/bin/env node
/**
 * Generates the secrets Agentflow_AI needs and writes them into server/.env
 * in place. Values are never printed — only which keys changed.
 *
 *   node scripts/generate-keys.js           # fill blank/placeholder keys only
 *   node scripts/generate-keys.js --force   # rotate existing values too
 *
 * Rotation warning: changing JWT_SECRET invalidates every issued token (all
 * users are logged out). Changing CREDENTIAL_ENCRYPTION_KEY makes every stored
 * OAuth credential permanently undecryptable — those rows must be reconnected.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENV_PATH = path.join(__dirname, '..', '.env');
const EXAMPLE_PATH = path.join(__dirname, '..', '.env.example');
const force = process.argv.includes('--force');

const PLACEHOLDERS = new Set(['', 'replace-with-a-long-random-string', 'changeme', 'dev-only-jwt-secret-change-me']);

/** JWT signing secret: 48 random bytes, base64url. */
const genJwtSecret = () => crypto.randomBytes(48).toString('base64url');

/** AES-256-GCM key: exactly 32 bytes, hex-encoded (64 chars). */
const genEncryptionKey = () => crypto.randomBytes(32).toString('hex');

const GENERATORS = {
  JWT_SECRET: genJwtSecret,
  CREDENTIAL_ENCRYPTION_KEY: genEncryptionKey,
};

if (!fs.existsSync(ENV_PATH)) {
  if (!fs.existsSync(EXAMPLE_PATH)) {
    console.error('No server/.env and no server/.env.example to copy from.');
    process.exit(1);
  }
  fs.copyFileSync(EXAMPLE_PATH, ENV_PATH);
  console.log('Created server/.env from .env.example');
}

const original = fs.readFileSync(ENV_PATH, 'utf8');
const lines = original.split(/\r?\n/);
const changed = [];
const skipped = [];
const seen = new Set();

const updated = lines.map((line) => {
  const match = line.match(/^(\s*)([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (!match) return line;

  const [, indent, key, rawValue] = match;
  if (!GENERATORS[key]) return line;

  seen.add(key);
  const value = rawValue.trim();
  const isPlaceholder = PLACEHOLDERS.has(value);

  if (!isPlaceholder && !force) {
    skipped.push(key);
    return line;
  }

  changed.push(`${key}${isPlaceholder ? '' : ' (rotated)'}`);
  return `${indent}${key}=${GENERATORS[key]()}`;
});

// Append any generator key the file was missing entirely.
Object.keys(GENERATORS).forEach((key) => {
  if (!seen.has(key)) {
    updated.push(`${key}=${GENERATORS[key]()}`);
    changed.push(`${key} (added)`);
  }
});

if (changed.length === 0) {
  console.log('Nothing to do — all secrets are already set.');
  console.log(`Already set: ${skipped.join(', ')}`);
  console.log('Use --force to rotate them.');
  process.exit(0);
}

// Back up before overwriting, so a mistaken --force is recoverable.
if (force) {
  const backup = `${ENV_PATH}.bak`;
  fs.writeFileSync(backup, original, { mode: 0o600 });
  console.log('Backed up previous .env to server/.env.bak');
}

fs.writeFileSync(ENV_PATH, updated.join('\n'), { mode: 0o600 });

console.log(`Wrote ${changed.length} secret(s) to server/.env: ${changed.join(', ')}`);
if (skipped.length) console.log(`Left alone: ${skipped.join(', ')}`);
console.log('Values were not printed. server/.env is gitignored — keep it that way.');
