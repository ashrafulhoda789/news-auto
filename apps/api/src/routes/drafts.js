import { Hono } from 'hono';
import { getDb, schema } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { requireSameOrigin } from '../middleware/csrf.js';
import { ok, jsonError } from '../utils/http.js';
import { desc, eq } from 'drizzle-orm';
import { draftUpdateSchema, validateBanglaDraftFields, aiWriterSchema } from '@news-ai/validators';
import { slugify } from '@news-ai/shared';
import { writerSystem, writerUser, PROMPT_VERSION } from '../agents/prompts.js';
import { generateStructured, AiError } from '../services/ai.js';

export const draftRoutes = new Hono();
draftRoutes.use('*', requireSameOrigin, requireAdmin);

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

function mapDraft(row, analysis = null) {
  return {
    ...row,
    keywords: safeJson(row.keywords, []),
    sourceUrls: safeJson(row.sourceUrls, []),
    imageUrl: row.imageUrl || null,
    analysis,
  };
}
function safeJson(v, fallback) { try { return typeof v === 'string' ? JSON.parse(v) : (v ?? fallback); } catch { return fallback; } }

draftRoutes.get('/drafts', async (c) => {
  const db = getDb(c.env);
  const status = c.req.query('status');
  const limit = Math.min(Number(c.req.query('limit') || 50), 100);
  const q = db.select().from(schema.newsDrafts).orderBy(desc(schema.newsDrafts.createdAt)).limit(limit);
  const items = status
    ? await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.status, status)).orderBy(desc(schema.newsDrafts.createdAt)).limit(limit)
    : await q;
  return ok(c, { items: items.map((d) => mapDraft(d)) });
});

draftRoutes.get('/drafts/:id', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.id, id)).limit(1);
  const draft = rows[0];
  if (!draft) return jsonError(c, 404, 'খসড়া পাওয়া যায়নি।');
  let analysis = null;
  if (draft.collectedNewsId) {
    const aRows = await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, draft.collectedNewsId)).orderBy(desc(schema.newsAnalysis.createdAt)).limit(1);
    analysis = aRows[0] || null;
    if (analysis) {
      analysis.claimsToVerify = safeJson(analysis.claimsToVerify, []);
      analysis.relatedStoryIds = safeJson(analysis.relatedStoryIds, []);
    }
  }
  return ok(c, { item: mapDraft(draft, analysis) });
});

draftRoutes.post('/drafts/:id/generate', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const dRows = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.id, id)).limit(1);
  const draft = dRows[0];
  if (!draft) return jsonError(c, 404, 'খসড়া পাওয়া যায়নি।');
  const collectedId = draft.collectedNewsId;
  if (!collectedId) return jsonError(c, 400, 'খসড়ার সাথে সংগৃহীত সংবাদ সংযুক্ত নেই।');
  const item = (await db.select().from(schema.collectedNews).where(eq(schema.collectedNews.id, collectedId)).limit(1))[0];
  const source = item ? (await db.select().from(schema.newsSources).where(eq(schema.newsSources.id, item.sourceId)).limit(1))[0] : null;
  const analysis = (await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, collectedId)).orderBy(desc(schema.newsAnalysis.createdAt)).limit(1))[0] || null;
  try {
    const gen = await generateStructured({
      db, env: c.env, taskType: 'write-retry', promptVersion: PROMPT_VERSION, schema: aiWriterSchema,
      system: writerSystem,
      user: writerUser({ item, source, analysis, categories: [] })
    });
    const lang = validateBanglaDraftFields(gen.data);
    if (!lang.ok) throw new AiError(lang.issues.join(', '), { status: 502 });

    const split = item?.description
      ? splitDescriptionToExcerptAndContent(item.description, gen.data.title)
      : null;

    const baseSlug = slugify(gen.data.slug || gen.data.title || `news-${id}`).slice(0, 70) || `news-${id}`;
    const nextSlug = baseSlug === draft.slug ? draft.slug : (await (async () => {
      const exists = await db.select({ id: schema.newsDrafts.id }).from(schema.newsDrafts).where(eq(schema.newsDrafts.slug, baseSlug)).limit(1);
      return exists[0] && exists[0].id !== id ? `${baseSlug}-${id}`.slice(0, 90) : baseSlug;
    })());
    await db.update(schema.newsDrafts).set({
      title: gen.data.title,
      slug: nextSlug,
      excerpt: split?.excerpt || gen.data.excerpt,
      content: split?.content || gen.data.content,
      seoTitle: gen.data.seoTitle,
      metaDescription: gen.data.metaDescription,
      keywords: JSON.stringify(gen.data.keywords),
      category: gen.data.category,
      sourceAttribution: gen.data.sourceAttribution,
      sourceUrls: JSON.stringify(gen.data.sourceUrls),
      status: 'pending_review',
      rejectionReason: null,
      modelId: gen.modelId,
      promptVersion: gen.promptVersion,
      updatedAt: new Date().toISOString(),
    }).where(eq(schema.newsDrafts.id, id));
    return ok(c, { message: 'নতুন করে খসড়া তৈরি করা হয়েছে।' });
  } catch (e) {
    return jsonError(c, e.status || 502, e instanceof AiError ? e.message : 'খসড়া তৈরি ব্যর্থ।');
  }
});

draftRoutes.patch('/drafts/:id', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = draftUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonError(c, 400, 'খসড়ার তথ্য সঠিক নয়।', { issues: parsed.error.flatten() });
  const patch = { ...parsed.data, updatedAt: new Date().toISOString() };
  if (patch.keywords) patch.keywords = JSON.stringify(patch.keywords);
  const db = getDb(c.env);
  try {
    const item = await db.update(schema.newsDrafts).set(patch).where(eq(schema.newsDrafts.id, Number(c.req.param('id')))).returning();
    if (!item[0]) return jsonError(c, 404, 'খসড়া পাওয়া যায়নি।');
    return ok(c, { item: mapDraft(item[0]) });
  } catch (e) {
    const msg = String(e?.message || e);
    if (/UNIQUE constraint failed.*slug/i.test(msg)) return jsonError(c, 409, 'এই স্লগ ইতিমধ্যে ব্যবহার করা হয়েছে।');
    return jsonError(c, 500, 'খসড়া সংরক্ষণ ব্যর্থ।');
  }
});

draftRoutes.post('/drafts/:id/reject', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) return jsonError(c, 400, 'Please provide a rejection reason.');
  const admin = c.get('admin');
  const db = getDb(c.env);
  const item = await db.update(schema.newsDrafts).set({
    status: 'rejected', rejectionReason: reason, reviewedBy: admin?.id || null, reviewedAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  }).where(eq(schema.newsDrafts.id, Number(c.req.param('id')))).returning();
  if (!item[0]) return jsonError(c, 404, 'Draft not found.');
  return ok(c, { item: mapDraft(item[0]) });
});

draftRoutes.delete('/drafts/:id', async (c) => {
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.id, id)).limit(1);
  const draft = rows[0];
  if (!draft) return jsonError(c, 404, 'Draft not found.');

  const published = await db.select({ id: schema.publishedNews.id }).from(schema.publishedNews).where(eq(schema.publishedNews.draftId, id)).limit(1);
  if (published[0]) {
    return jsonError(c, 409, 'This draft is already published and cannot be removed.');
  }

  await db.delete(schema.newsDrafts).where(eq(schema.newsDrafts.id, id));

  // If the collected item was marked drafted only because of this draft, make it reusable.
  if (draft.collectedNewsId) {
    const otherDraft = await db.select({ id: schema.newsDrafts.id }).from(schema.newsDrafts).where(eq(schema.newsDrafts.collectedNewsId, draft.collectedNewsId)).limit(1);
    if (!otherDraft[0]) {
      const collectedRows = await db.select({ status: schema.collectedNews.status }).from(schema.collectedNews).where(eq(schema.collectedNews.id, draft.collectedNewsId)).limit(1);
      const collected = collectedRows[0];
      if (collected && collected.status === 'drafted') {
        await db.update(schema.collectedNews).set({ status: 'accepted' }).where(eq(schema.collectedNews.id, draft.collectedNewsId));
      }
    }
  }

  return ok(c, { deleted: true, id, message: 'Draft removed.' });
});

// Step 2: Drafts -> Review queue
draftRoutes.post('/drafts/:id/review', async (c) => {
  const admin = c.get('admin');
  if (!admin || admin.role !== 'admin') return jsonError(c, 403, 'রিভিউয়ে পাঠানোর অনুমতি নেই।');
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const rows = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.id, id)).limit(1);
  const draft = rows[0];
  if (!draft) return jsonError(c, 404, 'খসড়া পাওয়া যায়নি।');
  if (draft.status === 'in_review') return ok(c, { item: mapDraft(draft), message: 'খসড়াটি ইতিমধ্যে পর্যালোচনায় আছে।' });
  if (draft.status !== 'pending_review') return jsonError(c, 400, 'কেবল খসড়া অবস্থায় থাকা আইটেম রিভিউয়ে পাঠানো যায়।');
  const updatedAt = new Date().toISOString();
  const updated = await db.update(schema.newsDrafts)
    .set({ status: 'in_review', updatedAt })
    .where(eq(schema.newsDrafts.id, id)).returning();
  return ok(c, { item: mapDraft(updated[0]), message: 'খসড়াটি পর্যালোচনার জন্য পাঠানো হয়েছে।' });
});

// Step 3: Publish all review-ready drafts in a single operation
draftRoutes.post('/drafts/publish-all', async (c) => {
  const admin = c.get('admin');
  if (!admin || admin.role !== 'admin') return jsonError(c, 403, 'প্রকাশের অনুমতি নেই।');
  const db = getDb(c.env);
  const ready = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.status, 'in_review')).orderBy(desc(schema.newsDrafts.createdAt));
  const statements = [];
  const skipped = [];
  const publishedAt = new Date().toISOString();
  for (const draft of ready) {
    const lang = validateBanglaDraftFields(draft);
    if (!lang.ok) { skipped.push({ id: draft.id, reason: 'bangla_validation_failed', issues: lang.issues }); continue; }
    const existing = await db.select({ id: schema.publishedNews.id }).from(schema.publishedNews).where(eq(schema.publishedNews.slug, draft.slug)).limit(1);
    if (existing[0]) { skipped.push({ id: draft.id, reason: 'slug_already_published' }); continue; }
    statements.push(db.insert(schema.publishedNews).values({
      draftId: draft.id,
      title: draft.title,
      slug: draft.slug,
      excerpt: draft.excerpt,
      content: draft.content,
      seoTitle: draft.seoTitle,
      metaDescription: draft.metaDescription,
      keywords: draft.keywords,
      category: draft.category,
      sourceAttribution: draft.sourceAttribution,
      sourceUrls: draft.sourceUrls,
      imageUrl: draft.imageUrl || null,
      publishedAt,
      publishedBy: admin.id
    }));
    statements.push(db.update(schema.newsDrafts).set({
      status: 'published', reviewedBy: admin.id, reviewedAt: publishedAt, updatedAt: publishedAt
    }).where(eq(schema.newsDrafts.id, draft.id)));
  }
  const count = statements.length / 2;
  if (count > 0) {
    if (typeof db.batch === 'function') await db.batch(statements);
    else for (const stmt of statements) await stmt;
  }
  return ok(c, { count, skipped, message: `${count} টি সংবাদ প্রকাশিত হয়েছে।` });
});

draftRoutes.post('/drafts/:id/publish', async (c) => {
  const admin = c.get('admin');
  if (!admin || admin.role !== 'admin') return jsonError(c, 403, 'প্রকাশের অনুমতি নেই।');
  const db = getDb(c.env);
  const id = Number(c.req.param('id'));
  const drafts = await db.select().from(schema.newsDrafts).where(eq(schema.newsDrafts.id, id)).limit(1);
  const draft = drafts[0];
  if (!draft) return jsonError(c, 404, 'খসড়া পাওয়া যায়নি।');
  if (draft.status === 'published') {
    const already = await db.select().from(schema.publishedNews).where(eq(schema.publishedNews.draftId, id)).limit(1);
    return ok(c, { item: already[0], message: 'সংবাদটি আগেই প্রকাশিত হয়েছে।' });
  }
  if (!['in_review', 'pending_review'].includes(draft.status)) return jsonError(c, 400, 'কেবল পর্যালোচনার জন্য প্রস্তুত খসড়া প্রকাশ করা যায়।');
  const lang = validateBanglaDraftFields(draft);
  if (!lang.ok) return jsonError(c, 400, 'প্রকাশের আগে বাংলা ভাষা যাচাই ব্যর্থ।', { issues: lang.issues });
  const existing = await db.select().from(schema.publishedNews).where(eq(schema.publishedNews.slug, draft.slug)).limit(1);
  if (existing[0]) return jsonError(c, 409, 'এই স্লগে ইতিমধ্যে সংবাদ প্রকাশিত হয়েছে।');
  const publishedAt = new Date().toISOString();
  const inserted = await db.insert(schema.publishedNews).values({
    draftId: draft.id,
    title: draft.title,
    slug: draft.slug,
    excerpt: draft.excerpt,
    content: draft.content,
    seoTitle: draft.seoTitle,
    metaDescription: draft.metaDescription,
    keywords: draft.keywords,
    category: draft.category,
    sourceAttribution: draft.sourceAttribution,
    sourceUrls: draft.sourceUrls,
    imageUrl: draft.imageUrl || null,
    publishedAt,
    publishedBy: admin.id
  }).returning();
  await db.update(schema.newsDrafts).set({ status: 'published', reviewedBy: admin.id, reviewedAt: publishedAt, updatedAt: publishedAt }).where(eq(schema.newsDrafts.id, id));
  return ok(c, { item: inserted[0], message: 'সংবাদটি সফলভাবে প্রকাশিত হয়েছে।' });
});