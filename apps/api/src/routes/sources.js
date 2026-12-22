import { Hono } from 'hono';
import { getDb, ensureSeedData } from '@news-ai/database';
import { requireAdmin } from '../middleware/auth.js';
import { requireSameOrigin } from '../middleware/csrf.js';
import { ok, jsonError } from '../utils/http.js';
import { sourceCreateSchema, sourceUpdateSchema } from '@news-ai/validators';
import { listSources, getSource, createSource, updateSource, deleteSource } from '../services/sources.js';
import { runCollectorForSource } from '../jobs/collector.js';

export const sourceRoutes = new Hono();
sourceRoutes.use('*', requireSameOrigin, requireAdmin);

sourceRoutes.get('/', async (c) => {
  const db = getDb(c.env);
  await ensureSeedData(db);
  const items = await listSources(db);
  return ok(c, { items: items.map(mapSource) });
});

sourceRoutes.post('/', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = sourceCreateSchema.safeParse(body);
  if (!parsed.success) return jsonError(c, 400, 'Invalid source data.', { issues: parsed.error.flatten() });
  const db = getDb(c.env);
  try {
    const item = await createSource(db, parsed.data);
    return ok(c, { item: mapSource(item) }, 201);
  } catch (e) {
    const msg = String(e?.message || e);
    if (msg.includes('UNIQUE') || msg.toLowerCase().includes('unique')) {
      return jsonError(c, 409, 'A source with this key/name already exists.');
    }
    throw e;
  }
});

sourceRoutes.get('/:id', async (c) => {
  const db = getDb(c.env);
  const item = await getSource(db, c.req.param('id'));
  if (!item) return jsonError(c, 404, 'Source not found.');
  return ok(c, { item: mapSource(item) });
});

sourceRoutes.patch('/:id', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = sourceUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonError(c, 400, 'Invalid source data.', { issues: parsed.error.flatten() });
  const db = getDb(c.env);
  try {
    const item = await updateSource(db, c.req.param('id'), parsed.data);
    if (!item) return jsonError(c, 404, 'Source not found.');
    return ok(c, { item: mapSource(item) });
  } catch (e) {
    const msg = String(e?.message || e);
    if (msg.includes('UNIQUE') || msg.toLowerCase().includes('unique')) {
      return jsonError(c, 409, 'A source with this key/name already exists.');
    }
    throw e;
  }
});

sourceRoutes.delete('/:id', async (c) => {
  const db = getDb(c.env);
  await deleteSource(db, c.req.param('id'));
  return ok(c, { deleted: true });
});

sourceRoutes.post('/:id/collect', async (c) => {
  const db = getDb(c.env);
  const result = await runCollectorForSource(db, c.env, Number(c.req.param('id')), { trigger: 'manual' });
  return ok(c, { result });
});

function mapSource(row) {
  if (!row) return row;
  return {
    ...row,
    categoryMapping: safeJson(row.categoryMapping, {}),
  };
}
function safeJson(v, fallback) { try { return typeof v === 'string' ? JSON.parse(v) : (v ?? fallback); } catch { return fallback; } }
