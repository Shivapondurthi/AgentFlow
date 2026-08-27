/**
 * openrouterAdapter.js
 *
 * Calls the OpenRouter Chat Completions API to generate a workflow graph
 * from a plain-English prompt. Only active when OPENROUTER_API_KEY is set.
 *
 * Uses native fetch (Node 18+). Falls back to deterministic on any error.
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini'; // cheapest capable model on OpenRouter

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
 * Generate a workflow graph using OpenRouter.
 * @param {string} prompt - plain-English automation description
 * @param {string} apiKey - OPENROUTER_API_KEY
 * @returns {{ nodes, edges, meta }} raw response (caller runs through normalizer)
 */
async function generate(prompt, apiKey) {
  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://agentflow.ai',
      'X-Title': 'Agentflow AI',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${text}`);
  }

  const json = await response.json();
  const content = json?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('OpenRouter returned an empty response');
  }

  // Strip markdown fences if the model ignored instructions
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  return {
    nodes: parsed.nodes,
    edges: parsed.edges,
    meta: {
      provider: 'openrouter',
      model,
      promptUsed: prompt,
      confidence: 0.75, // LLM output is less certain than deterministic
    },
  };
}

module.exports = { generate };
