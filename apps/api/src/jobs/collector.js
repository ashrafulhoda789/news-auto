import { schema, ensureSeedData } from '@news-ai/database';
import { eq, and, desc, inArray, sql } from 'drizzle-orm';
import { parseFeed, extractImageFromHtmlMeta } from '../services/parser.js';
import { normalizeUrl, normalizeTitle, hashText } from '../utils/text.js';
import { logJob } from '../services/audit.js';
import { OFFICIAL_CATEGORIES } from '@news-ai/shared';

export async function runCollector(db, env, opts = {}) {
  await ensureSeedData(db);
  const startedAt = new Date().toISOString();
  const sources = await db.select().from(schema.newsSources).where(
    and(
      eq(schema.newsSources.enabled, true),
      inArray(schema.newsSources.permissionStatus, ['approved', 'metadata_only'])
    )
  );
  if (sources.length === 0) {
    const totalSources = await db.select({ value: sql`count(*)` }).from(schema.newsSources);
    const enabledCount = await db.select({ value: sql`count(*)` }).from(schema.newsSources).where(eq(schema.newsSources.enabled, true));
    const approvedCount = await db.select({ value: sql`count(*)` }).from(schema.newsSources).where(inArray(schema.newsSources.permissionStatus, ['approved', 'metadata_only']));
    const meta = {
      trigger: opts.trigger || 'manual',
      reason: 'no_eligible_sources',
      totalSources: Number(totalSources[0]?.value || 0),
      enabledSources: Number(enabledCount[0]?.value || 0),
      permittedSources: Number(approvedCount[0]?.value || 0),
      hint: 'Enable a source and set permissionStatus to approved or metadata_only, and ensure feedUrl is set.'
    };
    await logJob(db, { jobType: 'collect_all', status: 'completed', startedAt, finishedAt: new Date().toISOString(), itemsProcessed: 0, metadata: meta });
    return { status: 'completed', sources: [], totalNew: 0, ...meta };
  }

  let totalNew = 0;
  let failed = 0;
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
  if (!source) return { status: 'failed', error: 'Source not found.' };
  if (!source.enabled) return { status: 'failed', error: 'Source is disabled. Enable it first.' };
  if (!['approved', 'metadata_only'].includes(source.permissionStatus)) {
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: 'Source permission not approved', metadata: { permissionStatus: source.permissionStatus } });
    return { status: 'failed', error: 'Source permission is not approved/metadata_only.' };
  }
  if (!source.feedUrl) {
    await logJob(db, { jobType: 'collect_source', sourceId: source.id, status: 'failed', startedAt, finishedAt: new Date().toISOString(), errorMessage: 'Missing feed URL' });
    return { status: 'failed', error: 'Feed URL is missing.' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(source.feedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'BanglaNewsCollector/0.1 (+authorized-use)',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*'
      }
    });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`Feed fetch failed (HTTP ${res.status})`);
    const xml = await res.text();
    const parsed = parseFeed(xml, source.feedUrl);
    const maxAgeHours = Number(env.COLLECTOR_ITEM_MAX_AGE_HOURS || 72);
    const cutoff = Date.now() - maxAgeHours * 3600 * 1000;
    let newItems = 0;
    let duplicates = 0;
    let skipped = 0;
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
      const hashDup = await db.select({ id: schema.collectedNews.id }).from(schema.collectedNews).where(eq(schema.collectedNews.normalizedTitleHash, titleHash)).limit(1);
      const status = hashDup[0] ? 'duplicate' : 'collected';
      const categoryHint = mapCategoryHint(source, item.categoryHint);
      let finalImageUrl = item.imageUrl || null;
      if (!finalImageUrl && canonicalUrl) {
        const articleImage = await extractImageFromArticlePage(canonicalUrl);
        if (articleImage) finalImageUrl = articleImage;
      }
      await db.insert(schema.collectedNews).values({
        sourceId: source.id,
        externalId: item.externalId || null,
        title: item.title || '(untitled)',
        canonicalUrl,
        normalizedTitleHash: titleHash,
        description: source.permissionStatus === 'metadata_only' ? null : (item.description || null),
        publishedAt,
        collectedAt: new Date().toISOString(),
        status,
        eventGroupId: hashDup[0] ? hashDup[0].id : null,
        categoryHint,
        imageUrl: finalImageUrl || null,
        rawMetadata: JSON.stringify({ author: item.author || null, originalCategory: item.categoryHint || null, feedUrl: source.feedUrl, imageUrl: finalImageUrl || null })
      });
      if (status === 'collected') newItems++;
      else duplicates++;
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

async function extractImageFromArticlePage(canonicalUrl) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(canonicalUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BanglaNewsCollector/0.1; +authorized-use)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html')) return null;
    const html = await res.text();
    return extractImageFromHtmlMeta(html, canonicalUrl);
  } catch {
    return null;
  }
}

function mapCategoryHint(source, rawCategory) {
  if (!rawCategory) return null;
  let mapping = {};
  try { mapping = typeof source.categoryMapping === 'string' ? JSON.parse(source.categoryMapping) : (source.categoryMapping || {}); } catch {}
  const key = String(rawCategory).trim().toLowerCase();
  if (mapping[key]) return mapping[key];
  for (const c of OFFICIAL_CATEGORIES) {
    if (c.key === key || c.slug === key || c.label === rawCategory) return c.key;
  }
  return null;
}

export async function getCollectionStats(db) {
  const total = await db.select({ count: sql`count(*)` }).from(schema.collectedNews);
  return { total: Number(total[0]?.count || 0) };
}
