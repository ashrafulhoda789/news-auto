export function jsonError(c, status, message, extra = {}) {
  return c.json({ ok: false, message, ...extra }, status);
}

export function ok(c, data = {}, status = 200) {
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

export function setSessionCookie(c, token, env) {
  const secure = (env.APP_ENV || '').toLowerCase() === 'production' ? '; Secure' : '';
  const maxAge = 60 * 60 * 24 * 7;
  c.header('Set-Cookie', `session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

export function clearSessionCookie(c, env) {
  const secure = (env.APP_ENV || '').toLowerCase() === 'production' ? '; Secure' : '';
  c.header('Set-Cookie', `session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
