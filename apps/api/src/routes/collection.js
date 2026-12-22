import { Hono } from 'hono';
import { getDb, schema } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { requireSameOrigin } from '../middleware/csrf.js';
import { ok, jsonError } from '../utils/http.js';
import { desc, eq } from 'drizzle-orm';
import { runCollector } from '../jobs/collector.js';
import { runAnalyzer } from '../jobs/analyzer.js';
import { runWriter } from '../jobs/writer.js';

export const collectionRoutes = new Hono();
collectionRoutes.use('*', requireSameOrigin, requireAdmin);

collectionRoutes.post('/collector/run', async (c) => {
  const db = getDb(c.env);
  const result = await runCollector(db, c.env, { trigger: 'manual' });
  return ok(c, { result });
});

collectionRoutes.post('/analysis/run', async (c) => {
  const db = getDb(c.env);
  // Auto-draft accepted + needs_review items immediately after analysis.
  const analyze = await runAnalyzer(db, c.env, { trigger: 'manual' });
  const write = await runWriter(db, c.env, { trigger: 'manual-auto-draft' });
  return ok(c, { result: { ...analyze, write } });
});

collectionRoutes.post('/pipeline/run', async (c) => {
  const db = getDb(c.env);
  const collect = await runCollector(db, c.env, { trigger: 'manual-pipeline' });
  const analyze = await runAnalyzer(db, c.env, { trigger: 'manual-pipeline' });
  const write = await runWriter(db, c.env, { trigger: 'manual-pipeline' });
  return ok(c, { result: { collect, analyze, write } });
});

collectionRoutes.get('/collected-news', async (c) => {
  const db = getDb(c.env);
  const status = c.req.query('status');
  const limit = Math.min(Number(c.req.query('limit') || 50), 100);
  let q = db.select({
    id: schema.collectedNews.id,
    title: schema.collectedNews.title,
    canonicalUrl: schema.collectedNews.canonicalUrl,
    status: schema.collectedNews.status,
    publishedAt: schema.collectedNews.publishedAt,
    collectedAt: schema.collectedNews.collectedAt,
    categoryHint: schema.collectedNews.categoryHint,
    sourceId: schema.collectedNews.sourceId,
    sourceName: schema.newsSources.name,
  }).from(schema.collectedNews).innerJoin(schema.newsSources, eq(schema.collectedNews.sourceId, schema.newsSources.id)).orderBy(desc(schema.collectedNews.collectedAt)).limit(limit);
  const items = status ? await db.select({
    id: schema.collectedNews.id, title: schema.collectedNews.title, canonicalUrl: schema.collectedNews.canonicalUrl,
    status: schema.collectedNews.status, publishedAt: schema.collectedNews.publishedAt, collectedAt: schema.collectedNews.collectedAt,
    categoryHint: schema.collectedNews.categoryHint, sourceId: schema.collectedNews.sourceId, sourceName: schema.newsSources.name,
  }).from(schema.collectedNews).innerJoin(schema.newsSources, eq(schema.collectedNews.sourceId, schema.newsSources.id)).where(eq(schema.collectedNews.status, status)).orderBy(desc(schema.collectedNews.collectedAt)).limit(limit) : await q;
  return ok(c, { items });
});

collectionRoutes.get('/collected-news/:id', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select().from(schema.collectedNews).where(eq(schema.collectedNews.id, id)).limit(1);
  if (!rows[0]) return jsonError(c, 404, 'Collected item not found.');
  const analyses = await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, id)).orderBy(desc(schema.newsAnalysis.createdAt));
  return ok(c, { item: rows[0], analyses });
});
