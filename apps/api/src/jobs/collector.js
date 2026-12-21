import { getDb, schema, ensureSeedData } from '@news-ai/database';
import { eq, and, desc, gte, inArray, sql } from 'drizzle-orm';
import { parseFeed } from '../services/parser.js';
import { normalizeUrl, normalizeTitle, hashText, truncate, similarity } from '../utils/text.js';
import { logJob } from '../services/audit.js';

import { OFFICIAL_CATEGORIES, CATEGORY_BY_KEY } from '@news-ai/shared';

export async function runCollector(db, env, opts = {}) {
  await ensureSeedData(db);
  const startedAt = new Date().toISOString();
  const sources = await db.select().from(schema.newsSources).where(and(eq(schema.newsSources.enabled, true), eq(schema.newsSources.permissionStatus, 'approved')));
  let totalNew = 0; let failed = 0;
  const perSource = [];
  for (const source of sources) {
    try {
      const r = await runCollectorForSource(db, env, source.id, opts, source);
      totalNew += r.newItems || 0;
      perSource.push({ sourceId: source.id, name: source.name, ...r });
      if (r.status === 'failed') failed++;
    } catch (e) {
      failed++;
      perSource.push({ sourceId: source.id, name: source.name, status: 'failed', error: String(e.message || e) });
    }
  }
  const status = failed === 0 ? 'completed' : (failed < sources.length ? 'partial' : 'failed');
  await logJob(db, { jobType: 'collect_all', status, startedAt, finishedAt: new Date().toISOString(), itemsProcessed: totalNew, metadata: { trigger: opts.trigger || 'manual', sources: perSource.length, failed } });
  return { status, sources: perSource, totalNew };
}

export async function runCollectorForSource(db, env, sourceId, opts = {}, sourceRow = null) {
  await ensureSeedData(db);
  const startedAt = new Date().toISOString();
  const source = sourceRow || (await db.select().from(schema.newsSources).where(eq(schema.newsSources.id, Number(sourceId))).limit(1))[0];
  if (!source) return { status: 'failed', error: 'সূত্র পাওয়া যায়নি।' };
  if (!source.enabled) return { status: 'failed', error: 'সূত্র নিষ্ক্রিয়।' };
  if (!['approved','metadata_only'].includes(source.permissionStatus)) {
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: 'অনুমতি অনুমোদিত নয়', metadata: { permissionStatus: source.permissionStatus } });
    return { status: 'failed', error: 'সূত্রের অনুমতি অনুমোদিত নয়।' };
  }
  if (!source.feedUrl) {
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: 'ফিড URL নেই' });
    return { status: 'failed', error: 'ফিড URL নেই।' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(source.feedUrl, { signal: controller.signal, headers: { 'User-Agent': 'BanglaNewsCollector/0.1 (+authorized-use)' } });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`ফিড আনা যায়নি (HTTP ${res.status})`);
    const xml = await res.text();
    const parsed = parseFeed(xml, source.feedUrl);
    const maxAgeHours = Number(env.COLLECTOR_ITEM_MAX_AGE_HOURS || 72);
    const cutoff = Date.now() - maxAgeHours * 3600 * 1000;
    let newItems = 0; let duplicates = 0; let skipped = 0;
    for (const item of parsed.slice(0, 50)) {
      if (!item.url) { skipped++; continue; }
      let canonicalUrl;
      try { canonicalUrl = normalizeUrl(item.url); } catch { skipped++; continue; }
      const publishedAt = item.publishedAt && !Number.isNaN(new Date(item.publishedAt).getTime()) ? new Date(item.publishedAt).toISOString() : null;
      if (publishedAt && new Date(publishedAt).getTime() < cutoff) { skipped++; continue; }
      const normTitle = normalizeTitle(item.title);
      const titleHash = await hashText(normTitle || canonicalUrl);
      const existing = await db.select({ id: schema.collectedNews.id }).from(schema.collectedNews).where(and(eq(schema.collectedNews.sourceId, source.id), eq(schema.collectedNews.canonicalUrl, canonicalUrl))).limit(1);
      if (existing[0]) { duplicates++; continue; }
      // title-hash duplicate across recent items -> mark as duplicate record but don't create draft candidate
      const hashDup = await db.select({ id: schema.collectedNews.id }).from(schema.collectedNews).where(eq(schema.collectedNews.normalizedTitleHash, titleHash)).limit(1);
      const status = hashDup[0] ? 'duplicate' : 'collected';
      const categoryHint = mapCategoryHint(source, item.categoryHint);
      await db.insert(schema.collectedNews).values({
        sourceId: source.id,
        externalId: item.externalId || null,
        title: item.title || '(শিরোনাম নেই)',
        canonicalUrl,
        normalizedTitleHash: titleHash,
        description: source.permissionStatus === 'metadata_only' ? null : (item.description || null),
        publishedAt,
        collectedAt: new Date().toISOString(),
        status,
        eventGroupId: hashDup[0] ? hashDup[0].id : null,
        categoryHint,
        rawMetadata: JSON.stringify({ author: item.author || null, originalCategory: item.categoryHint || null, feedUrl: source.feedUrl })
      });
      if (status === 'collected') newItems++; else duplicates++;
    }
    await db.update(schema.newsSources).set({ lastFetchedAt: new Date().toISOString(), lastSuccessAt: new Date().toISOString(), lastError: null, updatedAt: new Date().toISOString() }).where(eq(schema.newsSources.id, source.id));
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'completed', startedAt, finishedAt: new Date().toISOString(), itemsProcessed: newItems, metadata: { duplicates, skipped, parsed: parsed.length, trigger: opts.trigger || 'manual' } });
    return { status: 'completed', newItems, duplicates, skipped, parsed: parsed.length };
  } catch (e) {
    const msg = String(e?.message || e).slice(0, 500);
    await db.update(schema.newsSources).set({ lastFetchedAt: new Date().toISOString(), lastError: msg, updatedAt: new Date().toISOString() }).where(eq(schema.newsSources.id, source.id));
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: msg });
    return { status: 'failed', error: msg };
  }
}

function mapCategoryHint(source, rawCategory) {
  if (!rawCategory) return null;
  let mapping = {};
  try { mapping = typeof source.categoryMapping === 'string' ? JSON.parse(source.categoryMapping) : (source.categoryMapping || {}); } catch {}
  const key = String(rawCategory).trim().toLowerCase();
  if (mapping[key]) return mapping[key];
  // try match by Bangla label or key
  for (const c of OFFICIAL_CATEGORIES) {
    if (c.key === key || c.slug === key || c.label === rawCategory) return c.key;
  }
  return null;
}

export async function getCollectionStats(db) {
  const total = await db.select({ count: sql`count(*)` }).from(schema.collectedNews);
  return { total: Number(total[0]?.count || 0) };
}
