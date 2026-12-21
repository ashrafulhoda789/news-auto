import { jsonError } from '../utils/http.js';

const MUTATING = new Set(['POST', 'PATCH', 'DELETE', 'PUT']);

export async function requireSameOrigin(c, next) {
  const method = c.req.method.toUpperCase();
  if (!MUTATING.has(method)) return next();
  const origin = c.req.header('Origin');
  const host = c.req.header('Host');
  const allowed = c.env.WEB_ORIGIN;
  // allow same-origin / configured web origin; allow absent Origin for server-side cron/internal calls
  if (!origin) return next();
  if (allowed && origin === allowed) return next();
  try {
    const u = new URL(origin);
    if (host && u.host === host) return next();
  } catch {}
  return jsonError(c, 403, 'অনুরোধের উৎস যাচাই করা যায়নি।');
}
