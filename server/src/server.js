const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { isSupabaseEnabled } = require('./config/db');
const { initSocket, realtimeStatus } = require('./config/socket');

const server = http.createServer(app);

// Real-time is optional — initSocket returns null (with a warning) when
// socket.io is not installed, rather than taking the API down with it.
initSocket(server);

server.listen(env.port, () => {
  const realtime = realtimeStatus();

  console.log('');
  console.log(`  Agentflow_AI server  ·  port ${env.port}  ·  ${env.nodeEnv}`);
  console.log(`  data layer   ${isSupabaseEnabled() ? 'supabase' : 'in-memory fallback'}`);
  console.log(`  real-time    ${realtime.enabled ? 'enabled' : `disabled (${realtime.reason})`}`);
  console.log(`  health       http://localhost:${env.port}/api/health`);
  console.log('');

  if (!isSupabaseEnabled()) {
    console.warn(
      '  WARNING  Running on the in-memory store. All data is lost on restart.\n' +
        '           Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env\n' +
        '           and run supabase/schema.sql to persist data.\n'
    );
  }
});

const shutdown = (signal) => {
  console.log(`\n[server] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = server;
