import { logAiUsage } from './audit.js';
import { assertAiDailyCap } from './daily-cap.js';
import { AiError } from './ai-error.js';
import { getAiConfig, structuredModeFallback, AI_PROVIDERS } from './ai-config.js';
import { zodToStrictJsonSchema } from './ai-json-schema.js';

export { AiError };

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function extractJson(text) {
  const t = String(text || '').trim();
  if (!t) throw new AiError('AI returned an empty response.', { status: 502, retryable: true, code: 'empty_response' });
  try { return JSON.parse(t); } catch {}
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (m) { try { return JSON.parse(m[1].trim()); } catch {} }
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const slice = t.slice(start, end + 1);
    try { return JSON.parse(slice); } catch {}
    try { return JSON.parse(slice.replace(/,\s*([}\]])/g, '$1')); } catch {}
  }
  throw new AiError('AI response was not valid JSON.', { status: 502, retryable: true, code: 'invalid_json' });
}

function parseUsage(data) {
  const u = data?.usage || {};
  const input = Number.isFinite(u.prompt_tokens ?? u.input_tokens) ? (u.prompt_tokens ?? u.input_tokens) : null;
  const output = Number.isFinite(u.completion_tokens ?? u.output_tokens) ? (u.completion_tokens ?? u.output_tokens) : null;
  return { inputTokens: input, outputTokens: output };
}

function parseRetryAfterMs(res) {
  const v = res.headers?.get?.('retry-after');
  if (!v) return null;
  const seconds = Number(v);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30000);
  const date = Date.parse(v);
  if (!Number.isNaN(date)) return Math.min(Math.max(date - Date.now(), 0), 30000);
  return null;
}

function classifyHttpError(status, bodyText, provider) {
  const detail = String(bodyText || '').slice(0, 200);
  if (status === 401 || status === 403) {
    return new AiError(`AI authentication/permission failed (${status}) for ${provider}. Check the provider API key and model access.`, {
      status: 502, retryable: false, code: 'auth_error',
    });
  }
  if (status === 429) {
    return new AiError(`AI rate limit reached (429) for ${provider}. Please retry shortly.`, {
      status: 429, retryable: true, code: 'rate_limited',
    });
  }
  if (status >= 500) {
    return new AiError(`AI provider server error (${status}) from ${provider}.`, {
      status: 503, retryable: true, code: 'provider_error',
    });
  }
  return new AiError(`AI request failed (${status}).${detail ? ` ${detail}` : ''}`, {
    status: 502, retryable: false, code: 'bad_request',
  });
}

function isUnsupportedResponseFormat(status, text, mode) {
  if (status !== 400 || mode === 'prompt_only') return false;
  return /response_format|json_schema|json_object|structured output|schema validation|unsupported/i.test(String(text || ''));
}

function shouldRetry(err) {
  if (err instanceof AiError) return err.retryable;
  if (err?.name === 'AbortError') return true;
  return true; // transient network/fetch errors
}

function buildUserPrompt(user, schemaName, { strict = false, repairHint = null } = {}) {
  const contract = strict
    ? `Return ONLY a single valid JSON object (no markdown, no explanation). Every field in the ${schemaName || 'output'} schema is required and all keys must be present.`
    : `Return ONLY a single valid JSON object (no markdown, no explanation). The JSON must match the required ${schemaName || 'output'} fields and types exactly.`;
  const banglaRule = 'All generated news text must be in natural, professional Bangla.';
  return `${user}\n\n${contract} ${banglaRule}${repairHint ? `\n\nPrevious output failed validation: ${repairHint} Fix these issues in your next JSON response.` : ''}`;
}

async function callChatCompletion({ config, system, user, taskType, mode, jsonSchema, strict, repairHint }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const body = {
      model: config.modelId,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: buildUserPrompt(user, taskType, { strict, repairHint }) }
      ],
      max_completion_tokens: config.maxCompletionTokens,
    };
    if (config.provider === 'groq' && config.reasoningEffort) body.reasoning_effort = config.reasoningEffort;
    if (mode === 'json_schema' && jsonSchema) {
      body.response_format = { type: 'json_schema', json_schema: jsonSchema };
    } else if (mode === 'json_object') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      signal: controller.signal,
      body: JSON.stringify(body)
    });
    clearTimeout(timer);

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = classifyHttpError(res.status, text, config.provider);
      if (err.code === 'rate_limited') err.retryAfterMs = parseRetryAfterMs(res);
      if (isUnsupportedResponseFormat(res.status, text, mode)) err.code = 'unsupported_response_format';
      // Some models reject reasoning_effort; drop it and let the caller retry.
      if (res.status === 400 && body.reasoning_effort && /reasoning_effort/i.test(text)) err.code = 'unsupported_reasoning_effort';
      throw err;
    }

    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function generateStructured({ db, env, taskType, system, user, schema, promptVersion }) {
  const config = getAiConfig(env);
  const { provider, modelId, apiKey, envKey } = config;

  if (!apiKey) {
    throw new AiError(`Missing API key for ${provider}. Set ${envKey} in apps/api/.dev.vars (server-side only).`, {
      status: 503, retryable: false, code: 'missing_api_key',
    });
  }
  await assertAiDailyCap(db, env);

  const jsonSchema = zodToStrictJsonSchema(schema, taskType === 'write' ? 'news_writer_draft' : 'news_analysis');
  let mode = config.structuredMode;
  let strict = config.structuredStrict && mode === 'json_schema';
  let reasoningEffort = config.reasoningEffort;
  let repairHint = null;
  let lastError;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      const data = await callChatCompletion({
        config: { ...config, reasoningEffort },
        system, user, taskType, mode, jsonSchema, strict, repairHint,
      });
      const content = data?.choices?.[0]?.message?.content;
      const raw = extractJson(content);
      const parsed = schema.safeParse(raw);
      const usage = parseUsage(data);

      if (!parsed.success) {
        const issue = parsed.error.issues?.[0];
        const detail = issue ? `${issue.path?.join('.') || 'output'}: ${issue.message}` : 'schema validation failed';
        repairHint = parsed.error.issues?.slice(0, 4).map((i) => `${i.path?.join('.') || 'output'}: ${i.message}`).join('; ');
        lastError = new AiError(`AI output failed schema validation (${detail}).`, {
          status: 502, retryable: true, code: 'schema_invalid',
        });
        if (attempt === config.maxRetries) {
          await logAiUsage(db, { provider, modelId, taskType, ...usage, status: 'invalid' }).catch(() => {});
          break;
        }
      } else {
        await logAiUsage(db, { provider, modelId, taskType, ...usage, status: 'success' }).catch(() => {});
        return { data: parsed.data, modelId, promptVersion, usage, provider };
      }
    } catch (err) {
      lastError = err;
      // Compatible alternatives when a model/provider rejects structured output parameters.
      if (err?.code === 'unsupported_response_format') {
        const nextMode = structuredModeFallback(mode);
        if (nextMode) {
          mode = nextMode;
          strict = false;
          continue; // immediate fallback, does not consume retry budget
        }
      }
      if (err?.code === 'unsupported_reasoning_effort' && reasoningEffort) {
        reasoningEffort = null;
        continue;
      }
      if (!shouldRetry(err) || attempt === config.maxRetries) break;
    }

    const retryAfterMs = lastError?.retryAfterMs;
    const backoff = retryAfterMs ?? Math.min(config.retryBaseMs * Math.pow(2, attempt), 8000);
    const jitter = Math.floor(Math.random() * 200);
    await sleep(backoff + jitter);
  }

  await logAiUsage(db, { provider, modelId, taskType, status: 'failed' }).catch(() => {});
  if (lastError instanceof AiError) throw lastError;
  if (lastError?.name === 'AbortError') {
    throw new AiError(`AI request timed out after ${config.timeoutMs}ms.`, { status: 504, retryable: true, code: 'timeout' });
  }
  throw new AiError('AI request failed due to a network/provider error.', { status: 503, retryable: true, code: 'network_error' });
}

export const __aiInternals = {
  extractJson, classifyHttpError, parseRetryAfterMs, buildUserPrompt,
  getAiConfig, zodToStrictJsonSchema, structuredModeFallback, AI_PROVIDERS,
};
