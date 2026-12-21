import { Hono } from 'hono';
import { getDb, schema, ensureSeedData } from '@news-ai/database';
import { eq } from 'drizzle-orm';
import { loginSchema } from '@news-ai/validators';
import { ok, jsonError, setSessionCookie, clearSessionCookie, getCookie } from '../utils/http.js';
import { verifyPassword, createSessionToken, hashPassword } from '../utils/crypto.js';

export const authRoutes = new Hono();

async function ensureAdmin(db, env) {
  await ensureSeedData(db);
  const email = (env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = env.ADMIN_PASSWORD || '';
  const name = env.ADMIN_NAME || 'প্রশাসক';
  if (!email || !password) return;
  const existing = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!existing[0]) {
    await db.insert(schema.users).values({
      name,
      email,
      passwordHash: await hashPassword(password),
      role: 'admin'
    });
  }
}

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return jsonError(c, 400, 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
  const db = getDb(c.env);
  await ensureAdmin(db, c.env);
  const { email, password } = parsed.data;
  const rows = await db.select().from(schema.users).where(eq(schema.users.email, email.toLowerCase())).limit(1);
  const user = rows[0];
  if (!user) return jsonError(c, 401, 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return jsonError(c, 401, 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db.insert(schema.sessions).values({ userId: user.id, token, expiresAt });
  setSessionCookie(c, token, c.env);
  return ok(c, { user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

authRoutes.post('/logout', async (c) => {
  const token = getCookie(c, 'session');
  if (token) {
    const db = getDb(c.env);
    await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
  }
  clearSessionCookie(c, c.env);
  return ok(c, { message: 'লগআউট সম্পন্ন হয়েছে।' });
});

authRoutes.get('/me', async (c) => {
  const token = getCookie(c, 'session');
  if (!token) return ok(c, { user: null });
  const db = getDb(c.env);
  await ensureAdmin(db, c.env);
  const now = new Date().toISOString();
  const rows = await db.select({
    id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role,
    expiresAt: schema.sessions.expiresAt
  }).from(schema.sessions).innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id)).where(eq(schema.sessions.token, token)).limit(1);
  const s = rows[0];
  if (!s || s.expiresAt <= now) return ok(c, { user: null });
  return ok(c, { user: { id: s.id, name: s.name, email: s.email, role: s.role } });
});
