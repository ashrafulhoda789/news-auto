import { schema } from '@news-ai/database';
import { sql } from 'drizzle-orm';
import { AiError } from './ai.js';

export async function assertAiDailyCap(db, env) {
  const cap = Number(env.AI_DAILY_REQUEST_CAP || 50);
  if (!Number.isFinite(cap) || cap <= 0) return;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = await db.select({ value: sql`count(*)` }).from(schema.aiUsageLogs).where(sql`${schema.aiUsageLogs.createdAt} >= ${since}`);
  const used = Number(rows[0]?.value || 0);
  if (used >= cap) throw new AiError('আজকের এআই অনুরোধের সীমা পৌঁছে গেছে।', { status: 429, retryable: false });
}

export function remainingAiDailyCap(used, env) {
  const cap = Number(env.AI_DAILY_REQUEST_CAP || 50);
  return Math.max(cap - used, 0);
}
