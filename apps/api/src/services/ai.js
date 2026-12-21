import { logAiUsage } from './audit.js';
import { assertAiDailyCap } from './daily-cap.js';

export class AiError extends Error {
  constructor(message, { status = 500, retryable = false } = {}) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function extractJson(text) {
  const t = String(text || '').trim();
  try { return JSON.parse(t); } catch {}
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (m) { try { return JSON.parse(m[1].trim()); } catch {} }
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(t.slice(start, end + 1)); } catch {}
    try { return JSON.parse(t.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1')); } catch {}
  }
  throw new AiError('AI উত্তর বৈধ JSON নয়।', { status: 502, retryable: true });
}

function parseUsage(data) {
  const u = data?.usage || {};
  const input = Number.isFinite(u.prompt_tokens ?? u.input_tokens) ? (u.prompt_tokens ?? u.input_tokens) : null;
  const output = Number.isFinite(u.completion_tokens ?? u.output_tokens) ? (u.completion_tokens ?? u.output_tokens) : null;
  return { inputTokens: input, outputTokens: output };
}

export async function generateStructured({ db, env, taskType, system, user, schema, promptVersion }) {
  const provider = env.AI_PROVIDER || 'vercel-ai-gateway';
  const modelId = env.AI_MODEL || 'nvidia/nemotron-3.5-lightning-free';
  const apiKey = env.AI_GATEWAY_API_KEY;
  const timeout = Number(env.AI_REQUEST_TIMEOUT_MS || 20000);
  const maxRetries = Math.min(Math.max(Number(env.AI_MAX_RETRIES ?? 2), 0), 4);
  if (!apiKey) throw new AiError('AI Gateway API key কনফিগার করা নেই।', { status: 503, retryable: false });
  await assertAiDailyCap(db, env);

  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user }
          ],
          temperature: 0.2,
          response_format: { type: 'json_object' }
        })
      });
      clearTimeout(timer);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const status = res.status;
        const retryable = status === 429 || status >= 500;
        throw new AiError(`AI Gateway ত্রুটি (${status})`, { status: retryable ? 503 : 502, retryable });
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      const raw = extractJson(content);
      const parsed = schema.safeParse(raw);
      const usage = parseUsage(data);
      await logAiUsage(db, { provider, modelId, taskType, ...usage, status: parsed.success ? 'success' : 'invalid' });
      if (!parsed.success) {
        throw new AiError('AI আউটপুট বৈধ কাঠামোতে নেই।', { status: 502, retryable: true });
      }
      return { data: parsed.data, modelId, promptVersion, usage };
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      const retryable = err instanceof AiError ? err.retryable : (err?.name === 'AbortError');
      if (!retryable || attempt === maxRetries) break;
      await sleep(400 * Math.pow(2, attempt));
    }
  }
  await logAiUsage(db, { provider, modelId, taskType, status: 'failed' }).catch(() => {});
  if (lastError instanceof AiError) throw lastError;
  throw new AiError('AI অনুরোধ সম্পন্ন করা যায়নি।', { status: 503, retryable: true });
}
