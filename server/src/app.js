const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const env = require('./config/env');
const { isSupabaseEnabled } = require('./config/db');
const { realtimeStatus } = require('./config/socket');
const authRoutes = require('./routes/authRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(compression());
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      dataLayer: isSupabaseEnabled() ? 'supabase' : 'memory-fallback',
      realtime: realtimeStatus(),
      // Booleans only — never secret values. /settings renders these as
      // configured/missing indicators.
      config: { ...env.configPresence },
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/auth', authRoutes);

const workflowRoutes = require('./routes/workflowRoutes');

// Placeholder routers wired in later phases (executions,
// integrations, notifications).
app.use('/api/workflows', workflowRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` } });
});

app.use(errorHandler);

module.exports = app;
