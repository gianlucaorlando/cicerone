import { z } from 'zod';
import { env } from '@/lib/runtime';
import { allowAuthAttempt, createSession, hashPassword, revokeSession, SESSION_COOKIE, SESSION_SECONDS, verifyPassword } from '@/lib/account-auth';
import { db, error, readBody, sameOrigin } from '../shared';

const credentials = z.object({ action: z.enum(['login', 'register']),
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_.-]+$/).transform(value => value.toLowerCase()),
  password: z.string().min(1).max(128), name: z.string().trim().min(1).max(80).optional() });

function response(request: Request, token: string, maxAge: number) {
  const secure = new URL(env.PUBLIC_ORIGIN || request.url).protocol === 'https:';
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store',
    'Set-Cookie': `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}` } });
}

export async function POST(request: Request) {
  if (env.CICERONE_RUNTIME !== 'render') return error('Accesso non disponibile qui.', 404);
  if (!sameOrigin(request)) return error('Richiesta non autorizzata.', 403);
  let input: z.infer<typeof credentials>;
  try { input = credentials.parse(await readBody(request)); }
  catch { return error('Controlla username e password.'); }
  if (input.action === 'register' && input.password.length < 12) return error('Scegli una password di almeno 12 caratteri.');
  try {
    if (!await allowAuthAttempt(`account:${input.username}`, 10) || !await allowAuthAttempt('auth:global', 200))
      return error('Troppi tentativi. Riprova tra 15 minuti.', 429);
    let account = await db().prepare('SELECT id, password_hash FROM accounts WHERE username = ?')
      .bind(input.username).first<{ id: string; password_hash: string }>();
    if (input.action === 'register') {
      if (account) return error('Username già utilizzato. Scegline un altro oppure accedi.', 409);
      if (!await allowAuthAttempt('register:global', 30, 3600)) return error('Registrazioni temporaneamente sospese. Riprova più tardi.', 429);
      const id = crypto.randomUUID();
      const name = input.name || input.username;
      const passwordHash = await hashPassword(input.password);
      await db().batch([
        db().prepare('INSERT INTO accounts (id, username, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
          .bind(id, input.username, name, passwordHash, Date.now()),
        db().prepare('INSERT INTO profiles (user_id, name, interest) VALUES (?, ?, ?)').bind(id, name, 'culture'),
      ]);
      account = { id, password_hash: passwordHash };
    } else {
      const stored = account?.password_hash || `pbkdf2-sha256:600000:${'0'.repeat(64)}:${'0'.repeat(64)}`;
      const valid = await verifyPassword(input.password, stored);
      if (!account || !valid) return error('Username o password non corretti.', 401);
    }
    return response(request, await createSession(account!.id, request.headers.get('cookie')), SESSION_SECONDS);
  } catch {
    console.warn('Account operation unavailable');
    return error('Accesso non riuscito. Riprova tra poco.', 503);
  }
}

export async function DELETE(request: Request) {
  if (env.CICERONE_RUNTIME !== 'render') return error('Accesso non disponibile qui.', 404);
  if (!sameOrigin(request)) return error('Richiesta non autorizzata.', 403);
  try {
    await revokeSession(request.headers.get('cookie'));
    return response(request, '', 0);
  } catch { return error('Uscita non riuscita. Riprova.', 503); }
}
