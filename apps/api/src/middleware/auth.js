import { getCookie, jsonError } from '../utils/http.js';
import { getDb, schema } from '@news-ai/database';
import { eq, and, gt } from 'drizzle-orm';

export async function requireAdmin(c, next) {
  const token = getCookie(c, 'session');
  if (!token) return jsonError(c, 401, 'প্রশাসক হিসেবে লগইন করা প্রয়োজন।');
  const db = getDb(c.env);
  const now = new Date().toISOString();
  const rows = await db.select({
    sessionId: schema.sessions.id,
    userId: schema.users.id,
    name: schema.users.name,
    email: schema.users.email,
    role: schema.users.role,
    expiresAt: schema.sessions.expiresAt,
  }).from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.token, token), gt(schema.sessions.expiresAt, now)))
    .limit(1);
  const session = rows[0];
  if (!session || session.role !== 'admin') return jsonError(c, 401, 'সেশন বৈধ নয়। আবার লগইন করুন।');
  c.set('admin', { id: session.userId, name: session.name, email: session.email, role: session.role });
  await next();
}
