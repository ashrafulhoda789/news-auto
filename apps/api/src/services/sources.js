import { schema } from '@news-ai/database';
import { eq, desc } from 'drizzle-orm';
import { slugify } from '@news-ai/shared';

export async function listSources(db) {
  return db.select().from(schema.newsSources).orderBy(desc(schema.newsSources.updatedAt));
}

export async function getSource(db, id) {
  const rows = await db.select().from(schema.newsSources).where(eq(schema.newsSources.id, Number(id))).limit(1);
  return rows[0] || null;
}

export async function createSource(db, data) {
  const key = slugify(data.key || data.name).slice(0, 60);
  // New sources default to inactive/unapproved unless explicitly activated via the toggle flow.
  const enabled = data.enabled === true;
  const permissionStatus = enabled ? 'approved' : 'pending_review';
  const values = {
    name: data.name,
    key,
    homepageUrl: data.homepageUrl || null,
    feedUrl: data.feedUrl || null,
    sourceType: data.sourceType || 'rss',
    language: data.language || 'bn',
    permissionStatus,
    enabled,
    pollingIntervalMinutes: data.pollingIntervalMinutes || 15,
    permissionNotes: data.permissionNotes || '',
    categoryMapping: JSON.stringify(data.categoryMapping || {}),
    updatedAt: new Date().toISOString(),
  };
  const res = await db.insert(schema.newsSources).values(values).returning();
  return res[0];
}

export async function updateSource(db, id, patch) {
  const values = { ...patch, updatedAt: new Date().toISOString() };
  if (values.categoryMapping && typeof values.categoryMapping !== 'string') {
    values.categoryMapping = JSON.stringify(values.categoryMapping);
  }
  const res = await db.update(schema.newsSources).set(values).where(eq(schema.newsSources.id, Number(id))).returning();
  return res[0] || null;
}

export async function deleteSource(db, id) {
  await db.delete(schema.newsSources).where(eq(schema.newsSources.id, Number(id)));
}

