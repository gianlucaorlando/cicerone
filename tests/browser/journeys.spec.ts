import { test, expect } from './fixtures';
import { evidence, login, logout, navigate, otherDevice, questionnaire, savedList } from './journey-helpers';

test.use({ video: 'on', trace: 'on' });
test.setTimeout(60_000);
test.beforeEach(async ({ app }) => { app.liveBackend = true; });

test('Scenario 1 · turista senza login, dalla chat guidata alla navigazione', async ({ app, page }, info) => {
  await test.step('Arrivare senza posizione e ricevere proposte a Roma', async () => {
    await app.goto(); await app.showGuide();
    await expect(page.getByText('Partenza dal centro di Roma', { exact: true })).toBeVisible();
    await expect(page.locator('.itinerary-card')).toHaveCount(3);
    await evidence(app, info, '01 · ingresso come visitatore');
  });
  let count = 0;
  await test.step('Conversare con la guida e rispondere alle quattro domande', async () => {
    await page.getByRole('textbox', { name: 'Messaggio per Cicerone' }).fill('Ho due ore e vorrei vedere i monumenti, con calma e senza spendere molto.');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.chat-history')).toContainText('La conversazione AI non è ancora attiva');
    // Continue the questionnaire started by the conversation, without resetting it.
    await page.getByRole('button', { name: 'Un paio d’ore', exact: true }).click();
    await page.locator('.questionnaire').getByRole('button', { name: 'Arte e cultura', exact: true }).click();
    await page.getByRole('button', { name: 'Essenziale · fino a €20', exact: true }).click();
    await page.getByRole('button', { name: 'Con calma', exact: true }).click();
    await expect(page.locator('.route-detail h2')).toHaveText('Roma, al tuo ritmo');
    await expect(page.locator('.route-stats')).toContainText('Visite esterne gratuite');
    count = await page.locator('.stop-row').count();
    await expect(page.locator('.custom-map-pin')).toHaveCount(count);
    await evidence(app, info, '02 · percorso personale creato');
  });
  await test.step('Aprire una tappa, verificare recensioni e tornare al percorso', async () => {
    await page.locator('.stop-row').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Recensioni Tripadvisor');
    await expect(dialog.getByRole('link', { name: 'Cerca su Tripadvisor' })).toHaveAttribute('href', /tripadvisor\.it/);
    await evidence(app, info, '03 · dettaglio della prima tappa');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  });
  await test.step('Aprire la navigazione e ricevere l’invito al login per salvare', async () => {
    await navigate(app, '41.8955,12.4823', count);
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('dialog', { name: 'Il mio profilo' })).toContainText('Accedi per salvare');
    await evidence(app, info, '04 · invito a salvare con un account');
  });
});

test('Scenario 2 · viaggio gastronomico pianificato, profilo e secondo dispositivo', async ({ app, page, browser }, info) => {
  await test.step('Accedere e personalizzare il profilo', async () => {
    await app.goto(); await login(app);
    await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
    await page.getByLabel('Come ti chiami?').fill('Giulia in viaggio');
    await page.getByLabel('Il tuo interesse preferito').selectOption('food');
    await page.getByRole('button', { name: 'Salva profilo', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Profilo aggiornato');
  });
  await test.step('Scegliere la data e costruire un itinerario gastronomico', async () => {
    await app.showGuide();
    await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
    await page.getByLabel('Quando vuoi partire?').fill('2026-10-12');
    await questionnaire(app, 'food');
    await expect(page.locator('.planned-date')).toContainText('12 ottobre 2026');
    await expect(page.locator('.route-stats')).toContainText('€10–20, stima');
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Itinerario salvato');
    await evidence(app, info, '01 · viaggio gastronomico salvato');
  });
  await test.step('Ricaricare e ritrovare il profilo e il percorso dal database', async () => {
    await page.reload();
    await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
    await expect(page.getByLabel('Come ti chiami?')).toHaveValue('Giulia in viaggio');
    await expect(page.getByLabel('Il tuo interesse preferito')).toHaveValue('food');
    await page.getByRole('button', { name: 'Chiudi', exact: true }).click();
    await savedList(app, 1);
    await expect(page.locator('.saved-list')).toContainText('12/10/2026');
    await evidence(app, info, '02 · percorso ritrovato dopo il ricaricamento');
  });
  const device = await otherDevice(browser, app, info, 'secondo-dispositivo');
  try {
    await test.step('Aprire lo stesso viaggio in una nuova sessione del browser', async () => {
      await device.app.goto(); await savedList(device.app, 1);
      await device.app.page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
      await expect(device.app.page.locator('.planned-date')).toContainText('12 ottobre 2026');
      const count = await device.app.page.locator('.stop-row').count();
      await navigate(device.app, '41.8955,12.4823', count);
      await evidence(device.app, info, '03 · viaggio aperto sul secondo dispositivo');
    });
  } finally { await device.close(); }
  await test.step('Eliminare il viaggio, ricaricare e uscire dal profilo', async () => {
    await page.getByRole('button', { name: 'Rimuovi Roma, al tuo ritmo', exact: true }).click();
    await savedList(app, 0);
    await page.reload(); await savedList(app, 0);
    await logout(app);
    await page.getByRole('button', { name: /^I miei itinerari/ }).click();
    await expect(page.getByRole('link', { name: 'Accedi con ChatGPT' })).toBeVisible();
    await evidence(app, info, '04 · viaggio eliminato e sessione terminata');
  });
});

test('Scenario 3 · passeggiata live dalla propria posizione con AI e recensioni', async ({ app, page, context }, info) => {
  app.ai = true; app.integratedReviews = true;
  app.chatReplies = [
    { message: 'Preferisci monumenti o una pausa gastronomica? Dimmi anche il tempo che hai e il ritmo.', placeIds: [] },
    { message: 'Per due ore tranquille ti propongo il Pantheon e Piazza Navona. Parti dalla tua posizione e dedica tempo alle piazze.', placeIds: ['pantheon', 'navona'] },
  ];
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.9, longitude: 12.49 });
  await test.step('Accedere e usare la posizione autorizzata', async () => {
    await app.goto(); await login(app); await app.showGuide();
    await expect(page.getByText('Partenza dalla tua posizione', { exact: true })).toBeVisible();
  });
  await test.step('Dialogare in due turni e ricevere un percorso coerente', async () => {
    const input = page.getByRole('textbox', { name: 'Messaggio per Cicerone' });
    await input.fill('Sono a Roma e vorrei un percorso adatto a me.');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.chat-history')).toContainText('Preferisci monumenti');
    await expect(page.locator('.route-detail')).toHaveCount(0);
    await input.fill('Monumenti, due ore, budget basso e passo tranquillo.');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.stop-row')).toHaveCount(2);
    await expect(page.locator('.stop-row').nth(0)).toContainText('Pantheon');
    await expect(page.locator('.stop-row').nth(1)).toContainText('Piazza Navona');
    expect(app.chatRequests).toHaveLength(2);
    expect(app.chatRequests[1].origin).toEqual([41.9, 12.49]);
    expect(app.chatRequests[1].messages).toEqual([
      { role: 'user', content: 'Sono a Roma e vorrei un percorso adatto a me.' },
      { role: 'assistant', content: 'Preferisci monumenti o una pausa gastronomica? Dimmi anche il tempo che hai e il ritmo.' },
      { role: 'user', content: 'Monumenti, due ore, budget basso e passo tranquillo.' },
    ]);
    await evidence(app, info, '01 · conversazione e percorso AI simulato');
  });
  await test.step('Usare la mappa e leggere una recensione disponibile', async () => {
    await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
    await page.locator('.custom-map-pin[title="Pantheon"]').click();
    await expect(page.getByRole('dialog', { name: 'Pantheon', exact: true })).toContainText('Una visita indimenticabile');
    await evidence(app, info, '02 · recensione simulata dal pin');
    await page.keyboard.press('Escape');
    await app.showGuide();
  });
  await test.step('Salvare, ricaricare e navigare dalla partenza originale', async () => {
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Itinerario salvato');
    await page.reload(); await savedList(app, 1);
    await page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
    const url = await navigate(app, '41.9,12.49', 2);
    expect(url.searchParams.get('destination')).toBe('41.8992,12.4731');
    await evidence(app, info, '03 · percorso live ritrovato e pronto a partire');
  });
});

test('Scenario 4 · pianificare Firenze, correggere una ricerca e riprendere il viaggio', async ({ app, page }, info) => {
  await app.goto(); await login(app); await app.showGuide();
  await test.step('Correggere una città non trovata senza perdere Roma', async () => {
    app.failCity = true;
    await page.getByRole('button', { name: 'Roma', exact: true }).click();
    await page.getByRole('textbox', { name: 'Città', exact: true }).fill('Firenzzz');
    await page.getByRole('button', { name: 'Cerca', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Non ho trovato questa città');
    await expect(page.locator('.intro h1')).toContainText('Roma');
    app.failCity = false;
    await page.getByRole('textbox', { name: 'Città', exact: true }).fill('Firenze');
    await page.getByRole('button', { name: 'Cerca', exact: true }).click();
    await expect(page.locator('.intro h1')).toContainText('Firenze');
    await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 0 : 3);
    await evidence(app, info, '01 · Firenze trovata dopo la correzione');
  });
  let count = 0;
  await test.step('Pianificare la visita e salvarla', async () => {
    await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
    await page.getByLabel('Quando vuoi partire?').fill('2026-10-14');
    count = await questionnaire(app, 'culture', 'Mezza giornata');
    await expect(page.locator('.route-detail h2')).toHaveText('Firenze, al tuo ritmo');
    await expect(page.locator('.planned-date')).toContainText('14 ottobre 2026');
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Itinerario salvato');
  });
  await test.step('Ritrovare Firenze anche se il nuovo ingresso parte da Roma', async () => {
    await page.reload(); await app.showGuide();
    await expect(page.locator('.intro h1')).toContainText('Roma');
    await savedList(app, 1);
    await expect(page.locator('.saved-list')).toContainText('Firenze');
    await page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
    await expect(page.locator('.route-detail h2')).toHaveText('Firenze, al tuo ritmo');
    await expect(page.locator('.planned-date')).toContainText('14 ottobre 2026');
    await expect(page.locator('.custom-map-pin')).toHaveCount(count);
    const url = await navigate(app, '43.77,11.25', count);
    expect(url.searchParams.get('destination')).toMatch(/^43\.77/);
    await evidence(app, info, '02 · viaggio a Firenze recuperato dal database');
  });
});

test('Scenario 5 · guasti di AI, routing e salvataggio, con riprova senza perdita dati', async ({ app, page }, info) => {
  app.ai = true; app.failChat = true; app.failWalking = true; app.failSave = true;
  await app.goto(); await login(app); await app.showGuide();
  await test.step('Ritentare una conversazione fallita conservando il messaggio', async () => {
    const input = page.getByRole('textbox', { name: 'Messaggio per Cicerone' });
    await input.fill('Una passeggiata tra Pantheon e Piazza Navona, per favore.');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.getByRole('status')).toContainText('L’assistente AI non risponde');
    await expect(input).toHaveValue('Una passeggiata tra Pantheon e Piazza Navona, per favore.');
    await evidence(app, info, '01 · messaggio conservato dopo il guasto AI');
    app.failChat = false;
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.stop-row')).toHaveCount(2);
  });
  await test.step('Consultare le tappe anche quando il tracciato non è disponibile', async () => {
    await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
    await expect(page.locator('.map-route-card')).toContainText('Collegamento indicativo tra tappe');
    await page.locator('.custom-map-pin[title="Pantheon"]').click();
    await expect(page.getByRole('dialog', { name: 'Pantheon', exact: true })).toContainText('Le recensioni integrate non sono disponibili');
    await page.keyboard.press('Escape');
    await app.showGuide();
  });
  await test.step('Riprovare il salvataggio mantenendo aperto il percorso', async () => {
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Salvataggio non riuscito');
    await expect(page.locator('.route-detail h2')).toHaveText('Roma, su misura per te');
    await evidence(app, info, '02 · percorso conservato dopo il guasto di salvataggio');
    app.failSave = false;
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Itinerario salvato');
    await page.reload(); await savedList(app, 1);
  });
  await test.step('Un’eliminazione fallita mantiene il viaggio e consente una nuova prova', async () => {
    app.failDelete = true;
    await page.getByRole('button', { name: 'Rimuovi Roma, su misura per te', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Impossibile rimuovere');
    await expect(page.locator('.saved-list article')).toHaveCount(1);
    await page.reload(); await savedList(app, 1);
    app.failDelete = false;
    await page.getByRole('button', { name: 'Rimuovi Roma, su misura per te', exact: true }).click();
    await savedList(app, 0);
    await page.reload(); await savedList(app, 0);
    await evidence(app, info, '03 · eliminazione completata dopo la riprova');
  });
});

test('Scenario 6 · due account salvano lo stesso itinerario e restano indipendenti', async ({ app, page, browser }, info) => {
  await app.goto(); await login(app);
  await test.step('Giulia salva il percorso per il 9 ottobre', async () => {
    await app.showGuide();
    await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
    await page.getByLabel('Quando vuoi partire?').fill('2026-10-09');
    await app.openRoute();
    await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
    await expect(page.getByRole('status')).toContainText('Itinerario salvato');
    await savedList(app, 1);
    await expect(page.locator('.saved-list')).toContainText('09/10/2026');
  });
  const account = await otherDevice(browser, app, info, 'account-paolo', false);
  try {
    await test.step('Paolo accede e non vede i viaggi di Giulia', async () => {
      await account.app.goto(); await login(account.app); await savedList(account.app, 0);
      await evidence(account.app, info, '01 · account Paolo inizialmente vuoto');
    });
    await test.step('Paolo salva lo stesso ID percorso con una data differente', async () => {
      const other = account.app.page;
      await other.getByRole('button', { name: 'Scopri', exact: true }).click();
      await account.app.showGuide();
      await other.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
      await other.getByLabel('Quando vuoi partire?').fill('2026-10-10');
      await account.app.openRoute();
      await other.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
      await expect(other.getByRole('status')).toContainText('Itinerario salvato');
      await other.reload(); await savedList(account.app, 1);
      await expect(other.locator('.saved-list')).toContainText('10/10/2026');
      await expect(other.locator('.saved-list')).not.toContainText('09/10/2026');
    });
    await test.step('Giulia elimina il proprio viaggio senza cancellare quello di Paolo', async () => {
      await page.getByRole('button', { name: 'Rimuovi La grande bellezza di Roma', exact: true }).click();
      await page.reload(); await savedList(app, 0);
      await account.app.page.reload(); await savedList(account.app, 1);
      await expect(account.app.page.locator('.saved-list')).toContainText('10/10/2026');
      await account.app.page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
      await expect(account.app.page.locator('.planned-date')).toContainText('10 ottobre 2026');
      await evidence(account.app, info, '02 · viaggio di Paolo ancora disponibile');
    });
  } finally { await account.close(); }
});
