import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose';
import { env } from './cloudflare';
import { SqliteDatabase } from '../../server/sqlite';
import { beginSocialLogin, enabledSocialProviders, finishSocialLogin } from '../../lib/social-auth';
import { sessionUser } from '../../lib/account-auth';
import type { SocialProvider } from '../../lib/social-providers';

let database: SqliteDatabase;
let signing: Awaited<ReturnType<typeof generateKeyPair>>;
let applePrivateKey: string;
let keys: Record<string, unknown>;
let providerReply: Record<string, unknown>;
let requests: { url: string; options?: RequestInit }[];
const origin = 'https://cicerone.test';
beforeAll(async () => {
  signing = await generateKeyPair('RS256', { extractable: true });
  keys = { keys: [{ ...await exportJWK(signing.publicKey), alg: 'RS256', kid: 'test-key', use: 'sig' }] };
  applePrivateKey = await exportPKCS8((await generateKeyPair('ES256', { extractable: true })).privateKey);
});
beforeEach(() => {
  database = new SqliteDatabase(':memory:');
  for (const key of Object.keys(env)) delete env[key];
  Object.assign(env, { DB: database, CICERONE_RUNTIME: 'render', PUBLIC_ORIGIN: origin,
    GOOGLE_CLIENT_ID: 'test-google', GOOGLE_CLIENT_SECRET: 'test-google-secret',
    APPLE_CLIENT_ID: 'test-apple', APPLE_TEAM_ID: 'test-team', APPLE_KEY_ID: 'test-apple-key', APPLE_PRIVATE_KEY: applePrivateKey,
    FACEBOOK_CLIENT_ID: 'test-facebook', FACEBOOK_CLIENT_SECRET: 'test-facebook-secret',
    INSTAGRAM_CLIENT_ID: 'test-instagram', INSTAGRAM_CLIENT_SECRET: 'test-instagram-secret' });
  requests = [];
  providerReply = {};
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, options) => {
    const url = String(input); requests.push({ url, options });
    if (url.endsWith('/certs') || url.endsWith('/auth/keys')) return Response.json(keys);
    if (url.includes('/me?')) return Response.json(providerReply);
    if (url.includes('facebook.com') || url.includes('api.instagram.com')) return Response.json({ access_token: 'test-provider-token', user_id: 'instagram-sub' });
    return Response.json(providerReply);
  });
});
afterEach(() => { database.connection.close(); });

async function begin(provider: SocialProvider) {
  const response = await beginSocialLogin(new Request(`${origin}/api/auth/${provider}`), provider);
  expect(response.status).toBe(303);
  const authorize = new URL(response.headers.get('location')!);
  const state = authorize.searchParams.get('state')!;
  const cookie = response.headers.get('set-cookie')!.split(';')[0];
  const flow = await database.prepare('SELECT nonce, verifier FROM oauth_flows ORDER BY rowid DESC LIMIT 1').first<{ nonce: string; verifier: string }>();
  return { authorize, state, cookie, ...flow! };
}
function callback(provider: SocialProvider, flow: { state: string; cookie: string }, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ state: flow.state, code: 'test-authorization-code', ...extra });
  return new Request(`${origin}/api/auth/${provider}/callback${provider === 'apple' ? '' : `?${params}`}`, {
    method: provider === 'apple' ? 'POST' : 'GET', headers: { cookie: flow.cookie, ...(provider === 'apple' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    ...(provider === 'apple' ? { body: params } : {}),
  });
}
async function idToken(provider: 'google' | 'apple', nonce: string, claims: Record<string, unknown> = {}) {
  return new SignJWT({ nonce, name: 'Ada Esploratrice', email: 'ada@example.test', email_verified: true, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' }).setSubject('provider-sub')
    .setAudience(`test-${provider}`).setIssuer(provider === 'google' ? 'https://accounts.google.com' : 'https://appleid.apple.com')
    .setIssuedAt().setExpirationTime('5m').sign(signing.privateKey);
}
function sessionCookie(response: Response) {
  return response.headers.getSetCookie().find(cookie => cookie.startsWith('cicerone_session='))?.split(';')[0] || '';
}

describe('accessi social', () => {
  it('abilita solo provider completi sul runtime Render, senza esporre segreti', () => {
    expect(enabledSocialProviders()).toEqual(['google', 'apple', 'facebook', 'instagram']);
    delete env.GOOGLE_CLIENT_SECRET; delete env.APPLE_PRIVATE_KEY;
    expect(enabledSocialProviders()).toEqual(['facebook', 'instagram']);
    env.CICERONE_RUNTIME = undefined;
    expect(enabledSocialProviders()).toEqual([]);
  });
  it('non invia utenti verso provider privi di credenziali', async () => {
    delete env.GOOGLE_CLIENT_SECRET;
    const response = await beginSocialLogin(new Request(`${origin}/api/auth/google`), 'google');
    expect(response.headers.get('location')).toBe(`${origin}/accesso?social_error=unavailable`);
    expect(await database.prepare('SELECT count(*) AS count FROM oauth_flows').first()).toEqual({ count: 0 });
  });
  it('avvia Google con PKCE, nonce e callback pubblico senza rivelare il client secret', async () => {
    const flow = await begin('google');
    expect(flow.authorize.origin).toBe('https://accounts.google.com');
    expect(flow.authorize.searchParams.get('code_challenge_method')).toBe('S256');
    expect(flow.authorize.searchParams.get('code_challenge')).toHaveLength(43);
    expect(flow.authorize.searchParams.get('nonce')).toBe(flow.nonce);
    expect(flow.authorize.searchParams.get('redirect_uri')).toBe(`${origin}/api/auth/google/callback`);
    expect(flow.authorize.href).not.toContain('secret');
    const stored = await database.prepare('SELECT state_hash, binding_hash FROM oauth_flows').first();
    expect(stored).not.toMatchObject({ state_hash: flow.state });
    expect(JSON.stringify(stored)).not.toContain(flow.cookie.split('=')[1]);
  });
  it('rifiuta state estraneo, cookie mancante, scadenze e riutilizzo del callback', async () => {
    const flow = await begin('facebook');
    for (const invalid of [{ ...flow, cookie: '' }, { ...flow, cookie: `cicerone_oauth_facebook=${'0'.repeat(64)}` }, { ...flow, state: '0'.repeat(64) }]) {
      expect((await finishSocialLogin(callback('facebook', invalid), 'facebook')).headers.get('location')).toContain('social_error=expired');
    }
    expect(requests).toHaveLength(0);
    await database.prepare('UPDATE oauth_flows SET expires_at = 0').run();
    expect((await finishSocialLogin(callback('facebook', flow), 'facebook')).headers.get('location')).toContain('social_error=expired');
    const fresh = await begin('facebook');
    providerReply = { id: 'facebook-sub', name: 'Ada' };
    expect(sessionCookie(await finishSocialLogin(callback('facebook', fresh), 'facebook'))).toContain('cicerone_session=');
    expect((await finishSocialLogin(callback('facebook', fresh), 'facebook')).headers.get('location')).toContain('social_error=expired');
  });
  it('valida la firma Google e riusa l’account preservando profilo e itinerari', async () => {
    const flow = await begin('google');
    providerReply = { id_token: await idToken('google', flow.nonce) };
    const first = await finishSocialLogin(callback('google', flow), 'google');
    expect(first.headers.get('location')).toBe(`${origin}/`);
    const user = await sessionUser(sessionCookie(first));
    expect(user).toMatchObject({ displayName: 'Ada Esploratrice', email: 'ada@example.test', username: undefined });
    await database.prepare('UPDATE profiles SET name = ? WHERE user_id = ?').bind('Nome scelto', user!.userId).run();
    await database.prepare('INSERT INTO journeys VALUES (?, ?, ?, ?)').bind('saved', user!.userId, '{}', Date.now()).run();
    const again = await begin('google');
    providerReply = { id_token: await idToken('google', again.nonce, { name: 'Altro nome' }) };
    const second = await finishSocialLogin(callback('google', again), 'google');
    expect((await sessionUser(sessionCookie(second)))?.userId).toBe(user!.userId);
    expect(await database.prepare('SELECT name FROM profiles').first()).toEqual({ name: 'Nome scelto' });
    expect(await database.prepare('SELECT count(*) AS count FROM journeys').first()).toEqual({ count: 1 });
    const exchange = requests.find(request => request.url.includes('oauth2.googleapis.com/token'))!;
    expect((exchange.options!.body as URLSearchParams).get('code_verifier')).toBe(flow.verifier);
  });
  it.each(['nonce', 'signature', 'audience', 'issuer', 'expired'] as const)('rifiuta il token Google non valido: %s', async invalid => {
    const flow = await begin('google');
    let token: string;
    if (invalid === 'audience' || invalid === 'issuer' || invalid === 'expired') {
      token = await new SignJWT({ nonce: flow.nonce }).setProtectedHeader({ alg: 'RS256', kid: 'test-key' }).setSubject('provider-sub')
        .setIssuer(invalid === 'issuer' ? 'https://evil.test' : 'https://accounts.google.com').setAudience(invalid === 'audience' ? 'other-app' : 'test-google')
        .setIssuedAt().setExpirationTime(invalid === 'expired' ? Math.floor(Date.now() / 1000) - 60 : '5m').sign(signing.privateKey);
    } else token = await idToken('google', invalid === 'nonce' ? 'wrong-nonce' : flow.nonce);
    if (invalid === 'signature') token = token.slice(0, -8) + 'AAAAAAAA';
    providerReply = { id_token: token };
    const response = await finishSocialLogin(callback('google', flow), 'google');
    expect(response.headers.get('location')).toContain('social_error=failed');
    expect(sessionCookie(response)).toBe('');
    expect(await database.prepare('SELECT count(*) AS count FROM accounts').first()).toEqual({ count: 0 });
  });
  it('gestisce il POST di Apple con cookie cross-site sicuro e conserva il nome iniziale', async () => {
    const started = await beginSocialLogin(new Request(`${origin}/api/auth/apple`), 'apple');
    expect(started.headers.get('set-cookie')).toContain('HttpOnly; SameSite=None; Max-Age=600; Secure');
    const flow = await begin('apple');
    expect(flow.authorize.searchParams.get('response_mode')).toBe('form_post');
    providerReply = { id_token: await idToken('apple', flow.nonce) };
    const response = await finishSocialLogin(callback('apple', flow, { user: JSON.stringify({ name: { firstName: 'Ada', lastName: 'Apple' } }) }), 'apple');
    expect(await sessionUser(sessionCookie(response))).toMatchObject({ displayName: 'Ada Apple' });
    expect((await finishSocialLogin(new Request(`${origin}/api/auth/apple/callback`), 'apple')).headers.get('location')).toContain('social_error=failed');
  });
  it('Facebook richiede soltanto il profilo e non conserva il token del provider', async () => {
    const flow = await begin('facebook');
    expect(flow.authorize.searchParams.get('scope')).toBe('public_profile');
    providerReply = { id: 'facebook-sub', name: 'Ada Meta' };
    const response = await finishSocialLogin(callback('facebook', flow), 'facebook');
    expect(await sessionUser(sessionCookie(response))).toMatchObject({ displayName: 'Ada Meta' });
    const profileRequest = requests.find(request => request.url.includes('/me?'))!;
    expect(profileRequest.url).toContain('appsecret_proof=');
    expect(profileRequest.url).not.toContain('test-provider-token');
    expect(JSON.stringify(await database.prepare('SELECT * FROM auth_identities').all())).not.toContain('test-provider-token');
  });
  it('Instagram usa il login professionale e verifica l’ID restituito dal profilo', async () => {
    const flow = await begin('instagram');
    expect(flow.authorize.searchParams.get('scope')).toBe('instagram_business_basic');
    providerReply = { data: [{ id: 'instagram-sub', user_id: 'professional-account', username: 'ada.creator' }] };
    expect(await sessionUser(sessionCookie(await finishSocialLogin(callback('instagram', flow), 'instagram')))).toMatchObject({ displayName: 'ada.creator' });
    const next = await begin('instagram'); providerReply = { id: 'wrong-id', user_id: 'professional-account', username: 'intruso' };
    expect((await finishSocialLogin(callback('instagram', next), 'instagram')).headers.get('location')).toContain('social_error=failed');
  });
  it('non collega account di provider diversi tramite l’email', async () => {
    for (const provider of ['google', 'apple'] as const) {
      const flow = await begin(provider);
      providerReply = { id_token: await idToken(provider, flow.nonce) };
      expect(sessionCookie(await finishSocialLogin(callback(provider, flow), provider))).toContain('cicerone_session=');
    }
    expect(await database.prepare('SELECT count(*) AS count FROM accounts').first()).toEqual({ count: 2 });
  });
  it('gestisce annullamento e indisponibilità senza autenticare o mostrare errori del provider', async () => {
    const flow = await begin('google');
    const response = await finishSocialLogin(callback('google', flow, { error: 'access_denied', error_description: 'private-provider-details' }), 'google');
    expect(response.headers.get('location')).toBe(`${origin}/accesso?social_error=cancelled`);
    expect(requests).toHaveLength(0);
    const fresh = await begin('facebook'); providerReply = { error: 'private-error' };
    expect((await finishSocialLogin(callback('facebook', fresh), 'facebook')).headers.get('location')).toBe(`${origin}/accesso?social_error=failed`);
  });
});
