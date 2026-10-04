# Suite di test Cicerone

[Esito dell’ultima verifica completa](VERIFICATION.md): 140 casi superati.

## Esecuzione

Richiede Node **22.13+** (Vitest richiede 22.12+ o 24+) e Chromium di Playwright.
Non occorrono API key o un account Cloudflare/ChatGPT.

```sh
cd site
npm ci
npx playwright install chromium
npm test
```

`npm test` esegue TypeScript, test unitari, test API con D1 locale, flussi browser,
accessibilità e confronti grafici. Il server di test usa la porta **5180**, esegue
un nuovo build e applica tutte le migrazioni a un database temporaneo in
`.sites-runtime/tests-*`. Il database di sviluppo `.wrangler/state` e quello
pubblicato non vengono toccati. Il server e il database temporaneo vengono
rimossi al termine. Un server già presente su 5180 causa un errore, senza riuso.

| Comando | Controlli |
| --- | --- |
| `npm run typecheck` | Tipi TypeScript di applicazione e test |
| `npm run test:unit` | Logica itinerari, autenticazione, validazione e servizi |
| `npm run test:unit:watch` | Test del codice durante lo sviluppo |
| `npm run test:flows` | Flussi, accessibilità e API reali locali |
| `npm run test:visual` | Confronti con gli screenshot approvati |
| `npm run test:visual:update` | Rigenera esplicitamente gli screenshot da revisionare |
| `npm run test:report` | Apre il report HTML dell’ultima esecuzione browser |

Un singolo caso si può eseguire con `npx playwright test -g "questionario"`.
Per una dimensione specifica usare `--project=mobile`, `tablet` o `desktop`.

## Copertura

- **Codice:** distanze geografiche, ordinamento dalla partenza, durata, ritmo,
  budget, immutabilità del catalogo, ID distinti; header di identità, decodifica
  UTF-8 e ritorni di login; limiti del JSON, coordinate e schema itinerario;
  catalogo Roma, ricerca città, categorie e duplicati; conversione coordinate
  OSRM; corrispondenza geografica Tripadvisor; autenticazione AI, limite
  giornaliero, output strutturato, ID estranei e guasti dei provider.
- **API sul Worker compilato e D1:** creazione, aggiornamento senza duplicazione,
  lettura, eliminazione, due utenti con il medesimo ID percorso, isolamento dei
  profili, richieste anonime, origine delle scritture, dati non validi, cache
  della sessione e servizi senza chiavi.
- **Browser:** mappa a tutta larghezza, assenza di overflow orizzontale,
  geolocalizzazione consentita e fallback Roma, filtri, questionario completo,
  espansione e zoom, pin con mouse/Invio/Spazio e dettaglio, chiusura con Escape
  e ritorno del focus, recensioni/fallback,
  pianificazione per data, salvataggio e recupero, riprova dopo un errore,
  modifica profilo, ricerca città, chat guidata/AI, routing alternativo e URL di
  navigazione a piedi. Axe verifica WCAG A/AA sulle viste iniziale, guida, login,
  itinerario e dettaglio tappa.
- **Grafica:** ingresso, questionario, percorso, dettaglio tappa, profilo e
  percorsi salvati, ciascuno a **1366×900**, **820×1180** e **390×844**.

## Screenshot e report

Gli screenshot approvati sono versionati in `tests/browser/visual.spec.ts-snapshots/`.
La suite ordinaria **non crea o aggiorna** i riferimenti. Quando un cambiamento
grafico è intenzionale:

1. Eseguire `npm run test:visual:update`.
2. Controllare ogni PNG modificato e il diff Git.
3. Eseguire `npm run test:visual` per confermare il confronto.
4. Versionare i riferimenti insieme al cambiamento verificato.

La tolleranza ammette al massimo lo 0,2% di pixel diversi, con soglia cromatica
0,2. Gli screenshot comprendono tutto il viewport. Solo le immagini delle tile
cartografiche sono nascoste da `screenshot.css`: pin, numerazione, tracciati,
controlli e pannelli restano visibili e confrontati. Leaflet e le medesime famiglie
di caratteri DM Sans/Manrope vengono serviti da dipendenze locali con versione
fissa. Data, lingua e fuso orario sono deterministici.

I riferimenti iniziali sono per **Chromium su macOS**. Playwright include sistema
operativo e progetto nel nome: Linux o Windows richiedono riferimenti propri,
generati e revisionati su quell’ambiente. Non rinominare i PNG fra piattaforme.
Vedere [confronti screenshot Playwright](https://playwright.dev/docs/test-snapshots).

Il report è in `playwright-report/index.html`, i risultati JSON in
`test-results/results.json`. Gli errori conservano screenshot, video e trace
consultabili nel report; questi file sono ignorati da Git. Il report è rigenerato
a ogni comando browser, quindi un’esecuzione parziale mostra solo i casi scelti.

## Confini della verifica

Le schermate usano fixture per sessione, città, salvataggi, AI, routing e recensioni.
Tutte le richieste esterne inattese vengono bloccate e fanno fallire il caso:
non vengono effettuate chiamate a pagamento. I test unitari simulano separatamente
i confini con i provider; i test D1 esercitano invece i veri endpoint dell’app.

Le identità dei test API sono header sintetici immessi nel Worker locale per
simulare l’identità fidata fornita dal dispatcher Sites. La suite non effettua
il login sul provider ChatGPT e non verifica quel dispatcher. Non verifica
disponibilità, dati, recensioni o risposte AI reali dei servizi esterni, né un
dispositivo fisico. Le dimensioni mobile/tablet emulano Chromium, non Safari iOS.
I controlli automatici Axe non sostituiscono una revisione manuale di accessibilità.
