const rateLimit = require('express-rate-limit');

/**
 * express-rate-limit's built-in 429 reply is `text/plain`, which silently breaks
 * the `{ success, error: { code } }` envelope that every client path parses —
 * `client/src/services/api.js` reads `error.response.data.error.message` and
 * would surface "undefined" to the user. Build every limiter through this
 * factory so a 429 looks like every other error in the system.
 */
const createLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 50,
  message = 'Too many requests. Please try again shortly.',
} = {}) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMIT', message },
      }),
  });

module.exports = { createLimiter };
