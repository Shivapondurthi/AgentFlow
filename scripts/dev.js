#!/usr/bin/env node
/**
 * Starts the Agentflow_AI client and server together with prefixed output.
 *
 *   npm run dev
 *
 * Deliberately zero-dependency (no `concurrently`) so the repo needs no root
 * `npm install` — one less step between clone and running app. Uses shell: true
 * so `npm` resolves to npm.cmd on Windows.
 */
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');

const COLORS = {
  server: '\x1b[36m', // cyan
  client: '\x1b[35m', // magenta
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
};

const TARGETS = [
  { name: 'server', cwd: path.join(ROOT, 'server'), args: ['run', 'dev'] },
  { name: 'client', cwd: path.join(ROOT, 'client'), args: ['run', 'dev'] },
];

const children = [];
let shuttingDown = false;

const label = (name) => `${COLORS[name]}[${name}]${COLORS.reset}`;

/** Forward output line-by-line so the two streams stay readable when interleaved. */
const pipe = (stream, name, isError = false) => {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    lines.forEach((line) => {
      if (line.trim() === '') return;
      const text = isError ? `${COLORS.red}${line}${COLORS.reset}` : line;
      console.log(`${label(name)} ${text}`);
    });
  });
};

const shutdown = (reason) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${COLORS.dim}Shutting down (${reason})…${COLORS.reset}`);
  children.forEach((child) => {
    if (!child.killed) {
      try {
        child.kill('SIGTERM');
      } catch {
        /* already gone */
      }
    }
  });
  setTimeout(() => process.exit(0), 800);
};

console.log(`${COLORS.dim}Starting server (:5000) and client (:3000). Ctrl+C stops both.${COLORS.reset}\n`);

TARGETS.forEach(({ name, cwd, args }) => {
  const child = spawn('npm', args, {
    cwd,
    shell: true,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  pipe(child.stdout, name);
  pipe(child.stderr, name, true);

  child.on('error', (err) => {
    console.error(`${label(name)} ${COLORS.red}failed to start: ${err.message}${COLORS.reset}`);
    if (err.code === 'ENOENT') {
      console.error(`${label(name)} is npm on your PATH?`);
    }
    shutdown(`${name} error`);
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    const how = signal ? `signal ${signal}` : `code ${code}`;
    console.log(`${label(name)} ${COLORS.dim}exited (${how})${COLORS.reset}`);
    if (code !== 0 && code !== null) {
      console.log(
        `${label(name)} ${COLORS.red}crashed — if this is a missing module, run: npm run install:all${COLORS.reset}`
      );
    }
    shutdown(`${name} exited`);
  });

  children.push(child);
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
