import { OFFICIAL_CATEGORIES, SOURCE_SEEDS } from '@news-ai/shared';
import { schema } from './client.js';
import { eq } from 'drizzle-orm';

// Only include feed URLs that are confirmed to return RSS/Atom from a normal server fetch.
const DEFAULT_FEEDS = {
  'prothom-alo': 'https://www.prothomalo.com/feed',
};

export async function ensureSeedData(db) {
  // categories
  for (let i = 0; i < OFFICIAL_CATEGORIES.length; i++) {
    const c = OFFICIAL_CATEGORIES[i];
    const existing = await db.select().from(schema.categories).where(eq(schema.categories.key, c.key)).limit(1);
    if (!existing[0]) {
      await db.insert(schema.categories).values({
        key: c.key,
        slug: c.slug,
        labelBn: c.label,
        enabled: true,
        targetCount: c.defaultTarget,
        sortOrder: i + 1,
      });
    }
  }
  // sources (insert missing only; never overwrite admin-configured values)
  for (const s of SOURCE_SEEDS) {
    const existing = await db.select().from(schema.newsSources).where(eq(schema.newsSources.key, s.key)).limit(1);
    if (!existing[0]) {
      await db.insert(schema.newsSources).values({
        name: s.name,
        key: s.key,
        homepageUrl: s.homepageUrl,
        feedUrl: DEFAULT_FEEDS[s.key] || null,
        sourceType: 'rss',
        language: s.defaultLanguage || 'bn',
        permissionStatus: 'pending_review',
        enabled: false,
        pollingIntervalMinutes: 15,
        permissionNotes: 'Add/confirm feed URL and permission before enabling. Only collect from permitted sources.',
        categoryMapping: '{}'
      });
    } else {
      // Fill missing feed URL for known safe defaults only when empty.
      const row = existing[0];
      const feedUrl = (!row.feedUrl && DEFAULT_FEEDS[s.key]) ? DEFAULT_FEEDS[s.key] : null;
      if (feedUrl) {
        await db.update(schema.newsSources).set({ feedUrl, updatedAt: new Date().toISOString() }).where(eq(schema.newsSources.id, row.id));
      }
    }
  }
}
