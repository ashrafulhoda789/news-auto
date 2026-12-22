import { Hono } from 'hono';
import { getDb, schema } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { ok } from '../utils/http.js';
import { DEFAULT_AI_DAILY_CAP } from '../services/daily-cap.js';
import { desc, eq, sql } from 'drizzle-orm';

export const adminRoutes = new Hono();
adminRoutes.use('*', requireAdmin);

async function count(db, table) {
  const r = await db.select({ value: sql`count(*)` }).from(table);
  return Number(r[0]?.value || 0);
}

adminRoutes.get('/overview', async (c) => {
  const db = getDb(c.env);
  const [draftsReview, draftsPending, published, failedJobs, collected] = await Promise.all([
    countWhere(db, schema.newsDrafts, eq(schema.newsDrafts.status, 'in_review')),
    countWhere(db, schema.newsDrafts, eq(schema.newsDrafts.status, 'pending_review')),
    count(db, schema.publishedNews),
    countWhere(db, schema.jobLogs, eq(schema.jobLogs.status, 'failed')),
    count(db, schema.collectedNews)
  ]);
  const recentJobs = await db.select().from(schema.jobLogs).orderBy(desc(schema.jobLogs.startedAt)).limit(10);
  return ok(c, { metrics: { collected, draftsPending, draftsReview, published, failedJobs }, recentJobs });
});

adminRoutes.get('/jobs', async (c) => {
  const db = getDb(c.env);
  const limit = Math.min(Number(c.req.query('limit') || 50), 100);
  const items = await db.select().from(schema.jobLogs).orderBy(desc(schema.jobLogs.startedAt)).limit(limit);
  return ok(c, { items });
});

adminRoutes.get('/ai-usage', async (c) => {
  const db = getDb(c.env);
  const limit = Math.min(Number(c.req.query('limit') || 50), 100);
  const items = await db.select().from(schema.aiUsageLogs).orderBy(desc(schema.aiUsageLogs.createdAt)).limit(limit);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const r = await db.select({ value: sql`count(*)` }).from(schema.aiUsageLogs).where(sql`${schema.aiUsageLogs.createdAt} >= ${since}`);
  return ok(c, { items, last24Hours: Number(r[0]?.value || 0), dailyCap: Number(c.env.AI_DAILY_REQUEST_CAP || DEFAULT_AI_DAILY_CAP) });
});

async function countWhere(db, table, where) {
  const r = await db.select({ value: sql`count(*)` }).from(table).where(where);
  return Number(r[0]?.value || 0);
}
