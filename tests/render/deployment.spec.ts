import { test, expect, type APIRequest } from '@playwright/test';
import { itineraries } from '../../app/data';

const password = 'test-only-passphrase-2026';
async function account(api: APIRequest) {
  const username = `test-${crypto.randomUUID().slice(0, 8)}`;
  const context = await api.newContext({ baseURL: 'http://127.0.0.1:5181' });
  const response = await context.post('/api/auth', { data: { action: 'register', username, password } });
  expect(response.status()).toBe(200);
  return { context, username };
}

test('health check e API pubbliche non accettano header di identità contraffatti', async ({ request }) => {
  expect((await request.get('/api/health')).status()).toBe(200);
  const forged = { 'oai-authenticated-user-id': 'victim', 'oai-authenticated-user-email': 'victim@example.test' };
  expect(await (await request.get('/api/session', { headers: forged })).json()).toMatchObject({ user: null, auth: 'password', ai: false });
  expect((await request.get('/api/itineraries', { headers: forged })).status()).toBe(401);
  expect((await request.get('/api/city?q=Roma')).status()).toBe(200);
});

test('registrazione e sessioni reali isolano i dati, impediscono scritture esterne e revocano il logout', async ({ playwright }) => {
  const first = await account(playwright.request);
  const second = await account(playwright.request);
  try {
    const route = { ...itineraries[0], city: 'Roma' };
    expect((await first.context.post('/api/itineraries', { data: route })).status()).toBe(200);
    expect((await (await first.context.get('/api/itineraries')).json()).itineraries).toHaveLength(1);
    expect((await (await second.context.get('/api/itineraries')).json()).itineraries).toHaveLength(0);
    expect((await first.context.post('/api/profile', { data: { name: 'Nome salvato', interest: 'walk' } })).status()).toBe(200);
    expect(await (await first.context.get('/api/session')).json()).toMatchObject({ profile: { name: 'Nome salvato' } });
    expect((await first.context.post('/api/profile', { headers: { origin: 'https://evil.test' }, data: { name: 'Intruso', interest: 'walk' } })).status()).toBe(403);
    const savedCookies = await first.context.storageState();
    expect((await first.context.delete('/api/auth')).status()).toBe(200);
    expect((await first.context.get('/api/itineraries')).status()).toBe(401);
    const oldToken = savedCookies.cookies.find(cookie => cookie.name === 'cicerone_session')!.value;
    expect((await first.context.get('/api/itineraries', { headers: { cookie: `cicerone_session=${oldToken}` } })).status()).toBe(401);
    expect((await first.context.post('/api/auth', { data: { action: 'login', username: first.username, password: 'incorrect-password' } })).status()).toBe(401);
    expect((await first.context.post('/api/auth', { data: { action: 'login', username: first.username, password } })).status()).toBe(200);
    expect((await (await first.context.get('/api/itineraries')).json()).itineraries).toHaveLength(1);
  } finally { await first.context.dispose(); await second.context.dispose(); }
});

test('mobile crea un account e ritrova il profilo dopo un nuovo accesso', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();
  await page.getByRole('link', { name: 'Accedi con username e password', exact: true }).click();
  await expect(page).toHaveURL(/\/accesso$/);
  await page.screenshot({ path: info.outputPath('login-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Non hai un account? Registrati' }).click();
  const username = `browser-${crypto.randomUUID().slice(0, 8)}`;
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Conferma password').fill(password);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('registration-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Crea account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
  await expect(page.getByText(username, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Esci dal profilo' }).click();
  await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();
  await page.goto('/accesso');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
});
