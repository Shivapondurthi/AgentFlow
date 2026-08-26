const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);
initSocket(server);

server.listen(env.port, () => {
  console.log(`Agentflow_AI server listening on port ${env.port} (${env.nodeEnv})`);
});
