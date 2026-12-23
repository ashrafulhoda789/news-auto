import { getDb, schema } from '@news-ai/database';
import { and, eq, desc, sql, inArray } from 'drizzle-orm';
import { aiWriterSchema, validateBanglaDraftFields } from '@news-ai/validators';
import { OFFICIAL_CATEGORIES, CATEGORY_BY_KEY } from '@news-ai/shared';
import { generateStructured, AiError } from '../services/ai.js';
import { logJob } from '../services/audit.js';
import { writerSystem, writerUser, PROMPT_VERSION } from '../agents/prompts.js';

export async function runWriter(db, env, opts = {}) {
  const startedAt = new Date().toISOString();
  const categorySettings = await db.select().from(schema.categories).where(eq(schema.categories.enabled, true));
  const categoryTargets = Object.fromEntries(categorySettings.map((c) => [c.key, Math.min(Math.max(c.targetCount, 1), 2)]));
  const maxPerCategory = Math.min(Math.max(Number(env.COLLECTOR_MAX_PER_CATEGORY || 1), 1), 2);
  const limit = Math.min(Number(env.COLLECTOR_BATCH_SIZE || 10), 25);
  // Auto-draft both accepted and needs_review items from the analyzer.
  const candidates = await db.select().from(schema.collectedNews)
    .where(inArray(schema.collectedNews.status, ['accepted', 'needs_review']))
    .orderBy(desc(schema.collectedNews.collectedAt)).limit(limit);
  const results = [];
  const categoryCounts = {};
  for (const item of candidates) {
    const analysisRows = await db.select().from(schema.newsAnalysis).where(eq(schema.newsAnalysis.collectedNewsId, item.id)).orderBy(desc(schema.newsAnalysis.createdAt)).limit(1);
    const analysis = analysisRows[0];
    if (!analysis || !['accept', 'needs_review'].includes(analysis.decision)) {
      results.push({ id: item.id, status: 'skipped', reason: 'no_draftable_analysis' });
      continue;
    }
    const category = analysis.category;
    if (!CATEGORY_BY_KEY[category]) { results.push({ id: item.id, status: 'skipped', reason: 'invalid_category' }); continue; }
    if (categoryTargets[category] === undefined) { results.push({ id: item.id, status: 'skipped', reason: 'category_disabled' }); continue; }
    categoryCounts[category] = categoryCounts[category] || 0;
    if (categoryCounts[category] >= Math.min(categoryTargets[category], maxPerCategory)) { results.push({ id: item.id, status: 'skipped', reason: 'category_target_met' }); continue; }
    const source = (await db.select().from(schema.newsSources).where(eq(schema.newsSources.id, item.sourceId)).limit(1))[0];
    if (!source || !['approved', 'metadata_only'].includes(source.permissionStatus)) {
      await db.update(schema.collectedNews).set({ status: 'rejected' }).where(eq(schema.collectedNews.id, item.id));
      results.push({ id: item.id, status: 'rejected', reason: 'source_not_permitted' });
      continue;
    }
    try {
      const gen = await generateStructured({
        db, env, taskType: 'write', promptVersion: PROMPT_VERSION, schema: aiWriterSchema,
        system: writerSystem,
        user: writerUser({ item, source, analysis, categories: OFFICIAL_CATEGORIES.map((c) => ({ key: c.key, label: c.label })) })
      });
      const draftData = gen.data;
      const langCheck = validateBanglaDraftFields(draftData);
      if (!langCheck.ok) throw new AiError(`বাংলা ভাষা যাচাই ব্যর্থ: ${langCheck.issues.join(', ')}`, { status: 502, retryable: false });
      const baseSlug = slugify(draftData.slug || draftData.title || `news-${item.id}`).slice(0, 70) || `news-${item.id}`;
      const existingSlug = await db.select({ id: schema.newsDrafts.id }).from(schema.newsDrafts).where(eq(schema.newsDrafts.slug, baseSlug)).limit(1);
      const slug = existingSlug[0] ? `${baseSlug}-${Date.now()}`.slice(0, 90) : baseSlug;
      const finalCategory = category;
      const inserted = await db.insert(schema.newsDrafts).values({
        eventGroupId: item.eventGroupId || item.id,
        collectedNewsId: item.id,
        title: draftData.title,
        slug,
        excerpt: draftData.excerpt,
        content: draftData.content,
        seoTitle: draftData.seoTitle,
        metaDescription: draftData.metaDescription,
        keywords: JSON.stringify(draftData.keywords),
        category: finalCategory,
        sourceAttribution: draftData.sourceAttribution,
        sourceUrls: JSON.stringify(draftData.sourceUrls),
        imageUrl: item.imageUrl || null,
        status: 'pending_review',
        modelId: gen.modelId,
        promptVersion: gen.promptVersion
      }).returning();
      await db.update(schema.collectedNews).set({ status: 'drafted' }).where(eq(schema.collectedNews.id, item.id));
      categoryCounts[category] += 1;
      results.push({ id: item.id, status: 'drafted', draftId: inserted[0]?.id });
    } catch (e) {
      const msg = e instanceof AiError ? e.message : 'খসড়া তৈরি ব্যর্থ';
      await logJob(db, { jobType: 'write_item', sourceId: item.sourceId, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: msg, metadata: { collectedNewsId: item.id } });
      results.push({ id: item.id, status: 'failed', error: msg });
    }
  }
  const unmet = categorySettings.filter((c) => (categoryCounts[c.key] || 0) < Math.min(c.targetCount, maxPerCategory)).map((c) => ({ category: c.key, reason: 'no_eligible_item' }));
  await logJob(db, { jobType: 'write_all', status: results.some(r=>r.status==='failed') ? 'partial' : 'completed', startedAt, finishedAt: new Date().toISOString(), itemsProcessed: results.length, metadata: { trigger: opts.trigger || 'manual', results, categoryCounts, unmet } });
  return { processed: results.length, categoryCounts, unmet, results };
}
