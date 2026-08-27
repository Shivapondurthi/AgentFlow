/**
 * geminiAdapter.js
 *
 * Calls the Google Gemini API to generate a workflow graph.
 * Only active when GEMINI_API_KEY is set AND @google/generative-ai is installed.
 * Falls back gracefully if the package is absent.
 */

const env = require('../../config/env');

const SYSTEM_PROMPT = `You are a workflow graph generator.
Given a plain-English automation description, return ONLY valid JSON with this exact shape:
{
  "nodes": [
    {
      "id": "node_1",
      "type": "trigger" | "action" | "ai" | "logic",
      "position": { "x": 100, "y": 200 },
      "data": {
        "label": "Human-readable name",
        "provider": "slack" | "gmail" | "discord" | "google-sheets" | "openrouter" | "gemini" | null,
        "operation": "operationName",
        "config": {},
        "requiredFields": ["field1", "field2"]
      }
    }
  ],
  "edges": [
    { "id": "e1-2", "source": "node_1", "target": "node_2", "animated": true }
  ]
}

Rules:
- The first node must always be type "trigger"
- Use only these provider values: slack, gmail, discord, google-sheets, openrouter, gemini, or null
- Space nodes 350px apart horizontally starting at x:100, y:200
- requiredFields lists the config keys that must be filled before the node can run
- Return ONLY the JSON object, no markdown fences, no explanation`;

/**
 * Lazy-load the Gemini SDK. Returns null if not installed (graceful degradation).
 */
function tryLoadGeminiSdk() {
  try {
    return require('@google/generative-ai');
  } catch {
    return null;
  }
}

/**
 * Generate a workflow graph using Google Gemini.
 * @param {string} prompt - plain-English automation description
 * @param {string} apiKey - GEMINI_API_KEY
 * @returns {{ nodes, edges, meta }}
 */
async function generate(prompt, apiKey) {
  const sdk = tryLoadGeminiSdk();
  if (!sdk) {
    throw new Error('@google/generative-ai is not installed — run `npm install @google/generative-ai` in server/');
  }

  const modelName = env.ai.geminiModel || 'gemini-2.0-flash';
  const { GoogleGenerativeAI } = sdk;
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: modelName });

  const result = await model.generateContent(`${SYSTEM_PROMPT}\n\nPrompt: ${prompt}`);
  const content = result.response.text();

  if (!content) {
    throw new Error('Gemini returned an empty response');
  }

  // Strip markdown fences if present
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  return {
    nodes: parsed.nodes,
    edges: parsed.edges,
    meta: {
      provider: 'gemini',
      model: modelName,
      promptUsed: prompt,
      confidence: 0.80,
    },
  };
}

module.exports = { generate };
