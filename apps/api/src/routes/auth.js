import { Hono } from 'hono';
import { getDb, schema } from '@news-ai/database';
import { eq } from 'drizzle-orm';
import { loginSchema } from '@news-ai/validators';
import { ok, jsonError, setSessionCookie, clearSessionCookie, getCookie } from '../utils/http.js';
import { verifyPassword, createSessionToken } from '../utils/crypto.js';
import { ensureAdmin } from '../services/admin-bootstrap.js';

export const authRoutes = new Hono();

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return jsonError(c, 400, 'Invalid email or password.');
  const db = getDb(c.env);
  const admin = await ensureAdmin(db, c.env);
  if (!admin.ensured) return jsonError(c, 503, 'Admin credentials are not configured on the server.');
  const { email, password } = parsed.data;
  const rows = await db.select().from(schema.users).where(eq(schema.users.email, email.toLowerCase())).limit(1);
  const user = rows[0];
  if (!user) return jsonError(c, 401, 'Invalid email or password.');
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return jsonError(c, 401, 'Invalid email or password.');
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
  return ok(c, { message: 'Logged out.' });
});

authRoutes.get('/me', async (c) => {
  const token = getCookie(c, 'session');
  if (!token) return ok(c, { user: null });
  const db = getDb(c.env);
  const now = new Date().toISOString();
  const rows = await db.select({
    id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role,
    expiresAt: schema.sessions.expiresAt
  }).from(schema.sessions).innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id)).where(eq(schema.sessions.token, token)).limit(1);
  const s = rows[0];
  if (!s || s.expiresAt <= now) return ok(c, { user: null });
  return ok(c, { user: { id: s.id, name: s.name, email: s.email, role: s.role } });
});

authRoutes.post('/bootstrap-admin', async (c) => {
  // Protected by a shared secret to avoid accidental public resets.
  const secret = c.env.BOOTSTRAP_SECRET;
  const provided = c.req.header('x-bootstrap-secret');
  if (!secret || provided !== secret) return jsonError(c, 403, 'Forbidden.');
  const db = getDb(c.env);
  const result = await ensureAdmin(db, c.env);
  return ok(c, result);
});
