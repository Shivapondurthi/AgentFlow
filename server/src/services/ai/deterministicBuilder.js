/**
 * deterministicBuilder.js
 *
 * Zero-cost, zero-key prompt-to-graph builder.
 * Parses intent keywords from the prompt and returns a template graph
 * that conforms exactly to the §4 node contract.
 */

const TEMPLATES = {
  email: {
    name: 'Email Workflow',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Email Received',
          provider: 'gmail',
          operation: 'readMail',
          config: { filter: 'subject:invoice' },
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'ai',
        position: { x: 450, y: 200 },
        data: {
          label: 'Parse Email Content',
          provider: 'openrouter',
          operation: 'extract',
          config: { instructions: 'Extract invoice amount, sender, and date.' },
          requiredFields: ['instructions'],
        },
      },
      {
        id: 'node_3',
        type: 'action',
        position: { x: 800, y: 200 },
        data: {
          label: 'Send Reply',
          provider: 'gmail',
          operation: 'sendMail',
          config: { to: '', subject: 'Re: Invoice', body: '' },
          requiredFields: ['to', 'subject', 'body'],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
      { id: 'e2-3', source: 'node_2', target: 'node_3', animated: true },
    ],
    confidence: 0.85,
  },

  invoice: {
    name: 'Invoice Routing',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Invoice Email Received',
          provider: 'gmail',
          operation: 'readMail',
          config: { filter: 'subject:invoice' },
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'ai',
        position: { x: 400, y: 200 },
        data: {
          label: 'Extract Invoice Data',
          provider: 'openrouter',
          operation: 'extract',
          config: { instructions: 'Extract invoice amount, vendor, and due date.' },
          requiredFields: ['instructions'],
        },
      },
      {
        id: 'node_3',
        type: 'logic',
        position: { x: 700, y: 200 },
        data: {
          label: 'Amount > $1000?',
          provider: null,
          operation: 'branch',
          config: { condition: 'amount > 1000' },
          requiredFields: ['condition'],
        },
      },
      {
        id: 'node_4',
        type: 'action',
        position: { x: 1000, y: 100 },
        data: {
          label: 'Log to Spreadsheet',
          provider: 'google-sheets',
          operation: 'appendRow',
          config: { spreadsheetId: '', sheetName: 'Invoices', row: {} },
          requiredFields: ['spreadsheetId'],
        },
      },
      {
        id: 'node_5',
        type: 'action',
        position: { x: 1000, y: 350 },
        data: {
          label: 'Notify Finance Team',
          provider: 'slack',
          operation: 'postMessage',
          config: { channel: '#finance', text: 'New invoice received' },
          requiredFields: ['channel', 'text'],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
      { id: 'e2-3', source: 'node_2', target: 'node_3', animated: true },
      { id: 'e3-4', source: 'node_3', target: 'node_4', animated: true },
      { id: 'e3-5', source: 'node_3', target: 'node_5', animated: true },
    ],
    confidence: 0.90,
  },

  slack: {
    name: 'Slack Notification',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Manual Trigger',
          provider: null,
          operation: 'manual',
          config: {},
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'action',
        position: { x: 450, y: 200 },
        data: {
          label: 'Send Slack Message',
          provider: 'slack',
          operation: 'postMessage',
          config: { channel: '#general', text: '' },
          requiredFields: ['channel', 'text'],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
    ],
    confidence: 0.95,
  },

  discord: {
    name: 'Discord Notification',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Manual Trigger',
          provider: null,
          operation: 'manual',
          config: {},
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'action',
        position: { x: 450, y: 200 },
        data: {
          label: 'Post to Discord',
          provider: 'discord',
          operation: 'postBotMessage',
          config: { channelId: '', message: '' },
          requiredFields: ['channelId', 'message'],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
    ],
    confidence: 0.95,
  },

  sheet: {
    name: 'Sheet Append',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Manual Trigger',
          provider: null,
          operation: 'manual',
          config: {},
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'action',
        position: { x: 450, y: 200 },
        data: {
          label: 'Append to Sheet',
          provider: 'google-sheets',
          operation: 'appendRow',
          config: { spreadsheetId: '', sheetName: 'Sheet1', row: {} },
          requiredFields: ['spreadsheetId'],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
    ],
    confidence: 0.92,
  },

  // Default: minimal scaffold for unrecognised prompts
  fallback: {
    name: 'New Workflow',
    nodes: [
      {
        id: 'node_1',
        type: 'trigger',
        position: { x: 100, y: 200 },
        data: {
          label: 'Manual Trigger',
          provider: null,
          operation: 'manual',
          config: {},
          requiredFields: [],
        },
      },
      {
        id: 'node_2',
        type: 'action',
        position: { x: 450, y: 200 },
        data: {
          label: 'Action',
          provider: null,
          operation: null,
          config: {},
          requiredFields: [],
        },
      },
    ],
    edges: [
      { id: 'e1-2', source: 'node_1', target: 'node_2', animated: true },
    ],
    confidence: 0.40,
  },
};

const INTENT_MAP = [
  { keys: ['invoice', 'bill', 'receipt', 'payment', 'route', 'approve', 'finance'], template: 'invoice' },
  { keys: ['email', 'gmail', 'mail', 'inbox', 'send mail', 'sendmail'], template: 'email' },
  { keys: ['discord', 'bot message', 'channel message'], template: 'discord' },
  { keys: ['slack', 'notify', 'alert', 'ping', 'message team'], template: 'slack' },
  { keys: ['sheet', 'spreadsheet', 'append', 'log', 'google sheets', 'row'], template: 'sheet' },
];

/**
 * Detects intent from a free-form prompt string.
 * Returns the template key that best matches.
 */
function detectIntent(prompt) {
  const lower = prompt.toLowerCase();

  let bestMatch = null;
  let bestScore = 0;

  for (const { keys, template } of INTENT_MAP) {
    const score = keys.filter((k) => lower.includes(k)).length;
    if (score > bestScore) {
      bestScore = score;
      bestMatch = template;
    }
  }

  return bestMatch || 'fallback';
}

/**
 * Generate a workflow graph deterministically from a plain-English prompt.
 * Returns the §4-conformant shape: { nodes, edges, meta }.
 */
function build(prompt) {
  const intentKey = detectIntent(prompt);
  const template = TEMPLATES[intentKey];

  // Deep-clone so callers cannot mutate the template
  const nodes = JSON.parse(JSON.stringify(template.nodes));
  const edges = JSON.parse(JSON.stringify(template.edges));

  // Re-timestamp node IDs so multiple generations don't collide
  const ts = Date.now();
  const idMap = {};
  nodes.forEach((n, i) => {
    const newId = `node_${ts}_${i + 1}`;
    idMap[n.id] = newId;
    n.id = newId;
  });
  edges.forEach((e, i) => {
    e.id = `edge_${ts}_${i + 1}`;
    e.source = idMap[e.source];
    e.target = idMap[e.target];
  });

  return {
    nodes,
    edges,
    meta: {
      provider: 'deterministic',
      confidence: template.confidence,
      promptUsed: prompt,
      templateUsed: intentKey,
      name: template.name,
    },
  };
}

module.exports = { build };
