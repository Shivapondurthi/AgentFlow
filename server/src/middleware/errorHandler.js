const env = require('../config/env');

/**
 * Maps an HTTP status to the canonical error code vocabulary defined in
 * COMPLETION_PLAN.md §4. An explicit `err.code` set by a service always wins,
 * so integration failures can surface INTEGRATION_NOT_CONNECTED, AUTH_EXPIRED,
 * MISSING_FIELDS and friends without touching this map.
 */
const STATUS_CODE_MAP = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMIT',
};

const resolveCode = (err, status) => {
  if (err.code && typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code)) {
    return err.code; // service-supplied canonical code
  }
  if (status >= 500) return 'INTERNAL_ERROR';
  return STATUS_CODE_MAP[status] || 'VALIDATION_ERROR';
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const code = resolveCode(err, status);

  // Never expose internals in production; 5xx messages are always generic there.
  const message =
    status >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : err.message;

  if (status >= 500) {
    console.error('[error]', err);
  }

  const error = { code, message };
  if (err.details) error.details = err.details;

  res.status(status).json({ success: false, error });
};

module.exports = errorHandler;
