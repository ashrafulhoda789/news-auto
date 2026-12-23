import { Hono } from 'hono';
import { getDb, schema } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { requireSameOrigin } from '../middleware/csrf.js';
import { ok, jsonError } from '../utils/http.js';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { runCollector } from '../jobs/collector.js';
import { runAnalyzer } from '../jobs/analyzer.js';
import { runWriter } from '../jobs/writer.js';
import { slugify, CATEGORY_BY_KEY } from '@news-ai/shared';

export const collectionRoutes = new Hono();
collectionRoutes.use('*', requireSameOrigin, requireAdmin);

function splitDescriptionToExcerptAndContent(rawDescription = '', fallbackTitle = '') {
  const cleaned = String(rawDescription || '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!cleaned) {
    const fb = String(fallbackTitle || '').trim();
    return { excerpt: fb, content: fb };
  }

  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    return {
      excerpt: lines[0],
      content: lines.slice(1).join('\n\n'),
    };
  }

  const match = cleaned.match(/^([\s\S]+?[।?!])\s+([\s\S]+)$/);
  if (match) {
    return {
      excerpt: match[1].trim(),
      content: match[2].trim(),
    };
  }

  return { excerpt: cleaned, content: cleaned };
}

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
  const sourceIdRaw = c.req.query('sourceId');
  const sourceId = sourceIdRaw ? Number(sourceIdRaw) : null;
  const limit = Math.min(Number(c.req.query('limit') || 50), 100);

  const whereParts = [];
  if (status) whereParts.push(eq(schema.collectedNews.status, status));
  if (sourceId && Number.isFinite(sourceId)) whereParts.push(eq(schema.collectedNews.sourceId, sourceId));
  const where = whereParts.length === 0 ? undefined : (whereParts.length === 1 ? whereParts[0] : and(...whereParts));

  const base = db.select({
    id: schema.collectedNews.id,
    title: schema.collectedNews.title,
    canonicalUrl: schema.collectedNews.canonicalUrl,
    status: schema.collectedNews.status,
    publishedAt: schema.collectedNews.publishedAt,
    collectedAt: schema.collectedNews.collectedAt,
    categoryHint: schema.collectedNews.categoryHint,
    sourceId: schema.collectedNews.sourceId,
    sourceName: schema.newsSources.name,
  }).from(schema.collectedNews)
    .innerJoin(schema.newsSources, eq(schema.collectedNews.sourceId, schema.newsSources.id));

  const items = where
    ? await base.where(where).orderBy(desc(schema.collectedNews.collectedAt)).limit(limit)
    : await base.orderBy(desc(schema.collectedNews.collectedAt)).limit(limit);

  // Resolve category for display: latest analysis category > categoryHint > null
  const ids = items.map((i) => i.id);
  let analysisCategoryByCollectedId = {};
  if (ids.length > 0) {
    const analyses = await db.select({
      collectedNewsId: schema.newsAnalysis.collectedNewsId,
      category: schema.newsAnalysis.category,
      createdAt: schema.newsAnalysis.createdAt,
    }).from(schema.newsAnalysis)
      .where(inArray(schema.newsAnalysis.collectedNewsId, ids))
      .orderBy(desc(schema.newsAnalysis.createdAt));
    for (const a of analyses) {
      if (!analysisCategoryByCollectedId[a.collectedNewsId]) {
        analysisCategoryByCollectedId[a.collectedNewsId] = a.category;
      }
    }
  }

  const mapped = items.map((item) => {
    const resolvedKey = analysisCategoryByCollectedId[item.id] || item.categoryHint || null;
    const categoryLabel = resolvedKey && CATEGORY_BY_KEY[resolvedKey] ? CATEGORY_BY_KEY[resolvedKey].label : null;
    return { ...item, category: resolvedKey, categoryLabel };
  });

  return ok(c, { items: mapped });
});

collectionRoutes.get('/collected-news/:id', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select().from(schema.collectedNews).where(eq(schema.collectedNews.id, id)).limit(1);
  if (!rows[0]) return jsonError(c, 404, 'সংগৃহীত আইটেম পাওয়া যায়নি।');
  const analyses = await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, id)).orderBy(desc(schema.newsAnalysis.createdAt));
  return ok(c, { item: rows[0], analyses });
});

collectionRoutes.post('/collected-news/:id/send-to-draft', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select({
    item: schema.collectedNews,
    sourceName: schema.newsSources.name,
    sourcePermission: schema.newsSources.permissionStatus,
  }).from(schema.collectedNews)
    .innerJoin(schema.newsSources, eq(schema.collectedNews.sourceId, schema.newsSources.id))
    .where(eq(schema.collectedNews.id, id)).limit(1);
  const row = rows[0];
  if (!row) return jsonError(c, 404, 'সংগৃহীত আইটেম পাওয়া যায়নি।');
  const item = row.item;

  // Idempotent: if a draft already exists for this collected item, return it.
  const existingDraft = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.collectedNewsId, item.id)).limit(1);
  if (existingDraft[0]) {
    if (item.status !== 'drafted') {
      await db.update(schema.collectedNews).set({ status: 'drafted' }).where(eq(schema.collectedNews.id, item.id));
    }
    return ok(c, { item: existingDraft[0], message: 'এই আইটেমটি আগে থেকেই খসড়ায় আছে।', alreadyExists: true });
  }

  // Resolve category (analysis > hint > fallback)
  const analysis = (await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, item.id)).orderBy(desc(schema.newsAnalysis.createdAt)).limit(1))[0] || null;
  const category = (analysis?.category && CATEGORY_BY_KEY[analysis.category])
    ? analysis.category
    : (item.categoryHint && CATEGORY_BY_KEY[item.categoryHint] ? item.categoryHint : 'national');

  const baseSlug = slugify(item.title || `news-${item.id}`).slice(0, 70) || `news-${item.id}`;
  let slug = baseSlug;
  const slugExists = await db.select({ id: schema.newsDrafts.id }).from(schema.newsDrafts).where(eq(schema.newsDrafts.slug, slug)).limit(1);
  if (slugExists[0]) slug = `${baseSlug}-${item.id}`.slice(0, 80);

  const title = String(item.title || 'শিরোনাম নেই').trim();
  const { excerpt: rawExcerpt, content: rawContent } = splitDescriptionToExcerptAndContent(
    item.description,
    title
  );
  const excerpt = (rawExcerpt || title).slice(0, 280);
  const content = rawContent || title || 'বিস্তারিত তথ্য পরে সম্পাদনা করুন।';
  const sourceAttribution = row.sourceName || 'সংযুক্ত সূত্র';
  const sourceUrls = [item.canonicalUrl].filter(Boolean);

  const inserted = await db.insert(schema.newsDrafts).values({
    eventGroupId: item.eventGroupId || item.id,
    collectedNewsId: item.id,
    title,
    slug,
    excerpt,
    content,
    seoTitle: title.slice(0, 70),
    metaDescription: excerpt.slice(0, 160),
    keywords: JSON.stringify([]),
    category,
    sourceAttribution,
    sourceUrls: JSON.stringify(sourceUrls),
    imageUrl: item.imageUrl || null,
    status: 'pending_review',
    modelId: 'manual-send',
    promptVersion: 'manual-v1',
  }).returning();

  await db.update(schema.collectedNews).set({ status: 'drafted' }).where(eq(schema.collectedNews.id, item.id));

  return ok(c, { item: inserted[0], message: 'সংগৃহীত আইটেমটি খসড়ায় পাঠানো হয়েছে।' }, 201);
});