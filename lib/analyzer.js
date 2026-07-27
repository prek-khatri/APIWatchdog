const Anthropic = require('@anthropic-ai/sdk');

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';

function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key.');
  }
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

async function askClaude(client, system, prompt) {
  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 1536,
    system,
    messages: [{ role: 'user', content: prompt }],
  });
  return message.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error(`Expected JSON in Claude response, got: ${text}`);
  return JSON.parse(match[0]);
}

async function detectBreakingChange({ endpoint, before, after }) {
  const client = getClient();
  const system = [
    'You are an API compatibility checker.',
    'Compare two JSON response shapes for the same endpoint and decide whether the change breaks consumers.',
    'Respond with ONLY a JSON object: { "breaking": boolean, "summary": string, "fieldChanges": [{ "from": string, "to": string, "kind": "renamed"|"moved"|"removed"|"type-changed"|"added" }] }',
    'Use dot-path notation for field names (e.g. "data.user.id").',
  ].join('\n');
  const prompt = `Endpoint: ${endpoint}\n\nBefore:\n${JSON.stringify(before, null, 2)}\n\nAfter:\n${JSON.stringify(after, null, 2)}`;
  const text = await askClaude(client, system, prompt);
  return extractJson(text);
}

async function generateFix({ consumerFile, sourceCode, fieldChanges }) {
  const client = getClient();
  const system = [
    'You are a senior engineer fixing a codebase after an upstream API change.',
    'Given source code and a list of field renames/moves, rewrite ONLY the affected lines.',
    'Respond with ONLY a JSON object: { "changed": boolean, "patchedCode": string, "explanation": string }',
    'patchedCode must be the FULL file content with the fix applied. If nothing in this file is affected, set changed to false and return the original code unchanged.',
  ].join('\n');
  const prompt = `File: ${consumerFile}\n\nField changes:\n${JSON.stringify(fieldChanges, null, 2)}\n\nSource:\n${sourceCode}`;
  const text = await askClaude(client, system, prompt);
  return extractJson(text);
}

module.exports = { detectBreakingChange, generateFix, MODEL };
