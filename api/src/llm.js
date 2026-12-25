/**
 * LLM layer — the single place that talks to the Claude API.
 *
 * - One shared Anthropic client.
 * - MODELS: role -> model id, each overridable via env (MODEL_LT_WRITER, ...).
 * - generateJSON(): structured outputs (output_config.format JSON schema),
 *   stop_reason handling, server-side refusal fallback, returns parsed JSON + usage.
 */
import Anthropic from '@anthropic-ai/sdk';
import config from './config.js';

// Key comes from ANTHROPIC_API_KEY or APIKEY (see config.js), passed explicitly.
export const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.APIKEY || config.anthropicApiKey,
});

const DEFAULT_MODEL = 'claude-opus-5-5';

// Every role defaults to Claude Opus 5.5; cheaper models are a founder decision
// (blind test), applied via env without code changes.
export const MODELS = Object.freeze({
  lt_writer: process.env.MODEL_LT_WRITER || DEFAULT_MODEL,
  lt_editor: process.env.MODEL_LT_EDITOR || DEFAULT_MODEL,
  en_writer: process.env.MODEL_EN_WRITER || DEFAULT_MODEL,
  yearly_writer: process.env.MODEL_YEARLY_WRITER || DEFAULT_MODEL,
  followup: process.env.MODEL_FOLLOWUP || DEFAULT_MODEL,
  chat: process.env.MODEL_CHAT || DEFAULT_MODEL,
});

// Models that accept the server-side `fallbacks` parameter. Others (e.g. Haiku 5.5)
// must not send it, so env overrides to such models silently skip fallback.
const SERVER_FALLBACK_MODELS = new Set([
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-sonnet-5-5',
  'claude-fable-5-1',
  'claude-fable-5-2',
]);
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** Opus 5.5 list price per token. An estimate for budgets and admin pages, not an invoice. */
export const usdOf = (u) => ((u?.input_tokens || 0) * 4 + (u?.output_tokens || 0) * 20) / 1e6;

export class LLMRefusalError extends Error {
  constructor(message, { category = null, explanation = null, model, usage } = {}) {
    super(message);
    this.name = 'LLMRefusalError';
    this.category = category;
    this.explanation = explanation;
    this.model = model;
    this.usage = usage;
  }
}

export class LLMTruncatedError extends Error {
  constructor(message, { model, usage } = {}) {
    super(message);
    this.name = 'LLMTruncatedError';
    this.model = model;
    this.usage = usage;
  }
}

/** Resolve a role name or explicit model id to a model id. */
export function resolveModel({ role, model } = {}) {
  if (model) return model;
  if (role) {
    if (!(role in MODELS)) throw new Error(`Unknown LLM role: ${role}`);
    return MODELS[role];
  }
  throw new Error('generateJSON requires either `role` or `model`');
}

/**
 * Call Claude and get schema-valid JSON back.
 *
 * @param {object} opts
 * @param {string} [opts.role]       One of the MODELS keys (preferred).
 * @param {string} [opts.model]      Explicit model id (overrides role).
 * @param {string} opts.system       System prompt.
 * @param {string} [opts.user]       User message text (one-shot calls).
 * @param {Array<{role: 'user'|'assistant', content: string}>} [opts.messages]  A conversation, instead of `user`.
 * @param {object} opts.schema       JSON schema for the response (objects need additionalProperties:false).
 * @param {'low'|'medium'|'high'|'xhigh'|'max'} [opts.effort]  Omitted -> model default.
 * @param {number} [opts.maxTokens=16000]  Includes thinking tokens (thinking is always on for Opus 5.5).
 * @returns {Promise<{data: any, usage: object, model: string, requestedModel: string, fellBack: boolean}>}
 */
export async function generateJSON({
  role,
  model,
  system,
  user,
  messages = [{ role: 'user', content: user }],
  schema,
  effort,
  maxTokens = 16000,
} = {}) {
  if (!schema) throw new Error('generateJSON requires a `schema`');
  const requestedModel = resolveModel({ role, model });

  const outputConfig = { format: { type: 'json_schema', schema } };
  if (effort) outputConfig.effort = effort;

  const params = {
    model: requestedModel,
    max_tokens: maxTokens,
    system,
    messages,
    output_config: outputConfig,
  };

  let response;
  if (SERVER_FALLBACK_MODELS.has(requestedModel)) {
    // On a safety-classifier decline, the API re-runs the request on the model
    // Anthropic recommends for that refusal category, inside the same call.
    // streamed: long outputs (high max_tokens) are refused by the SDK without streaming
    response = await client.beta.messages.stream({
      ...params,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
    }).finalMessage();
  } else {
    response = await client.messages.stream(params).finalMessage();
  }

  const usage = response.usage;
  const servedModel = response.model;
  const fellBack = (usage?.iterations ?? []).some((it) => it.type === 'fallback_message');

  if (response.stop_reason === 'refusal') {
    const details = response.stop_details || {};
    throw new LLMRefusalError(
      `Claude declined the request (category: ${details.category ?? 'unknown'})`,
      { category: details.category ?? null, explanation: details.explanation ?? null, model: servedModel, usage },
    );
  }
  if (response.stop_reason === 'max_tokens') {
    throw new LLMTruncatedError(
      `Claude output hit max_tokens (${maxTokens}) before finishing; JSON is incomplete`,
      { model: servedModel, usage },
    );
  }

  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');
  if (!text) throw new Error(`Claude returned no text content (stop_reason: ${response.stop_reason})`);

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`Claude returned invalid JSON despite structured outputs: ${e.message}`);
  }

  return { data, usage, model: servedModel, requestedModel, fellBack };
}
