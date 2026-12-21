import { getDb, schema } from '@news-ai/database';
import { and, eq, desc } from 'drizzle-orm';
import { aiAnalysisSchema } from '@news-ai/validators';
import { OFFICIAL_CATEGORIES, CATEGORY_KEYS } from '@news-ai/shared';
import { generateStructured, AiError } from '../services/ai.js';
import { logJob } from '../services/audit.js';
import { analyzerSystem, analyzerUser, PROMPT_VERSION } from '../agents/prompts.js';
import { truncate, similarity } from '../utils/text.js';

export async function runAnalyzer(db, env, opts = {}) {
  const startedAt = new Date().toISOString();
  const limit = Math.min(Number(env.COLLECTOR_BATCH_SIZE || 10), 25);
  const candidates = await db.select().from(schema.collectedNews)
    .where(eq(schema.collectedNews.status, 'collected'))
    .orderBy(desc(schema.collectedNews.collectedAt)).limit(limit);
  const results = [];
  for (const item of candidates) {
    const source = (await db.select().from(schema.newsSources).where(eq(schema.newsSources.id, item.sourceId)).limit(1))[0];
    if (!source || !['approved','metadata_only'].includes(source.permissionStatus)) {
      await db.update(schema.collectedNews).set({ status: 'rejected' }).where(eq(schema.collectedNews.id, item.id));
      results.push({ id: item.id, status: 'rejected', reason: 'source_not_permitted' });
      continue;
    }
    const recent = await db.select({ id: schema.collectedNews.id, title: schema.collectedNews.title, canonicalUrl: schema.collectedNews.canonicalUrl, eventGroupId: schema.collectedNews.eventGroupId })
      .from(schema.collectedNews).where(eq(schema.collectedNews.status, 'drafted')).orderBy(desc(schema.collectedNews.collectedAt)).limit(20);
    const similar = recent.filter((r) => similarity(item.title, r.title) >= 0.45).map((r) => ({ id: r.id, title: r.title, eventGroupId: r.eventGroupId }));
    try {
      const gen = await generateStructured({
        db, env, taskType: 'analyze', promptVersion: PROMPT_VERSION, schema: aiAnalysisSchema,
        system: analyzerSystem,
        user: analyzerUser({ item: { ...item, description: truncate(item.description, 600) }, source, related: similar, categories: OFFICIAL_CATEGORIES.map((c) => ({ key: c.key, label: c.label })) })
      });
      const a = gen.data;
      const eventGroupId = a.duplicate && a.relatedStoryIds?.[0] ? Number(a.relatedStoryIds[0]) || null : item.eventGroupId;
      await db.insert(schema.newsAnalysis).values({
        collectedNewsId: item.id,
        decision: a.decision,
        duplicate: a.duplicate,
        relevanceScore: a.relevanceScore,
        category: a.category,
        reliabilityStatus: a.reliabilityStatus,
        reason: a.reason,
        claimsToVerify: JSON.stringify(a.claimsToVerify || []),
        relatedStoryIds: JSON.stringify(a.relatedStoryIds || []),
        modelId: gen.modelId,
        promptVersion: gen.promptVersion,
      });
      const newStatus = a.decision === 'accept' ? 'accepted' : (a.decision === 'needs_review' ? 'needs_review' : 'rejected');
      await db.update(schema.collectedNews).set({ status: newStatus, eventGroupId, categoryHint: a.category }).where(eq(schema.collectedNews.id, item.id));
      results.push({ id: item.id, status: newStatus, category: a.category });
    } catch (e) {
      const msg = e instanceof AiError ? e.message : 'AI বিশ্লেষণ ব্যর্থ';
      await logJob(db, { jobType: 'analyze_item', sourceId: item.sourceId, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: msg, metadata: { collectedNewsId: item.id } });
      results.push({ id: item.id, status: 'failed', error: msg });
    }
  }
  await logJob(db, { jobType: 'analyze_all', status: results.some(r=>r.status==='failed') ? 'partial' : 'completed', startedAt, finishedAt: new Date().toISOString(), itemsProcessed: results.length, metadata: { trigger: opts.trigger || 'manual', results } });
  return { processed: results.length, results };
}
