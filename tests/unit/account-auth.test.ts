import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env } from './cloudflare';
import { SqliteDatabase } from '../../server/sqlite';
import { allowAuthAttempt, createSession, hashPassword, revokeSession, sessionUser, verifyPassword } from '../../lib/account-auth';

const state = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => state.headers }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
import { getChatGPTUser } from '../../app/chatgpt-auth';
import { sameOrigin } from '../../app/api/shared';
import { POST } from '../../app/api/auth/route';

let database: SqliteDatabase;
beforeEach(() => {
  database = new SqliteDatabase(':memory:');
  for (const key of Object.keys(env)) delete env[key];
  Object.assign(env, { DB: database, CICERONE_RUNTIME: 'render' });
  state.headers = new Headers();
});
afterEach(() => { database.connection.close(); });

describe('database e accesso sul server Render', () => {
  it('annulla l’intero batch se un salvataggio fallisce', async () => {
    await database.prepare('INSERT INTO profiles (user_id, name) VALUES (?, ?)').bind('user', 'Prima').run();
    await expect(database.batch([database.prepare('DELETE FROM profiles WHERE user_id = ?').bind('user'),
      database.prepare('INSERT INTO missing_table VALUES (?)').bind('errore')])).rejects.toThrow();
    expect(await database.prepare('SELECT name FROM profiles WHERE user_id = ?').bind('user').first()).toMatchObject({ name: 'Prima' });
  });
  it('conserva i dati e applica le migrazioni una volta sola tra riavvii', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'cicerone-db-'));
    try {
      const first = new SqliteDatabase(join(directory, 'db.sqlite'));
      await first.prepare('INSERT INTO profiles (user_id, name) VALUES (?, ?)').bind('user', 'Persistente').run();
      first.connection.close();
      const second = new SqliteDatabase(join(directory, 'db.sqlite'));
      expect(await second.prepare('SELECT name FROM profiles').first()).toMatchObject({ name: 'Persistente' });
      second.connection.close();
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it('ignora gli header Sites sul server pubblico Node', async () => {
    state.headers = new Headers({ 'oai-authenticated-user-id': 'forged', 'oai-authenticated-user-email': 'victim@example.test' });
    expect(await getChatGPTUser()).toBeNull();
  });
  it('usa un sale diverso per ogni password e rifiuta password errate o hash corrotti', async () => {
    const first = await hashPassword('a-long-test-password');
    const second = await hashPassword('a-long-test-password');
    expect(first).not.toBe(second);
    expect(first).not.toContain('a-long-test-password');
    expect(await verifyPassword('a-long-test-password', first)).toBe(true);
    expect(await verifyPassword('wrong-password', first)).toBe(false);
    expect(await verifyPassword('a-long-test-password', 'invalid')).toBe(false);
  });
  it('conserva solo il digest del token e invalida sessioni revocate o scadute', async () => {
    await database.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?, ?)').bind('u1', 'alice', 'Alice', 'unused-test-hash', Date.now()).run();
    const token = await createSession('u1', null);
    const cookie = `cicerone_session=${token}`;
    expect(await sessionUser(cookie)).toMatchObject({ userId: 'u1', username: 'alice' });
    expect(await database.prepare('SELECT token_hash FROM auth_sessions').first()).not.toMatchObject({ token_hash: token });
    await database.prepare('UPDATE auth_sessions SET expires_at = 0').run();
    expect(await sessionUser(cookie)).toBeNull();
    const rotated = await createSession('u1', cookie);
    await revokeSession(`cicerone_session=${rotated}`);
    expect(await sessionUser(`cicerone_session=${rotated}`)).toBeNull();
  });
  it('limita i tentativi anche dopo riapertura e riparte alla scadenza', async () => {
    expect(await allowAuthAttempt('account:alice', 2)).toBe(true);
    expect(await allowAuthAttempt('account:alice', 2)).toBe(true);
    expect(await allowAuthAttempt('account:alice', 2)).toBe(false);
    await database.prepare('UPDATE auth_attempts SET expires_at = 0').run();
    expect(await allowAuthAttempt('account:alice', 2)).toBe(true);
  });
  it('normalizza username, impedisce duplicati e usa cookie HTTPS sicuri', async () => {
    env.PUBLIC_ORIGIN = 'https://cicerone.test';
    const request = (action: string, username = 'Alice') => new Request('https://cicerone.test/api/auth', { method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://cicerone.test' },
      body: JSON.stringify({ action, username, password: 'test-password-123' }) });
    const created = await POST(request('register'));
    expect(created.status).toBe(200);
    expect(created.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
    expect((await POST(request('register', 'alice'))).status).toBe(409);
    expect((await POST(request('login', 'ALICE'))).status).toBe(200);
  });
  it('verifica l’origine pubblica dietro il proxy', () => {
    env.PUBLIC_ORIGIN = 'https://cicerone.test';
    expect(sameOrigin(new Request('http://localhost/api/profile', { headers: { origin: 'https://cicerone.test' } }))).toBe(true);
    expect(sameOrigin(new Request('http://localhost/api/profile', { headers: { origin: 'https://evil.test' } }))).toBe(false);
    expect(sameOrigin(new Request('http://localhost/api/profile', { headers: { 'sec-fetch-site': 'cross-site' } }))).toBe(false);
  });
});
