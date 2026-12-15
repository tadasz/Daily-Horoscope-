/**
 * Single place for Claude calls: model choice, response parsing, error handling.
 *
 * Current models think before answering, so the response can start with a
 * `thinking` block — never read content[0] directly; use the helpers here.
 */
import Anthropic from '@anthropic-ai/sdk';
import config from '../config.js';

const client = new Anthropic({ apiKey: config.anthropicApiKey });

// Change models here only. Old IDs (claude-3-haiku, claude-sonnet-4, claude-sonnet-4-5)
// were retired in 2026 and return 404.
export const MODELS = {
  fast: 'claude-haiku-5-5',     // English daily/welcome/replies — cheap and quick
  balanced: 'claude-sonnet-5-5', // Lithuanian replies and grammar review
  best: 'claude-opus-5-5',       // Lithuanian daily/welcome — best Lithuanian prose
};

// If a safety classifier declines a request (rare for horoscopes), the API retries it
// on a fallback model inside the same call. Not available for Haiku.
const SUPPORTS_FALLBACK = new Set([MODELS.balanced, MODELS.best]);

/**
 * Generate text and return it as a string.
 * @param {object} opts
 * @param {string} opts.model one of MODELS
 * @param {string} opts.system system prompt
 * @param {string} opts.prompt user message
 * @param {'low'|'medium'|'high'} [opts.effort] thinking depth; short creative writing needs little
 * @param {number} [opts.maxTokens] includes thinking tokens, so keep generous
 */
export async function generateText({ model, system, prompt, effort = 'low', maxTokens = 16000 }) {
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    output_config: { effort },
    messages: [{ role: 'user', content: prompt }],
  };

  const response = SUPPORTS_FALLBACK.has(model)
    ? await client.beta.messages.create({
      ...params,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    : await client.messages.create(params);

  if (response.stop_reason === 'refusal') {
    throw new Error(`Model declined the request (${response.stop_details?.category || 'no category'})`);
  }
  if (response.stop_reason === 'max_tokens') {
    throw new Error(`Response cut off at max_tokens=${maxTokens}`);
  }

  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('')
    .trim();
  if (!text) throw new Error('Model returned no text');
  return text;
}

/** Strip ```json fences that models sometimes add around JSON. */
export function stripJsonFences(text) {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

/** Generate and parse a JSON object. */
export async function generateJSON(opts) {
  return parseLenientJSON(await generateText(opts));
}

/**
 * Parse a JSON object from model output, tolerating code fences, text around the
 * object, and raw newlines/tabs inside string values (invalid JSON, but common when
 * the value is long markdown). Formatting whitespace between fields is left alone.
 */
export function parseLenientJSON(text) {
  const match = stripJsonFences(text).match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No JSON object found in model output');
  try {
    return JSON.parse(match[0]);
  } catch {
    // Escape control characters, but only inside string literals
    let out = '';
    let inString = false;
    let escaped = false;
    for (const ch of match[0]) {
      if (inString) {
        if (escaped) { escaped = false; out += ch; continue; }
        if (ch === '\\') { escaped = true; out += ch; continue; }
        if (ch === '"') { inString = false; out += ch; continue; }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\r') continue;
        if (ch === '\t') { out += '\\t'; continue; }
        out += ch;
      } else {
        if (ch === '"') inString = true;
        out += ch;
      }
    }
    return JSON.parse(out);
  }
}
