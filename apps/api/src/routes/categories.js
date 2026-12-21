import { Hono } from 'hono';
import { getDb } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { requireSameOrigin } from '../middleware/csrf.js';
import { ok } from '../utils/http.js';
import { eq } from 'drizzle-orm';
import { schema } from '@news-ai/database';

export const adminCategoryRoutes = new Hono();
adminCategoryRoutes.use('*', requireSameOrigin, requireAdmin);

adminCategoryRoutes.get('/categories', async (c) => {
  const db = getDb(c.env);
  const items = await db.select().from(schema.categories).orderBy(schema.categories.sortOrder);
  return ok(c, { items });
});

adminCategoryRoutes.patch('/categories/:id', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const patch = {};
  if (body.enabled !== undefined) patch.enabled = !!body.enabled;
  if (body.targetCount !== undefined) patch.targetCount = Math.min(Math.max(Number(body.targetCount) || 1, 1), 2);
  if (Object.keys(patch).length === 0) return c.json({ ok: false, message: 'হালনাগাদ করার মতো তথ্য নেই।' }, 400);
  const db = getDb(c.env);
  const item = await db.update(schema.categories).set({ ...patch, updatedAt: new Date().toISOString() }).where(eq(schema.categories.id, Number(c.req.param('id')))).returning();
  return ok(c, { item: item[0] });
});
