export function jsonError(c, status, message, extra = {}) {
  c.header('Content-Type', 'application/json; charset=utf-8');
  return c.json({ ok: false, message, ...extra }, status);
}

export function ok(c, data = {}, status = 200) {
  c.header('Content-Type', 'application/json; charset=utf-8');
  return c.json({ ok: true, ...data }, status);
}

export function getCookie(c, name) {
  const cookie = c.req.header('Cookie') || '';
  const parts = cookie.split(/;\s*/);
  for (const part of parts) {
    const [k, ...rest] = part.split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function cookieFlags(c, env) {
  const url = new URL(c.req.url);
  const isHttps = url.protocol === 'https:';
  // SameSite=None required when web and api are on different origins; Secure required for SameSite=None.
  // Default to cross-site compatible in production/https deployments.
  const crossSite = (env.COOKIE_SAMESITE || '').toLowerCase() === 'none' || isHttps;
  const sameSite = crossSite ? 'None' : 'Lax';
  const secure = crossSite && isHttps ? '; Secure' : '';
  return `; Path=/; HttpOnly; SameSite=${sameSite}${secure}`;
}

export function setSessionCookie(c, token, env) {
  const maxAge = 60 * 60 * 24 * 7;
  c.header('Set-Cookie', `session=${encodeURIComponent(token)}${cookieFlags(c, env)}; Max-Age=${maxAge}`, { append: true });
}

export function clearSessionCookie(c, env) {
  c.header('Set-Cookie', `session=${cookieFlags(c, env)}; Max-Age=0`, { append: true });
}
