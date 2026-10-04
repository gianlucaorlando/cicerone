# Cicerone

App in italiano per creare itinerari urbani, con mappa Leaflet/OpenStreetMap, domande guidate, ricerca città, navigazione pedonale, pianificazione per data e itinerari salvati.

## Avvio

Usare Node 22.13+ (gli script del progetto individuano il runtime previsto).

```sh
npm install
npm run dev
```

I profili e i percorsi sono salvati in D1; il login usa Sign in with ChatGPT. Ogni operazione di lettura e scrittura sui percorsi verifica l'identità sul server. L'anteprima locale simula l'accesso con un account di test, senza credenziali reali.

## Servizi

- **OPENAI_API_KEY**: segreto server necessario per la conversazione libera con l'assistente. Senza chiave è disponibile una modalità guidata esplicitamente identificata. L'integrazione usa Responses API e output strutturato con selezione di ID dei luoghi, validati dal server. Limite 40 messaggi al giorno per utente autenticato. Il testo della conversazione e i luoghi vengono inviati a OpenAI soltanto quando l'AI è configurata e si invia un messaggio.
- **OPENAI_MODEL**: modello configurabile, predefinito `gpt-4.1-mini`.
- **TRIPADVISOR_API_KEY**: segreto server per Content API. Richiede le restrizioni di dominio del sito nell'account Tripadvisor. Il dettaglio verifica la vicinanza geografica del risultato prima di mostrare recensioni. Senza accesso API si offre la ricerca su Tripadvisor, senza valutazioni inventate.
- **Mappe e ricerca**: Leaflet 1.9.4, tile OpenStreetMap, Photon per geocodifica, Overpass per i luoghi e OSRM con profilo pedonale per il tracciato. Sono servizi pubblici con limiti e disponibilità variabile; per traffico elevato usare fornitori dedicati. I fallimenti sono gestiti con messaggi e fallback; i collegamenti tra tappe sono etichettati se il tracciato non è calcolato. La navigazione apre Google Maps in modalità a piedi.

Configurare le chiavi come segreti runtime tramite Sites. Non inserirle nel codice client, nel repository o nella chat. `.env.example` elenca i nomi previsti; `.env` è ignorato.

## Risultati sulla mappa

Zoom e spostamenti aggiornano pin, conteggio, lista dei luoghi e proposte di
itinerari nell’area inquadrata, rispettando il filtro per interesse. Il pulsante
− riduce anche la densità, proporzionalmente al numero di luoghi disponibili,
anche con un filtro per interesse. La vista d’insieme mostra al massimo 8, 4, 2 e 1 luoghi
ai livelli 13, 12, 11 e 10 o inferiori, privilegiando la distribuzione geografica
e interessi diversi. Da livello 14 vengono mostrati tutti i luoghi disponibili
nell’area. Pin, conteggio e lista usano la stessa selezione; i luoghi nascosti
restano disponibili riavvicinandosi. Dopo 400 ms
senza nuovi movimenti, `/api/places?bbox=sud,ovest,nord,est` cerca altri luoghi
su OpenStreetMap tramite Overpass. Le richieste precedenti vengono annullate e
le risposte superate non possono sostituire la vista attuale.

Il server valida e limita l’area, restituisce fino a 120 luoghi del provider e
mantiene i dettagli curati di Roma per i duplicati vicini. Il browser conserva
fino a 500 luoghi scoperti durante l’esplorazione. Se la ricerca fallisce,
rimangono disponibili i luoghi già noti e una riprova; per viste molto ampie
viene suggerito di avvicinare la mappa. Questa ricerca non richiede una chiave.
Un itinerario selezionato conserva le proprie tappe e la partenza durante lo
zoom. Aprire o chiudere la guida conserva l’inquadratura quando si esplora.

Documentazione del provider: [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API).

## Dati e migrazioni

`.openai/hosting.json` dichiara il binding logico `DB`. Lo schema è in `db/schema.ts`; migrazioni in `drizzle/`. Generare nuove migrazioni con `npm run db:generate`. Le migrazioni di produzione vengono applicate da Sites durante la pubblicazione.

Per il database locale, dopo il build:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_tearful_warhawk.sql
```

Non ripetere migrazioni già applicate. Riavviare completamente il server di sviluppo dopo cambiamenti ai binding.

## Verifiche effettuate

È disponibile una [suite automatizzata](tests/README.md) per codice, API D1,
flussi desktop/tablet/mobile, accessibilità e regressioni grafiche. Avvio:
`npx playwright install chromium`, poi `npm test`. Report: `npm run test:report`.

TypeScript, build Worker, schermata mobile 390×844, questionario iniziale, ricerca reale Firenze, tracciato a piedi, API di accesso, creazione/aggiornamento/lettura/eliminazione itinerari, date, profilo e gestione chiavi mancanti. La chiamata AI e le recensioni reali richiedono credenziali e non sono state eseguite.

Le durate e i budget sono stime. Le distanze delle schede sono in linea d'aria; Google Maps calcola il tragitto effettivo. Roma usa un catalogo curato, altre città usano punti OpenStreetMap. Orari, aperture, prenotazioni, accessibilità e allergeni devono essere verificati presso i luoghi.

Foto: Shai Pal, Bruna Branco e Marialaura Gionfriddo / Unsplash. Dettagli in `public/images/credits.json`.
