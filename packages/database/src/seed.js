import { OFFICIAL_CATEGORIES, SOURCE_SEEDS } from '@news-ai/shared';
import { schema } from './client.js';
import { eq } from 'drizzle-orm';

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
  // sources
  for (const s of SOURCE_SEEDS) {
    const existing = await db.select().from(schema.newsSources).where(eq(schema.newsSources.key, s.key)).limit(1);
    if (!existing[0]) {
      await db.insert(schema.newsSources).values({
        name: s.name,
        key: s.key,
        homepageUrl: s.homepageUrl,
        feedUrl: null,
        sourceType: 'rss',
        language: s.defaultLanguage || 'bn',
        permissionStatus: 'pending_review',
        enabled: false,
        pollingIntervalMinutes: 15,
        permissionNotes: 'ফিড URL এবং ব্যবহারের অনুমতি যাচাই প্রয়োজন। অনুমতি নিশ্চিত না হওয়া পর্যন্ত নিষ্ক্রিয়।',
        categoryMapping: '{}'
      });
    }
  }
}
