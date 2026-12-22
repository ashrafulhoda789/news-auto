// Centralized AI provider / model configuration (server-side only).
// API keys are read exclusively from Worker env / .dev.vars and never exposed to the web app.

export const AI_PROVIDERS = {
  groq: {
    name: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    envKey: 'GROQ_API_KEY',
    // Groq's gpt-oss-120b supports Strict Mode Structured Outputs (json_schema, strict: true).
    structuredMode: 'json_schema',
    structuredStrict: true,
    supportsReasoningEffort: true,
  },
  'vercel-ai-gateway': {
    name: 'vercel-ai-gateway',
    baseUrl: 'https://ai-gateway.vercel.sh/v1',
    defaultModel: 'nvidia/nemotron-3.5-lightning-free',
    envKey: 'AI_GATEWAY_API_KEY',
    // Kept intact as the existing integration; enabled via AI_PROVIDER=vercel-ai-gateway.
    structuredMode: 'json_object',
    structuredStrict: false,
    supportsReasoningEffort: false,
  },
};

const STRUCTURED_MODES = ['json_schema', 'json_object', 'prompt_only'];

function clampInt(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), min), max);
}

export function getAiConfig(env = {}) {
  const hasGroqKey = Boolean(String(env.GROQ_API_KEY || '').trim());
  const hasGatewayKey = Boolean(String(env.AI_GATEWAY_API_KEY || '').trim());
  const requested = String(env.AI_PROVIDER || (hasGroqKey ? 'groq' : (hasGatewayKey ? 'vercel-ai-gateway' : 'groq')))
    .toLowerCase()
    .trim();
  const provider = AI_PROVIDERS[requested] || AI_PROVIDERS.groq;

  // Never mix credentials across providers.
  const apiKey = String(env[provider.envKey] || '').trim();
  const modelId = String(env.AI_MODEL || provider.defaultModel).trim();
  const baseUrl = String(env.AI_BASE_URL || provider.baseUrl).replace(/\/+$/, '');

  const configuredMode = String(env.AI_STRUCTURED_MODE || provider.structuredMode).toLowerCase().trim();
  const structuredMode = STRUCTURED_MODES.includes(configuredMode) ? configuredMode : provider.structuredMode;
  const reasoningEffort = String(env.AI_REASONING_EFFORT || 'low').toLowerCase().trim();

  return {
    provider: provider.name,
    modelId,
    apiKey,
    baseUrl,
    envKey: provider.envKey,
    structuredMode,
    structuredStrict: Boolean(env.AI_STRUCTURED_STRICT === '1' || (env.AI_STRUCTURED_STRICT == null && provider.structuredStrict)),
    timeoutMs: clampInt(env.AI_REQUEST_TIMEOUT_MS, 30000, 1000, 120000),
    maxRetries: clampInt(env.AI_MAX_RETRIES, 2, 0, 5),
    retryBaseMs: clampInt(env.AI_RETRY_BASE_MS, 500, 100, 10000),
    maxCompletionTokens: clampInt(env.AI_MAX_COMPLETION_TOKENS, 4096, 256, 16384),
    reasoningEffort: provider.supportsReasoningEffort && ['low', 'medium', 'high'].includes(reasoningEffort) ? reasoningEffort : null,
  };
}

export function structuredModeFallback(mode) {
  if (mode === 'json_schema') return 'json_object';
  if (mode === 'json_object') return 'prompt_only';
  return null;
}
