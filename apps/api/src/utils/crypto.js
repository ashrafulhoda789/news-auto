const encoder = new TextEncoder();

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function pbkdf2(password, saltHex, iterations = 100000) {
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations, hash: 'SHA-256' }, keyMaterial, 256);
  return toHex(bits);
}

export async function hashPassword(password, salt = toHex(crypto.getRandomValues(new Uint8Array(16)))) {
  const iterations = 100000;
  const hash = await pbkdf2(password, salt, iterations);
  return `pbkdf2$${iterations}$${salt}$${hash}`;
}

export async function verifyPassword(password, stored) {
  const [algo, iterStr, salt, hash] = String(stored || '').split('$');
  if (algo === 'sha256' && salt && hash) {
    // legacy fallback
    const data = encoder.encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return timingSafeEqual(toHex(digest), hash);
  }
  if (algo !== 'pbkdf2' || !salt || !hash) return false;
  const iterations = Number(iterStr) || 100000;
  const candidate = await pbkdf2(password, salt, iterations);
  return timingSafeEqual(candidate, hash);
}

export function createSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}
