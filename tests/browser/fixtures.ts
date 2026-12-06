import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { itineraries, places, type Itinerary, type CityContext } from '../../app/data';

const root = process.cwd();
const testUser = { displayName: 'Giulia Test', email: 'giulia@example.test' };
export class AppHarness {
  readonly page: Page;
  authenticated = false;
  liveBackend = false;
  nativeAccounts = false;
  userId = `journey-${randomUUID()}`;
  user = { ...testUser };
  ai = false;
  failSave = false;
  failCity = false;
  failWalking = false;
  failChat = false;
  failDelete = false;
  failPlaces = false;
  areaRequests: number[][] = [];
  integratedReviews = false;
  chatReplies: { message: string; placeIds: string[]; destination?: CityContext }[] = [];
  chatRequests: Record<string, unknown>[] = [];
  saved: Itinerary[] = [];
  profile = { name: 'Giulia Test', interest: 'culture' };
  errors: string[] = [];
  unexpectedExternal: string[] = [];
  constructor(page: Page) { this.page = page; }
  identityHeaders(): Record<string, string> {
    return this.authenticated ? {
      'oai-authenticated-user-id': this.userId,
      'oai-authenticated-user-email': this.user.email,
      'oai-authenticated-user-full-name': encodeURIComponent(this.user.displayName),
      'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
    } : {};
  }
  get isMobile() { return (this.page.viewportSize()?.width ?? 1366) <= 800; }
  async install() {
    this.page.on('pageerror', error => this.errors.push(error.message));
    await this.page.clock.setFixedTime(new Date('2026-10-04T10:00:00Z'));
    await this.page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1') return route.continue();
      this.unexpectedExternal.push(url.origin + url.pathname); // Never record query strings or credentials.
      await route.abort();
    });
    await this.page.route('https://unpkg.com/leaflet@1.9.4/dist/**', async route => {
      const name = new URL(route.request().url()).pathname.split('/').at(-1);
      if (name !== 'leaflet.js' && name !== 'leaflet.css') return route.abort();
      await route.fulfill({ path: join(root, 'node_modules/leaflet/dist', name), contentType: name.endsWith('js') ? 'application/javascript' : 'text/css' });
    });
    // Pin the same font families locally; screenshots do not depend on Google Fonts.
    const css = ['dm-sans', 'manrope'].flatMap(font => [400, 500, 600, 700, 800].map(weight =>
      `@font-face{font-family:'${font === 'dm-sans' ? 'DM Sans' : 'Manrope'}';font-style:normal;font-weight:${weight};font-display:swap;src:url(https://fonts.gstatic.com/cicerone-test/${font}-${weight}.woff2) format('woff2');}`,
    )).join('\n');
    await this.page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: css, contentType: 'text/css' }));
    await this.page.route('https://fonts.gstatic.com/cicerone-test/**', async route => {
      const name = new URL(route.request().url()).pathname.split('/').at(-1)!;
      const match = /^(dm-sans|manrope)-(400|500|600|700|800)\.woff2$/.exec(name);
      if (!match) return route.abort();
      await route.fulfill({ body: readFileSync(join(root, `node_modules/@fontsource/${match[1]}/files/${match[1]}-latin-${match[2]}-normal.woff2`)), contentType: 'font/woff2' });
    });
    await this.page.route('https://tile.openstreetmap.org/**', route => route.fulfill({
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'), contentType: 'image/png',
    }));
    // Simulate the identity provider's return, while the app reads real session/D1 APIs.
    await this.page.route('**/signin-with-chatgpt**', async route => {
      this.authenticated = true;
      await route.fulfill({ status: 302, headers: { location: '/', 'cache-control': 'no-store' } });
    });
    await this.page.route('**/signout-with-chatgpt**', async route => {
      this.authenticated = false;
      await route.fulfill({ status: 302, headers: { location: '/', 'cache-control': 'no-store' } });
    });
    await this.page.route('**/api/**', async route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const fulfill = (data: unknown, status = 200) => route.fulfill({ json: data, status });
      // Native Render tests exercise password auth, cookies and SQLite directly.
      if (this.nativeAccounts && ['/api/auth', '/api/session', '/api/profile', '/api/itineraries'].includes(path)) return route.continue();
      if (this.liveBackend && ['/api/session', '/api/profile', '/api/itineraries'].includes(path)) {
        if (path === '/api/itineraries' && req.method() === 'POST' && this.failSave) return fulfill({ error: 'Salvataggio non riuscito. Il percorso è ancora aperto: riprova.' }, 503);
        if (path === '/api/itineraries' && req.method() === 'DELETE' && this.failDelete) return fulfill({ error: 'Impossibile rimuovere il percorso. Riprova.' }, 503);
        const headers = await req.allHeaders();
        for (const name of Object.keys(headers)) if (name.startsWith('oai-authenticated-user-')) delete headers[name];
        Object.assign(headers, this.identityHeaders());
        if (path === '/api/session') {
          const response = await route.fetch({ headers });
          const data = await response.json();
          return route.fulfill({ response, json: { ...data, ai: this.ai } });
        }
        return route.continue({ headers });
      }
      if (path === '/api/session') return fulfill({ user: this.authenticated ? this.user : null, ai: this.ai, profile: this.authenticated ? this.profile : null });
      if (path === '/api/places') {
        this.areaRequests.push(new URL(req.url()).searchParams.get('bbox')!.split(',').map(Number));
        return this.failPlaces ? fulfill({ places: [], available: false }) : fulfill({ available: true, places: [...places,
          { ...places[0], id: 'test-museum', name: 'Museo della zona Test', lat: 41.935, lng: 12.4823, image: undefined },
          { ...places[7], id: 'test-food', name: 'Bottega della zona Test', lat: 41.936, lng: 12.49, image: undefined },
          { ...places[10], id: 'test-park', name: 'Giardino della zona Test', lat: 41.937, lng: 12.475, image: undefined },
        ] });
      }
      if (path === '/api/profile') { this.profile = req.postDataJSON(); return fulfill({ ok: true }); }
      if (path === '/api/itineraries') {
        if (!this.authenticated) return fulfill({ error: 'Accedi per salvare il percorso.' }, 401);
        if (req.method() === 'GET') return fulfill({ itineraries: this.saved });
        if (req.method() === 'POST') {
          if (this.failSave) return fulfill({ error: 'Salvataggio non riuscito. Il percorso è ancora aperto: riprova.' }, 503);
          const payload: Itinerary = req.postDataJSON();
          this.saved = [payload, ...this.saved.filter(r => r.id !== payload.id)];
        } else this.saved = this.saved.filter(r => r.id !== new URL(req.url()).searchParams.get('id'));
        return fulfill({ ok: true });
      }
      if (path === '/api/route') {
        if (this.failWalking) return fulfill({ error: 'Calcolo del percorso pedonale non disponibile.' }, 503);
        return fulfill({ coordinates: req.postDataJSON().coordinates, distance: 1500, duration: 1200 });
      }
      if (path === '/api/reviews') return fulfill(this.integratedReviews ? {
        available: true, rating: '4.5', numReviews: '25', webUrl: 'https://www.tripadvisor.it/Attraction_Review-test',
        reviews: [{ id: 'test-review', title: 'Una visita indimenticabile', text: 'Recensione simulata per verificare il dettaglio della tappa.', user: { username: 'Visitatore Test' }, published_date: '2026-10-01', url: 'https://www.tripadvisor.it/ShowUserReviews-test' }],
      } : { available: false, reviews: [] });
      if (path === '/api/chat') {
        this.chatRequests.push(req.postDataJSON());
        return this.failChat
          ? fulfill({ error: 'L’assistente AI non risponde al momento. Riprova o usa le domande guidate.' }, 503)
          : fulfill(this.chatReplies.shift() ?? { message: 'Ti propongo il Pantheon e Piazza Navona, con una passeggiata tranquilla.', placeIds: ['pantheon', 'navona'] });
      }
      if (path === '/api/city') return this.failCity ? fulfill({ error: 'Non ho trovato questa città. Prova un altro nome.' }, 404) : fulfill({
        city: 'Firenze', center: [43.77, 11.25],
        places: places.slice(0, 3).map((p, i) => ({ ...p, id: `firenze-${i}`, name: ['Duomo di Firenze', 'Piazza della Signoria', 'Ponte Vecchio'][i], lat: 43.77 + i * 0.001, lng: 11.25, image: undefined })),
        itineraries: [{ ...itineraries[0], id: 'firenze-cultura', title: 'Firenze, tra arte e storia', city: 'Firenze', image: '', places: places.slice(0, 3).map((p, i) => ({ ...p, id: `firenze-${i}`, name: ['Duomo di Firenze', 'Piazza della Signoria', 'Ponte Vecchio'][i], lat: 43.77 + i * 0.001, lng: 11.25, image: undefined })) }],
      });
      throw new Error(`API fixture missing: ${path}`);
    });
  }
  async goto() {
    await this.page.goto('/');
    await expect.poll(() => this.page.locator('.custom-map-pin').count()).toBeGreaterThan(0);
    await expect(this.page.getByRole('button', { name: this.authenticated ? 'Il mio profilo' : 'Accedi', exact: true })).toBeVisible();
    await this.page.evaluate(() => document.fonts.ready);
    await expect(this.page.locator('.workspace')).toHaveClass(this.isMobile ? /show-map/ : /workspace/);
  }
  async showGuide() {
    if (await this.page.locator('.workspace').evaluate(el => el.classList.contains('show-map'))) {
      await this.page.getByRole('button', { name: 'Apri itinerari e assistente', exact: true }).click();
    }
    await expect(this.page.locator('.explore-pane')).toBeVisible();
  }
  async openRoute(name = 'La grande bellezza di Roma') {
    await this.showGuide();
    await this.page.getByRole('button', { name: `Scopri ${name}`, exact: true }).click();
    await expect(this.page.locator('.route-detail')).toBeVisible();
    await expect(this.page.locator('.custom-map-pin')).toHaveCount(itineraries.find(r => r.title === name)!.places.length);
  }
  async snapshot(name: string) {
    await this.page.evaluate(() => document.fonts.ready);
    await expect(this.page).toHaveScreenshot(name, {
      stylePath: join(root, 'tests/browser/screenshot.css'),
    });
  }
}

export const test = base.extend<{ app: AppHarness }>({
  app: async ({ page }, use) => {
    const app = new AppHarness(page);
    await app.install();
    await use(app);
    expect(app.errors, 'Errori JavaScript nel browser').toEqual([]);
    expect(app.unexpectedExternal, 'Richieste esterne non simulate').toEqual([]);
  },
});
export { expect };
