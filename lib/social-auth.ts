import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'jose';
import { env } from '@/lib/runtime';
import { allowAuthAttempt, authCookie, createSession, SESSION_COOKIE, SESSION_SECONDS } from './account-auth';

import { providerNames, socialProviders, type SocialProvider } from './social-providers';
const encoder = new TextEncoder();
const FLOW_SECONDS = 600;
const GRAPH_VERSION = 'v27.0';
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const appleKeys = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));
const db = () => { if (!env.DB) throw new Error('Database unavailable'); return env.DB; };
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
const hash = async (value: string) => Array.from(await digest(value), byte => byte.toString(16).padStart(2, '0')).join('');
const cookieName = (provider: SocialProvider) => `cicerone_oauth_${provider}`;

export function socialProvider(value: string): SocialProvider | null {
  return socialProviders.includes(value as SocialProvider) ? value as SocialProvider : null;
}

export function enabledSocialProviders() {
  if (env.CICERONE_RUNTIME !== 'render') return [];
  return socialProviders.filter(provider => {
    switch (provider) {
      case 'google': return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
      case 'apple': return !!(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY && env.PUBLIC_ORIGIN?.startsWith('https://'));
      case 'facebook': return !!(env.FACEBOOK_CLIENT_ID && env.FACEBOOK_CLIENT_SECRET);
      case 'instagram': return !!(env.INSTAGRAM_CLIENT_ID && env.INSTAGRAM_CLIENT_SECRET);
    }
  });
}

function origin(request: Request) { return new URL(env.PUBLIC_ORIGIN || request.url).origin; }
function callbackUrl(request: Request, provider: SocialProvider) { return `${origin(request)}/api/auth/${provider}/callback`; }
function flowCookie(request: Request, provider: SocialProvider, value: string, seconds: number) {
  const cookie = authCookie(request, cookieName(provider), value, seconds);
  // Apple returns via a cross-site POST, which excludes SameSite=Lax cookies.
  return provider === 'apple' ? cookie.replace('SameSite=Lax', 'SameSite=None') : cookie;
}
function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}
export function socialError(request: Request, code: string, provider?: SocialProvider) {
  return redirect(`${origin(request)}/accesso?social_error=${code}`, provider ? [flowCookie(request, provider, '', 0)] : []);
}

export async function beginSocialLogin(request: Request, provider: SocialProvider) {
  if (!enabledSocialProviders().includes(provider)) return socialError(request, 'unavailable');
  if (!await allowAuthAttempt('oauth:start', 1000)) return socialError(request, 'busy');
  const state = random(), binding = random(), nonce = random(), verifier = random();
  await db().prepare('DELETE FROM oauth_flows WHERE expires_at <= ?').bind(Date.now()).run();
  await db().prepare('INSERT INTO oauth_flows (state_hash, binding_hash, provider, nonce, verifier, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await hash(state), await hash(binding), provider, nonce, verifier, Date.now() + FLOW_SECONDS * 1000).run();
  const authorize = new URL(provider === 'google' ? 'https://accounts.google.com/o/oauth2/v2/auth'
    : provider === 'apple' ? 'https://appleid.apple.com/auth/authorize'
    : provider === 'facebook' ? `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth` : 'https://www.instagram.com/oauth/authorize');
  const clientId = provider === 'google' ? env.GOOGLE_CLIENT_ID : provider === 'apple' ? env.APPLE_CLIENT_ID
    : provider === 'facebook' ? env.FACEBOOK_CLIENT_ID : env.INSTAGRAM_CLIENT_ID;
  authorize.search = new URLSearchParams({ client_id: clientId!, redirect_uri: callbackUrl(request, provider), response_type: 'code', state }).toString();
  if (provider === 'google') {
    authorize.searchParams.set('scope', 'openid email profile');
    authorize.searchParams.set('nonce', nonce);
    authorize.searchParams.set('code_challenge', btoa(String.fromCharCode(...await digest(verifier))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    authorize.searchParams.set('code_challenge_method', 'S256');
  } else if (provider === 'apple') {
    authorize.searchParams.set('scope', 'name email');
    authorize.searchParams.set('nonce', nonce);
    authorize.searchParams.set('response_mode', 'form_post');
  } else if (provider === 'facebook') authorize.searchParams.set('scope', 'public_profile');
  else authorize.searchParams.set('scope', 'instagram_business_basic');
  return redirect(authorize.href, [flowCookie(request, provider, binding, FLOW_SECONDS)]);
}

type Identity = { subject: string; name: string; email: string };
async function json(response: Response): Promise<Record<string, unknown>> {
  if (!response.ok) throw new Error('Provider request failed');
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || 'error' in body) throw new Error('Invalid provider response');
  return body as Record<string, unknown>;
}
const string = (value: unknown) => typeof value === 'string' ? value : '';
const fetchOptions = () => ({ cache: 'no-store' as const, signal: AbortSignal.timeout(10_000) });

async function exchangeIdentity(request: Request, provider: SocialProvider, code: string, nonce: string, verifier: string, user: string | null): Promise<Identity> {
  const redirectUri = callbackUrl(request, provider);
  if (provider === 'google' || provider === 'apple') {
    const clientId = provider === 'google' ? env.GOOGLE_CLIENT_ID! : env.APPLE_CLIENT_ID!;
    const clientSecret = provider === 'google' ? env.GOOGLE_CLIENT_SECRET! : await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: env.APPLE_KEY_ID! }).setIssuer(env.APPLE_TEAM_ID!)
      .setSubject(clientId).setAudience('https://appleid.apple.com').setIssuedAt().setExpirationTime('5m')
      .sign(await importPKCS8(env.APPLE_PRIVATE_KEY!.replace(/\\n/g, '\n'), 'ES256'));
    const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, grant_type: 'authorization_code', redirect_uri: redirectUri });
    if (provider === 'google') body.set('code_verifier', verifier);
    const tokens = await json(await fetch(provider === 'google' ? 'https://oauth2.googleapis.com/token' : 'https://appleid.apple.com/auth/token',
      { ...fetchOptions(), method: 'POST', body }));
    const { payload } = await jwtVerify(string(tokens.id_token), provider === 'google' ? googleKeys : appleKeys, {
      issuer: provider === 'google' ? ['https://accounts.google.com', 'accounts.google.com'] : 'https://appleid.apple.com',
      audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat', 'nonce'], maxTokenAge: '10m',
    });
    if (payload.nonce !== nonce || !payload.sub || payload.sub.length > 255 || (payload.azp && payload.azp !== clientId)) throw new Error('Invalid identity');
    let name = string(payload.name);
    if (provider === 'apple' && user) {
      try {
        const details = JSON.parse(user) as { name?: { firstName?: unknown; lastName?: unknown } };
        name = [string(details.name?.firstName), string(details.name?.lastName)].filter(Boolean).join(' ');
      } catch { /* Apple sends the optional name only on first consent. */ }
    }
    return { subject: payload.sub, name, email: payload.email_verified === true || payload.email_verified === 'true' ? string(payload.email) : '' };
  }
  if (provider === 'facebook') {
    const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`);
    url.search = new URLSearchParams({ client_id: env.FACEBOOK_CLIENT_ID!, client_secret: env.FACEBOOK_CLIENT_SECRET!, code, redirect_uri: redirectUri }).toString();
    const tokens = await json(await fetch(url, fetchOptions()));
    const accessToken = string(tokens.access_token);
    if (!accessToken) throw new Error('Missing access token');
    const key = await crypto.subtle.importKey('raw', encoder.encode(env.FACEBOOK_CLIENT_SECRET!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const proof = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(accessToken))), byte => byte.toString(16).padStart(2, '0')).join('');
    const profileUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/me`);
    profileUrl.search = new URLSearchParams({ fields: 'id,name', appsecret_proof: proof }).toString();
    const profile = await json(await fetch(profileUrl, { ...fetchOptions(), headers: { Authorization: `Bearer ${accessToken}` } }));
    return { subject: string(profile.id), name: string(profile.name), email: '' };
  }
  const form = new FormData();
  for (const [key, value] of Object.entries({ client_id: env.INSTAGRAM_CLIENT_ID!, client_secret: env.INSTAGRAM_CLIENT_SECRET!,
    grant_type: 'authorization_code', redirect_uri: redirectUri, code })) form.set(key, value);
  const result = await json(await fetch('https://api.instagram.com/oauth/access_token', { ...fetchOptions(), method: 'POST', body: form }));
  const tokens = (Array.isArray(result.data) ? result.data[0] : result) as Record<string, unknown> | undefined;
  const accessToken = string(tokens?.access_token);
  if (!accessToken) throw new Error('Missing access token');
  const profileResult = await json(await fetch(`https://graph.instagram.com/${GRAPH_VERSION}/me?fields=id,user_id,username,name`,
    { ...fetchOptions(), headers: { Authorization: `Bearer ${accessToken}` } }));
  const profile = (Array.isArray(profileResult.data) ? profileResult.data[0] : profileResult) as Record<string, unknown> | undefined;
  // Use the app-scoped ID, not user_id (the professional account's ID).
  const subject = string(profile?.id);
  if (subject !== String(tokens?.user_id)) throw new Error('Mismatched Instagram identity');
  return { subject, name: string(profile?.name) || string(profile?.username), email: '' };
}

async function identityAccount(provider: SocialProvider, identity: Identity) {
  if (!identity.subject || identity.subject.length > 255) throw new Error('Missing identity');
  const find = () => db().prepare('SELECT user_id FROM auth_identities WHERE provider = ? AND subject = ?')
    .bind(provider, identity.subject).first<{ user_id: string }>();
  const existing = await find();
  if (existing) return existing.user_id;
  if (!await allowAuthAttempt('register:global', 30, 3600)) throw new Error('Registration limit');
  const id = crypto.randomUUID();
  const name = identity.name.trim().slice(0, 80) || `Esploratore ${providerNames[provider]}`;
  try {
    await db().batch([
      db().prepare('INSERT INTO accounts (id, username, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(id, `social-${random().slice(0, 24)}`, name, '!oauth', Date.now()),
      db().prepare('INSERT INTO profiles (user_id, name, interest) VALUES (?, ?, ?)').bind(id, name, 'culture'),
      db().prepare('INSERT INTO auth_identities (provider, subject, user_id, email) VALUES (?, ?, ?, ?)')
        .bind(provider, identity.subject, id, identity.email.slice(0, 254)),
    ]);
    return id;
  } catch (error) {
    // Two tabs may finish the first login together; the unique identity wins.
    const concurrent = await find();
    if (concurrent) return concurrent.user_id;
    throw error;
  }
}

export async function finishSocialLogin(request: Request, provider: SocialProvider) {
  if (!enabledSocialProviders().includes(provider)) return socialError(request, 'unavailable', provider);
  try {
    if (provider === 'apple' && request.method !== 'POST') return socialError(request, 'failed', provider);
    let params: URLSearchParams;
    if (request.method === 'POST') {
      if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return socialError(request, 'failed', provider);
      if (Number(request.headers.get('content-length')) > 16_384) return socialError(request, 'failed', provider);
      const body = await request.text();
      if (body.length > 16_384) return socialError(request, 'failed', provider);
      params = new URLSearchParams(body);
    } else params = new URL(request.url).searchParams;
    const state = params.get('state') || '';
    const binding = request.headers.get('cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith(`${cookieName(provider)}=`))?.split('=')[1] || '';
    if (!/^[a-f0-9]{64}$/.test(state) || !/^[a-f0-9]{64}$/.test(binding)) return socialError(request, 'expired', provider);
    // Validate browser binding before atomically consuming a single-use flow.
    const flow = await db().prepare('DELETE FROM oauth_flows WHERE state_hash = ? AND binding_hash = ? AND provider = ? AND expires_at > ? RETURNING nonce, verifier')
      .bind(await hash(state), await hash(binding), provider, Date.now()).first<{ nonce: string; verifier: string }>();
    if (!flow) return socialError(request, 'expired', provider);
    if (params.has('error')) return socialError(request, 'cancelled', provider);
    const code = params.get('code');
    if (!code || code.length > 4096) return socialError(request, 'failed', provider);
    const identity = await exchangeIdentity(request, provider, code, flow.nonce, flow.verifier, params.get('user'));
    const userId = await identityAccount(provider, identity);
    const token = await createSession(userId, request.headers.get('cookie'));
    return redirect(`${origin(request)}/`, [flowCookie(request, provider, '', 0), authCookie(request, SESSION_COOKIE, token, SESSION_SECONDS)]);
  } catch {
    console.warn('Social login unavailable', provider);
    return socialError(request, 'failed', provider);
  }
}
