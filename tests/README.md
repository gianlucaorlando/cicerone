# Suite di test Cicerone

[Esiti delle verifiche](VERIFICATION.md).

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
| `npm run test:gui` | Interazioni GUI su desktop, tablet e mobile, senza confronti grafici dipendenti dal sistema operativo |
| `npm run test:gui:report` | Apre il report delle interazioni GUI |
| `npm run test:render` | Build Next.js, API e percorsi GUI con account, cookie e SQLite reali locali |
| `npm run test:render:report` | Apre il report del build Render, inclusi i percorsi utente |
| `npm run test:flows` | Flussi, accessibilità e API reali locali |
| `npm run test:journeys` | Sei interazioni complete su desktop, tablet e mobile, con video |
| `npm run test:map` | Zoom, trascinamento, filtri, nuove ricerche e risposte fuori ordine |
| `npm run test:visual` | Confronti con gli screenshot approvati |
| `npm run test:visual:update` | Rigenera esplicitamente gli screenshot da revisionare |
| `npm run test:report` | Apre il report HTML dell’ultima esecuzione browser |

Un singolo caso si può eseguire con `npx playwright test -g "questionario"`.
Per una dimensione specifica usare `--project=mobile`, `tablet` o `desktop`.

## Copertura

- **GUI con account Render reali locali:** registrazione dalla pagina principale,
  modifica del profilo, pianificazione e questionario, salvataggio, ricaricamento,
  logout, nuovo login, navigazione ed eliminazione persistente. Altri casi
  verificano gli errori di registrazione e login, Invio/Escape e ritorno del
  focus, oltre alla separazione di due account con lo stesso itinerario.
  I tre percorsi sono ripetuti su desktop, tablet e mobile: **9 nuovi casi**.
  Gli endpoint di account, sessioni, profili e itinerari usano il vero server
  Next.js e SQLite temporaneo; non sono risposte simulate.

- **Destinazione in chat:** il server carica città italiane e straniere prima
  di selezionare le tappe, valida gli ID sul catalogo aggiornato e conta un
  solo messaggio. Il browser verifica mappa, partenza, salvataggio e contesto
  successivo, oltre a domande senza tappe, città non trovate e risposte tardive.
  Include il cambio città durante un guasto dei luoghi, il recupero con
  «Riprova» e il questionario senza un catalogo disponibile.

- **Loader risultati:** risposte trattenute verificano che il caricamento resti
  visibile sulla mappa e nella lista fino alla risposta, termini su errore e
  riparta con la riprova. Comprende la ricerca città, i pin noti durante
  l’attesa, messaggi accessibili e screenshot su desktop, tablet e mobile.

- **Accessi social Render:** test unitari con token firmati da chiavi generate
  per la suite, scambio e risposte dei provider simulati. Verificano Google,
  Apple (POST), Facebook e Instagram professionale, firma e claim degli ID
  token, PKCE, associazione del browser, scadenza e riutilizzo dello stato,
  conservazione di profili e itinerari e separazione fra provider. I test del
  build Render controllano anche pulsanti disabilitati senza credenziali,
  messaggi di errore, accessibilità e layout mobile/desktop. Nessun login
  reale ai provider esterni è verificato senza app e credenziali configurate.

- **Codice:** distanze geografiche, ordinamento dalla partenza, durata, ritmo,
  budget, immutabilità del catalogo, ID distinti; header di identità, decodifica
  UTF-8 e ritorni di login; limiti del JSON, coordinate e schema itinerario;
  catalogo Roma, ricerca città, categorie e duplicati; conversione coordinate
  OSRM; corrispondenza geografica Tripadvisor; autenticazione AI, limite
  giornaliero, output strutturato, ID estranei e guasti dei provider.
  Include inoltre bounding box, bordi e antimeridiano, categorie, duplicati
  geografici, aree non valide o troppo ampie e fallback della ricerca luoghi.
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
  percorsi salvati, più la lista dei risultati dopo l’allargamento della mappa,
  ciascuno a **1366×900**, **820×1180** e **390×844**.
- **Risultati sulla mappa:** dieci casi per dimensione verificano riduzione e
  aumento dei risultati, nuovi luoghi nella vista allargata, doppio clic,
  tastiera, rotella, trascinamento fuori zona, filtri, apertura dei dettagli,
  riprova dopo un guasto, conservazione dei luoghi noti, risposta vecchia
  scartata e itinerario selezionato integro durante lo zoom. Due casi verificano
  inoltre che la lista escluda i punti coperti dal pannello e quelli usciti
  dall’inquadratura, anche aprendo e chiudendo la guida. Il pulsante − è
  verificato anche con animazioni attive: da 12 a 15 luoghi dopo la ricerca,
  senza perdere i pin iniziali nei successivi allargamenti. Tornando con +
  rimangono soltanto i punti nell’area visibile, con lista e conteggio sincronizzati.
- **Interazioni complete:** visita senza login, viaggio gastronomico pianificato,
  passeggiata dalla propria posizione con conversazione AI, ricerca di Firenze,
  recupero dai guasti e due account indipendenti. Ogni storia attraversa più
  schermate e usa i veri endpoint di sessione, profilo e itinerari con D1
  temporaneo. Vedere [scenari e passaggi verificati](SCENARIOS.md).

## Screenshot e report

GitHub esegue `test:gui` e `test:render` a ogni push su `main` e pull request.
Entrambi devono passare prima della pubblicazione automatica su Render.
I report HTML/JSON, le schermate, i video e i trace degli errori vengono salvati
come artifact `browser-gui-report` e `render-gui-report` per 7 giorni, anche
quando un test fallisce. I report locali dedicati sono in
`playwright-report-gui/index.html` e `playwright-report-render/index.html`.
La suite GUI automatica esclude soltanto i confronti con PNG approvati per
macOS; `test:visual` resta il comando per quei confronti locali.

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
Le interazioni complete conservano video, trace e screenshot delle tappe
principali **anche quando passano**, con i passaggi nominati nel report.
Le sessioni aggiuntive hanno un proprio video allegato al medesimo caso.

## Confini della verifica

I nuovi percorsi GUI del build Render creano account di prova e sessioni vere
nel database SQLite `.sites-runtime/render-test-*`, eliminato a fine suite.
I dati online e il database di sviluppo non vengono usati. Leaflet, font,
ricerca città, routing, AI e recensioni restano controllati localmente; i login
Google, Apple, Facebook e Instagram non vengono eseguiti sui provider reali.

I flussi brevi e i confronti grafici usano fixture per sessione, città, salvataggi,
AI, routing e recensioni. Le interazioni complete usano invece sessione, profilo
e salvataggi del Worker compilato con D1 locale: un ricaricamento o un nuovo
contesto browser devono ritrovare i dati scritti. Il ritorno dal login e dal
logout viene simulato; AI, ricerca città, routing, recensioni e destinazione
Google Maps restano fixture controllate. La navigazione apre una vera nuova
scheda e ne verifica partenza, destinazione, tappe e modalità a piedi.
La ricerca dei luoghi sulla mappa usa risposte controllate di `/api/places`
nel browser; le coordinate e le richieste al provider sono verificate nei test
unitari e la validazione delle aree sul Worker locale. Le risposte reali dei
servizi pubblici possono essere diverse o temporaneamente indisponibili.
Tutte le richieste esterne inattese vengono bloccate e fanno fallire il caso:
non vengono effettuate chiamate a pagamento. I test unitari simulano separatamente
i confini con i provider; i test D1 esercitano invece i veri endpoint dell’app.

Le identità dei test API sono header sintetici immessi nel Worker locale per
simulare l’identità fidata fornita dal dispatcher Sites. La suite non effettua
il login sul provider ChatGPT e non verifica quel dispatcher. Non verifica
disponibilità, dati, recensioni o risposte AI reali dei servizi esterni, né un
dispositivo fisico. Le dimensioni mobile/tablet emulano Chromium, non Safari iOS.
I controlli automatici Axe non sostituiscono una revisione manuale di accessibilità.
