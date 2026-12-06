import { env } from '@/lib/runtime';

export const SESSION_COOKIE = 'cicerone_session';
export const SESSION_SECONDS = 60 * 60 * 24 * 30;
const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const database = () => { if (!env.DB) throw new Error('Database unavailable'); return env.DB; };

async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}

export function sessionToken(cookie: string | null) {
  const token = cookie?.split(';').map(item => item.trim()).find(item => item.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export async function sessionUser(cookie: string | null) {
  const token = sessionToken(cookie);
  if (!token) return null;
  const account = await database().prepare(`SELECT accounts.id, accounts.username, accounts.name,
      auth_identities.provider, auth_identities.email
    FROM auth_sessions JOIN accounts ON accounts.id = auth_sessions.user_id
    LEFT JOIN auth_identities ON auth_identities.user_id = accounts.id
    WHERE token_hash = ? AND expires_at > ?`).bind(await digest(token), Date.now())
    .first<{ id: string; username: string; name: string; provider: string | null; email: string | null }>();
  return account ? { userId: account.id, username: account.provider ? undefined : account.username,
    email: account.email || '', displayName: account.name, fullName: account.name } : null;
}

export async function revokeSession(cookie: string | null) {
  const token = sessionToken(cookie);
  if (token) await database().prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(await digest(token)).run();
}

export async function createSession(userId: string, previousCookie: string | null) {
  await revokeSession(previousCookie);
  const token = random();
  await database().prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').bind(Date.now()).run();
  await database().prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await digest(token), userId, Date.now() + SESSION_SECONDS * 1000).run();
  return token;
}

export function authCookie(request: Request, name: string, token: string, maxAge: number) {
  const secure = new URL(env.PUBLIC_ORIGIN || request.url).protocol === 'https:';
  return `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

const ITERATIONS = 600_000;
const unhex = (value: string) => Uint8Array.from(value.match(/../g) || [], part => parseInt(part, 16));
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: ITERATIONS }, key, 256)));
}
export async function hashPassword(password: string) {
  const salt = random();
  return `pbkdf2-sha256:${ITERATIONS}:${salt}:${await derive(password, salt)}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [algorithm, iterations, salt, expected] = stored.split(':');
  if (algorithm !== 'pbkdf2-sha256' || iterations !== String(ITERATIONS) || !/^[a-f0-9]{64}$/.test(salt || '') || !/^[a-f0-9]{64}$/.test(expected || '')) return false;
  const actual = await derive(password, salt);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  return difference === 0;
}
export async function allowAuthAttempt(key: string, maximum: number, seconds = 900) {
  const now = Date.now();
  await database().prepare('DELETE FROM auth_attempts WHERE expires_at <= ?').bind(now).run();
  const attempt = await database().prepare(`INSERT INTO auth_attempts (key, count, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`)
    .bind(await digest(key), now + seconds * 1000).first<{ count: number }>();
  return !!attempt && attempt.count <= maximum;
}
