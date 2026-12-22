import { schema } from '@news-ai/database';
import { sql } from 'drizzle-orm';
import { AiError } from './ai-error.js';

// Default allows multiple normal batches (analyze + write) per day without blocking.
// Set AI_DAILY_REQUEST_CAP=0 to disable the cap entirely.
export const DEFAULT_AI_DAILY_CAP = 200;

function getAiDailyCap(env) {
  const raw = env?.AI_DAILY_REQUEST_CAP;
  if (raw === undefined || raw === null || raw === '') return DEFAULT_AI_DAILY_CAP;
  const cap = Number(raw);
  return Number.isFinite(cap) ? cap : DEFAULT_AI_DAILY_CAP;
}

export async function assertAiDailyCap(db, env) {
  const cap = getAiDailyCap(env);
  if (cap <= 0) return;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = await db.select({ value: sql`count(*)` }).from(schema.aiUsageLogs).where(sql`${schema.aiUsageLogs.createdAt} >= ${since}`);
  const used = Number(rows[0]?.value || 0);
  if (used >= cap) throw new AiError('Daily AI request cap reached.', { status: 429, retryable: false, code: 'daily_cap' });
}

export function remainingAiDailyCap(used, env) {
  const cap = getAiDailyCap(env);
  if (cap <= 0) return 0;
  return Math.max(cap - used, 0);
}
