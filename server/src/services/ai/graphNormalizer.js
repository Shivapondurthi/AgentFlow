/**
 * graphNormalizer.js
 *
 * The trust boundary between any generator output and the rest of the system.
 * Coerces raw output (LLM or deterministic) into the canonical §4 node contract.
 *
 * Rules:
 *  - Unknown node `type` is replaced with 'action'
 *  - Missing `position` is auto-laid out left-to-right
 *  - Missing `data` fields are defaulted to safe values
 *  - Dangling edges (source/target not in node set) are dropped
 *  - Every edge gets `animated: true`
 *  - Invalid top-level shape throws a structured error
 */

const VALID_TYPES = new Set(['trigger', 'action', 'ai', 'logic']);
const VALID_PROVIDERS = new Set([
  'slack', 'gmail', 'discord', 'google-sheets', 'openrouter', 'gemini', null,
]);

const NODE_GAP_X = 350;
const NODE_START_Y = 200;

/**
 * Normalizes and validates a raw { nodes, edges } graph.
 * @param {object} raw - raw generator output
 * @returns {{ nodes: object[], edges: object[] }}
 * @throws if the input is structurally unrecoverable
 */
function normalize(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Generator returned a non-object response');
  }

  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const rawEdges = Array.isArray(raw.edges) ? raw.edges : [];

  // ── Normalize nodes ──────────────────────────────────────────────────────
  const nodes = rawNodes.map((n, i) => {
    const id = typeof n.id === 'string' && n.id ? n.id : `node_norm_${i}`;

    const type = VALID_TYPES.has(n.type) ? n.type : 'action';

    const position =
      n.position && typeof n.position.x === 'number' && typeof n.position.y === 'number'
        ? { x: n.position.x, y: n.position.y }
        : { x: 100 + i * NODE_GAP_X, y: NODE_START_Y };

    const rawData = n.data && typeof n.data === 'object' ? n.data : {};

    const provider = VALID_PROVIDERS.has(rawData.provider) ? rawData.provider : null;

    const data = {
      label: typeof rawData.label === 'string' && rawData.label
        ? rawData.label
        : `${type.charAt(0).toUpperCase() + type.slice(1)} Node`,
      provider,
      operation: typeof rawData.operation === 'string' ? rawData.operation : null,
      config: rawData.config && typeof rawData.config === 'object' ? rawData.config : {},
      requiredFields: Array.isArray(rawData.requiredFields) ? rawData.requiredFields : [],
    };

    return { id, type, position, data };
  });

  // ── Build node ID set for edge validation ────────────────────────────────
  const nodeIds = new Set(nodes.map((n) => n.id));

  // ── Normalize edges (drop dangling) ─────────────────────────────────────
  const edges = rawEdges
    .filter((e) => {
      if (typeof e.source !== 'string' || typeof e.target !== 'string') return false;
      return nodeIds.has(e.source) && nodeIds.has(e.target);
    })
    .map((e, i) => ({
      id: typeof e.id === 'string' && e.id ? e.id : `edge_norm_${i}`,
      source: e.source,
      target: e.target,
      animated: true,
    }));

  return { nodes, edges };
}

module.exports = { normalize };
