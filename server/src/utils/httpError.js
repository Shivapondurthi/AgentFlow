/**
 * Typed HTTP errors carrying a canonical code from COMPLETION_PLAN.md §4.
 *
 * Services throw these; `middleware/errorHandler` reads `status` and `code` and
 * shapes the response. Using these helpers instead of bare `new Error()` is what
 * keeps the client able to branch on `error.code` rather than parsing messages.
 */
const httpError = (status, code, message, details) => {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (details) err.details = details;
  return err;
};

module.exports = {
  httpError,

  // ── Client errors ──────────────────────────────────────────
  validationError: (message = 'Validation failed', details) =>
    httpError(422, 'VALIDATION_ERROR', message, details),
  unauthorized: (message = 'Authentication required') => httpError(401, 'UNAUTHORIZED', message),
  forbidden: (message = 'Not permitted') => httpError(403, 'FORBIDDEN', message),
  notFound: (message = 'Resource not found') => httpError(404, 'NOT_FOUND', message),
  conflict: (message = 'Resource already exists') => httpError(409, 'CONFLICT', message),
  rateLimit: (message = 'Too many requests') => httpError(429, 'RATE_LIMIT', message),

  // ── Integration & execution errors (Phases 4–5) ────────────
  integrationNotConnected: (provider) =>
    httpError(400, 'INTEGRATION_NOT_CONNECTED', `Integration not connected: ${provider}`),
  authExpired: (provider) =>
    httpError(401, 'AUTH_EXPIRED', `Credentials expired for ${provider}; reconnect required`),
  missingFields: (fields = []) =>
    httpError(422, 'MISSING_FIELDS', `Missing required field(s): ${fields.join(', ')}`, { fields }),
  apiFailure: (message = 'Upstream API call failed') => httpError(502, 'API_FAILURE', message),
  transient: (message = 'Temporary failure; retry advised') => httpError(503, 'TRANSIENT', message),
  internal: (message = 'Internal server error') => httpError(500, 'INTERNAL_ERROR', message),
};
