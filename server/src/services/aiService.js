/**
 * aiService.js
 *
 * Provider router for prompt-to-workflow generation.
 *
 * Priority:
 *  1. OpenRouter  — when OPENROUTER_API_KEY is set
 *  2. Gemini      — when GEMINI_API_KEY is set
 *  3. Deterministic — always available, zero cost, zero keys
 *
 * Any LLM adapter failure falls back to deterministic rather than 500-ing.
 */

const env = require('../config/env');
const deterministicBuilder = require('./ai/deterministicBuilder');
const graphNormalizer = require('./ai/graphNormalizer');

/**
 * Extracts a clean, user-safe reason string from a caught LLM error.
 * Strips raw JSON / full HTTP bodies so they never reach the frontend.
 */
function sanitizeError(err, provider) {
  const msg = err.message || '';
  // 401 — bad or missing API key
  if (msg.includes('401') || msg.toLowerCase().includes('user not found') || msg.toLowerCase().includes('unauthorized')) {
    return `Invalid or missing ${provider} API key — check OPENROUTER_API_KEY in server/.env`;
  }
  // 429 — rate limited
  if (msg.includes('429') || msg.toLowerCase().includes('rate limit')) {
    return `${provider} rate limit reached — request throttled, using deterministic fallback`;
  }
  // 5xx — provider down
  if (msg.match(/5\d{2}/)) {
    return `${provider} service error — temporarily unavailable`;
  }
  // Generic: return first 120 chars, stripping any JSON braces
  return msg.replace(/[{"']/g, '').substring(0, 120);
}

/**
 * Returns the active provider name based on env configuration.
 */
function resolveProvider() {
  if (env.ai.geminiApiKey) return 'gemini';
  if (env.ai.openRouterApiKey) return 'openrouter';
  return 'deterministic';
}

/**
 * Generate a workflow graph from a plain-English prompt.
 *
 * @param {string} prompt
 * @returns {{ nodes: object[], edges: object[], meta: object }}
 */
async function generate(prompt) {
  const provider = resolveProvider();

  let raw;

  if (provider === 'openrouter') {
    try {
      const openrouter = require('./ai/openrouterAdapter');
      raw = await openrouter.generate(prompt, env.ai.openRouterApiKey);
    } catch (err) {
      console.warn('[aiService] OpenRouter failed, falling back to deterministic:', err.message);
      raw = deterministicBuilder.build(prompt);
      raw.meta.fallbackReason = sanitizeError(err, 'OpenRouter');
      raw.meta.provider = 'deterministic';
    }
  } else if (provider === 'gemini') {
    try {
      const gemini = require('./ai/geminiAdapter');
      raw = await gemini.generate(prompt, env.ai.geminiApiKey);
    } catch (err) {
      console.warn('[aiService] Gemini failed, falling back to deterministic:', err.message);
      raw = deterministicBuilder.build(prompt);
      raw.meta.fallbackReason = sanitizeError(err, 'Gemini');
      raw.meta.provider = 'deterministic';
    }
  } else {
    raw = deterministicBuilder.build(prompt);
  }

  // Always run through the normalizer — trust no output, not even our own
  const { nodes, edges } = graphNormalizer.normalize(raw);

  return {
    nodes,
    edges,
    meta: raw.meta || { provider: 'deterministic', confidence: 0.5, promptUsed: prompt },
  };
}

module.exports = { generate, resolveProvider };
