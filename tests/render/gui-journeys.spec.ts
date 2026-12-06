import type { Page } from '@playwright/test';
import { test, expect, type AppHarness } from '../browser/fixtures';
import { evidence, navigate, questionnaire, savedList } from '../browser/journey-helpers';

const password = 'gui-test-only-passphrase-2026';
const username = () => `gui-${crypto.randomUUID().slice(0, 12)}`;

async function register(page: Page, name: string) {
  await page.getByRole('button', { name: 'Non hai un account? Registrati', exact: true }).click();
  await page.getByLabel('Username', { exact: true }).fill(name);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Conferma password').fill(password);
  await page.getByRole('button', { name: 'Crea account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
}

async function login(page: Page, name: string) {
  await page.goto('/accesso');
  await page.getByLabel('Username', { exact: true }).fill(name);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
  await page.getByRole('button', { name: 'Esci dal profilo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();
}

async function save(app: AppHarness) {
  await app.page.locator('.route-actions').getByRole('button', { name: 'Salva itinerario', exact: true }).click();
  await expect(app.page.getByRole('status')).toContainText('Itinerario salvato');
}

for (const screen of [
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false },
  { name: 'tablet', viewport: { width: 820, height: 1180 }, isMobile: false, hasTouch: true },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]) {
  test.describe(`GUI Render · ${screen.name}`, () => {
    test.use({ viewport: screen.viewport, isMobile: screen.isMobile, hasTouch: screen.hasTouch });
    test.beforeEach(async ({ app }) => { app.nativeAccounts = true; });

    test('registrazione, pianificazione, salvataggio e recupero dopo un nuovo accesso', async ({ app, page }, info) => {
      const name = username();
      await test.step('Entra dalla pagina principale e crea un account', async () => {
        await app.goto();
        await page.getByRole('button', { name: 'Accedi', exact: true }).click();
        await page.getByRole('link', { name: 'Accedi a Cicerone', exact: true }).click();
        await register(page, name);
      });
      await test.step('Aggiorna il profilo e pianifica un percorso gastronomico', async () => {
        await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
        await page.getByLabel('Come ti chiami?').fill('Viaggiatrice GUI');
        await page.getByLabel('Il tuo interesse preferito').selectOption('food');
        await page.getByRole('button', { name: 'Salva profilo', exact: true }).click();
        await app.showGuide();
        await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
        await page.getByLabel('Quando vuoi partire?').fill('2026-10-12');
        await questionnaire(app, 'food');
        await expect(page.locator('.planned-date')).toContainText('12 ottobre 2026');
        await expect(page.locator('.route-stats')).toContainText('€10–20');
        await evidence(app, info, 'Percorso pianificato');
        await save(app);
      });
      await test.step('Ricarica, esci e ritrova il viaggio con un nuovo login', async () => {
        await page.reload();
        await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
        await savedList(app, 1);
        await logout(page);
        await login(page, name);
        await savedList(app, 1);
        await expect(page.locator('.saved-list article')).toContainText('12/10/2026');
        await page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
        await expect(page.locator('.planned-date')).toContainText('12 ottobre 2026');
        const stops = await page.locator('.stop-row').count();
        await navigate(app, '41.8955,12.4823', stops);
        await evidence(app, info, 'Viaggio recuperato dopo il login');
      });
      await test.step('Controlla il profilo persistito e rimuovi il viaggio', async () => {
        await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
        await expect(page.getByLabel('Come ti chiami?')).toHaveValue('Viaggiatrice GUI');
        await expect(page.getByLabel('Il tuo interesse preferito')).toHaveValue('food');
        await page.keyboard.press('Escape');
        await savedList(app, 1);
        await page.getByRole('button', { name: 'Rimuovi Roma, al tuo ritmo', exact: true }).click();
        await savedList(app, 0);
        await page.reload();
        await savedList(app, 0);
      });
    });

    test('corregge gli errori di registrazione e login usando anche la tastiera', async ({ page }) => {
      const name = username();
      await test.step('Segnala le password diverse e permette di correggerle', async () => {
        await page.goto('/accesso');
        await page.getByRole('button', { name: 'Non hai un account? Registrati', exact: true }).click();
        await page.getByLabel('Username', { exact: true }).fill(name);
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByLabel('Conferma password').fill('different-test-passphrase');
        await page.getByLabel('Conferma password').press('Enter');
        await expect(page.locator('.login-card').getByRole('alert')).toHaveText('Le password non coincidono.');
        await expect(page.getByLabel('Username', { exact: true })).toHaveValue(name);
        await page.getByLabel('Conferma password').fill(password);
        await page.getByLabel('Conferma password').press('Enter');
        await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
        await logout(page);
      });
      await test.step('Rifiuta una password errata, poi accede con Invio', async () => {
        await page.goto('/accesso');
        await page.getByLabel('Username', { exact: true }).fill(name);
        await page.getByLabel('Password', { exact: true }).fill('incorrect-test-passphrase');
        await page.getByLabel('Password', { exact: true }).press('Enter');
        await expect(page.locator('.login-card').getByRole('alert')).toContainText('Username o password non corretti');
        await expect(page.getByLabel('Username', { exact: true })).toHaveValue(name);
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByLabel('Password', { exact: true }).press('Enter');
        const profile = page.getByRole('button', { name: 'Il mio profilo', exact: true });
        await expect(profile).toBeVisible();
        await profile.focus(); await profile.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Il mio profilo', exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(profile).toBeFocused();
      });
    });

    test('due account conservano viaggi distinti anche con lo stesso itinerario', async ({ app, page }) => {
      const first = username(), second = username();
      await test.step('Il primo account salva un itinerario', async () => {
        await page.goto('/accesso'); await register(page, first);
        await app.openRoute(); await save(app);
        await logout(page);
      });
      await test.step('Il secondo account parte senza viaggi e salva lo stesso percorso', async () => {
        await page.goto('/accesso'); await register(page, second);
        await savedList(app, 0);
        await page.getByRole('button', { name: 'Scopri', exact: true }).click();
        await app.openRoute(); await save(app);
        await logout(page);
      });
      await test.step('Eliminare il viaggio del primo non modifica quello del secondo', async () => {
        await login(page, first); await savedList(app, 1);
        await page.getByRole('button', { name: 'Rimuovi La grande bellezza di Roma', exact: true }).click();
        await savedList(app, 0); await logout(page);
        await login(page, second); await savedList(app, 1);
        await page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
        await expect(page.locator('.route-detail h2')).toHaveText('La grande bellezza di Roma');
        await expect(page.locator('.stop-row')).toHaveCount(5);
      });
    });
  });
}
