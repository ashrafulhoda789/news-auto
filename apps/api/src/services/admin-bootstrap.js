import { getDb, schema, ensureSeedData } from '@news-ai/database';
import { eq } from 'drizzle-orm';
import { jsonError } from '../utils/http.js';
import { hashPassword } from '../utils/crypto.js';

export async function ensureAdmin(db, env) {
  await ensureSeedData(db);
  const email = (env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = env.ADMIN_PASSWORD || '';
  const name = env.ADMIN_NAME || 'Admin';
  if (!email || !password) return { ensured: false, reason: 'missing_credentials' };
  const existing = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!existing[0]) {
    await db.insert(schema.users).values({
      name,
      email,
      passwordHash: await hashPassword(password),
      role: 'admin'
    });
    return { ensured: true, created: true, email };
  }
  // Allow credential rotation via env/secret updates.
  await db.update(schema.users)
    .set({
      name,
      passwordHash: await hashPassword(password),
      role: 'admin',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.users.id, existing[0].id));
  return { ensured: true, created: false, email };
}

export async function ensureAdminRoute(c) {
  const db = getDb(c.env);
  const result = await ensureAdmin(db, c.env);
  if (!result.ensured) {
    return jsonError(c, 400, 'ADMIN_EMAIL and ADMIN_PASSWORD are not configured on the API.');
  }
  return c.json({ ok: true, ...result });
}
