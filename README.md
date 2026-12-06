# Cicerone

## Pubblicazione su Render

Il file `render.yaml` prepara un servizio Node in Frankfurt con un disco persistente
da 1 GB montato su `/var/data`. Il build usa Next.js; la versione Sites/Cloudflare
resta disponibile con i comandi originali. Node è fissato in `.node-version`.

```sh
npm ci --include=dev
npm run build:render
npm run start:render
```

Il server ascolta su `0.0.0.0` e sulla porta `PORT` (3000 in locale).
`/api/health` controlla la disponibilità del database. Le migrazioni SQLite
(`drizzle/` per i dati comuni, `server/migrations/` per gli account) sono applicate
una sola volta all’avvio del database, nel processo runtime che accede al disco.
Non vengono eseguite durante il build.

Su Render l’accesso usa **username e password**, oppure Google, Apple, Facebook
e Instagram professionale quando configurati, con registrazione su `/accesso`.
Gli username sono univoci, senza distinzione fra maiuscole e minuscole; le password
richiedono almeno 12 caratteri e sono conservate con PBKDF2 SHA-256, 600.000
iterazioni e salt casuale. Le sessioni durano 30 giorni; il database conserva solo
il digest del token. Cookie HttpOnly/SameSite, Secure su HTTPS; logout con revoca
server, verifica dell’origine e limiti persistenti ai tentativi di accesso.
Gli header di identità Sites non autenticano richieste sul server Node pubblico.
Il recupero autonomo di una password dimenticata non è ancora disponibile.

### Accesso con Google, Apple, Facebook e Instagram

I quattro pulsanti sono su `/accesso`. Un provider viene abilitato a runtime
solo se sono presenti tutte le sue credenziali server; altrimenti il pulsante
mostra «Presto» e il suo endpoint non avvia un’autenticazione incompleta.
Non occorre modificare o ricompilare il codice quando si aggiungono le credenziali.

Le pagine pubbliche `/privacy` e `/termini` sono collegate dalla guida e dalla
pagina di accesso; descrivono i dati realmente usati e il contatto del gestore.
Per il login Google di produzione usare soltanto il callback Render indicato
qui sotto, senza callback locali o permessi relativi a Gmail, Drive e contatti.

Nelle console dei provider registrare **esattamente** questi URL di ritorno:

| Provider | URL di ritorno | Variabili Environment su Render |
| --- | --- | --- |
| Google | `https://cicerone-i6g0.onrender.com/api/auth/google/callback` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Apple | `https://cicerone-i6g0.onrender.com/api/auth/apple/callback` | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` |
| Facebook | `https://cicerone-i6g0.onrender.com/api/auth/facebook/callback` | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` |
| Instagram | `https://cicerone-i6g0.onrender.com/api/auth/instagram/callback` | `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET` |

- **Google:** creare un client OAuth per applicazione web e configurare il
  consenso per gli utenti esterni. In modalità Testing possono accedere solo
  gli utenti di prova autorizzati. Sono richiesti `openid email profile`.
  [Configurazione ufficiale](https://developers.google.com/identity/openid-connect/openid-connect).
- **Apple:** servono un account Apple Developer, un App ID principale con
  Sign in with Apple, un Services ID per il sito e una chiave privata `.p8`.
  `APPLE_CLIENT_ID` è il Services ID; registrare il dominio
  `cicerone-i6g0.onrender.com` e il relativo URL di ritorno. Incollare il PEM
  completo in `APPLE_PRIVATE_KEY` solo nell’Environment server; sono accettati
  newline reali o `\n` letterali. Il client secret ES256 viene generato sul
  server a ogni scambio e dura cinque minuti. L’accesso Apple richiede HTTPS.
  [Configurazione ufficiale](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web).
- **Facebook:** creare l’app Meta, aggiungere Facebook Login per il web e
  registrare il callback. Viene richiesto solo `public_profile`, senza email,
  pagine o pubblicazione di contenuti. Per utenti esterni occorre completare
  i requisiti della console e abilitare la modalità Live; Meta richiede anche
  un’informativa privacy e istruzioni o callback per l’eliminazione dei dati.
  Usare `https://cicerone-i6g0.onrender.com/privacy` come informativa e
  `https://cicerone-i6g0.onrender.com/eliminazione-dati` come **Data Deletion
  Instructions URL**. Quest’ultima pagina descrive una richiesta gestita dal
  titolare tramite email: non è un callback automatico e non va inserita nel
  campo destinato ai callback POST.
  [Flusso ufficiale](https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow).
- **Instagram:** usare il prodotto Instagram API con Instagram Login, con
  i suoi **Instagram App ID e Instagram App Secret**. Non confonderli con
  l’ID e il segreto di Facebook Login. L’accesso richiede
  `instagram_business_basic`, un account **Business o Creator** e Advanced
  Access per account esterni a quelli amministrati dall’app. Gli account
  personali non sono supportati da questo prodotto Meta.
  [Requisiti ufficiali](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login).

Se si cambia dominio, aggiornare tutti i callback nelle console e `APP_ORIGIN`.
Inserire i segreti soltanto nell’Environment di Render, mai in chat, nel
repository o in variabili `NEXT_PUBLIC_*`.

Il primo accesso crea un account Cicerone e un profilo; i successivi ritrovano
lo stesso account tramite la coppia provider/ID stabile, anche se cambia il nome.
Nome e preferenze già modificati dall’utente vengono conservati. Provider diversi
e account username/password restano distinti: non vengono collegati in base
alla sola email. Non è ancora disponibile il collegamento manuale di account.
I token dei provider non vengono conservati. Google e Apple verificano firma,
emittente, destinatario, scadenza e nonce degli ID token. I callback richiedono
uno stato casuale monouso associato a un cookie HttpOnly del browser, con
scadenza di dieci minuti; Google usa anche PKCE. Il callback POST di Apple usa
un cookie temporaneo SameSite=None/Secure, mentre la sessione Cicerone mantiene
SameSite=Lax. Le identità e gli stati temporanei usano la migrazione SQLite
`server/migrations/0002_social_auth.sql`.

`SQLITE_PATH` deve restare `/var/data/cicerone.sqlite` sul servizio Render.
`APP_ORIGIN` è facoltativo: senza dominio personalizzato viene usato
`RENDER_EXTERNAL_URL`. Con un dominio personalizzato impostare `APP_ORIGIN`
all’origine HTTPS pubblica, senza slash finale.

Le sole chiavi facoltative sono `OPENAI_API_KEY` e `TRIPADVISOR_API_KEY`, da
inserire nella pagina Environment di Render. Senza chiavi funzionano mappa,
questionario, account e itinerari; la chat usa la modalità guidata e le recensioni
offrono il collegamento a Tripadvisor. Il Blueprint non contiene segreti.

Il piano dichiarato costa circa 7 USD/mese, più 0,25 USD/mese per il disco da
1 GB, esclusi consumi API, imposte ed eventuali extra. Un disco persistente
consente una sola istanza e comporta una breve interruzione durante ogni deploy.
Per scalare su più istanze occorre un database esterno.
Riferimenti: [prezzi](https://render.com/pricing.md),
[dischi persistenti](https://render.com/docs/disks.md).

Prima del deploy eseguire `npm run typecheck`, `npm run test:unit`,
`npm run test:gui` e `npm run test:render`. Le prove GUI fanno clic, compilano
campi, usano la tastiera e verificano i flussi su desktop, tablet e mobile.
Il build Render verifica anche registrazione, login e persistenza dei viaggi
con account e SQLite reali su un database temporaneo separato.
GitHub Actions esegue questi controlli a ogni push e pull request; report,
screenshot, video e trace degli errori sono disponibili negli artifact per 7 giorni.
Report locali: `npm run test:gui:report` e `npm run test:render:report`.
I dati D1 già pubblicati su Sites non vengono trasferiti automaticamente: l’istanza
Render parte con un database nuovo.

Per un backup consistente del database in esecuzione, usare la Shell di Render:

```sh
npm run backup:render -- /var/data/backups/cicerone.sqlite
```

Scaricare poi il backup su un sistema esterno con SCP. Per ripristinarlo, fermare
le scritture e il servizio, preservare il database corrente e i relativi file WAL/SHM,
sostituirli con il backup e riavviare. Non sostituire un database SQLite mentre è
aperto. Gli snapshot del disco non sostituiscono i backup nativi SQLite.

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

La chat riconosce le richieste di cambiare destinazione, anche verso città
straniere: per esempio «Vorrei visitare Torino» o «Kyoto». Il server cerca
la città e carica i suoi luoghi prima di rispondere con eventuali tappe.
Mappa, catalogo, punto di partenza e messaggi successivi usano la destinazione
risolta; la conversazione resta visibile. Un riferimento ambiguo chiede una
precisazione. La ricerca e la risposta aggiornata consumano un solo messaggio
del limite giornaliero. Se la città non viene trovata, la vista corrente resta
disponibile e il testo può essere corretto e inviato di nuovo.
Se la città è trovata ma il servizio dei luoghi non risponde, la mappa si sposta
comunque sulla destinazione e offre «Riprova». Il recupero ripopola punti e
itinerari nella nuova città; non vengono proposte tappe della città precedente.
Anche un errore della seconda risposta AI mantiene la destinazione risolta.

Zoom e spostamenti aggiornano pin, conteggio, lista dei luoghi e proposte di
itinerari nell’area inquadrata, rispettando il filtro per interesse. Allargando
la mappa con il pulsante − rimangono visibili tutti i luoghi già trovati
nell’area e si aggiungono quelli scoperti nella zona più ampia. Nessun punto
viene nascosto in base al livello di zoom. Avvicinandosi vengono mostrati
soltanto i luoghi che restano nell’inquadratura; pin, conteggio e lista usano
sempre la stessa selezione. I punti coperti dal pannello laterale o dalla
scheda sul telefono sono esclusi dall’elenco; aprire e chiudere il pannello
aggiorna subito i risultati senza spostare la mappa. Dopo 400 ms
senza nuovi movimenti, `/api/places?bbox=sud,ovest,nord,est` cerca altri luoghi
su OpenStreetMap tramite l’istanza Overpass di [Private.coffee](https://overpass.private.coffee/).
In caso di guasto viene interrogata anche l’istanza europea di
[Dresel](https://ovp.dresel.systems/); una risposta vuota di questo ripiego
regionale non viene considerata conferma dell’assenza di luoghi altrove. Le richieste precedenti vengono annullate e
le risposte superate non possono sostituire la vista attuale.

Durante una ricerca compare un loader con «Caricamento risultati…» sopra la
mappa e un riquadro di caricamento nella lista. È visibile anche con la guida
chiusa e durante la ricerca di una città. I luoghi già disponibili restano
consultabili; il loader termina quando arriva la risposta o un errore e riparte
premendo «Riprova». Il movimento della rotella rispetta la preferenza di sistema
per animazioni ridotte; un messaggio di stato segnala l’attesa ai lettori schermo.

Il server valida e limita l’area, restituisce fino a 120 luoghi del provider e
mantiene i dettagli curati di Roma per i duplicati vicini. Il browser conserva
fino a 500 luoghi scoperti durante l’esplorazione. Se la ricerca fallisce,
rimangono disponibili i luoghi già noti e una riprova; per viste molto ampie
viene suggerito di avvicinare la mappa. Questa ricerca non richiede una chiave. Le query inviano soltanto l’area
visibile; [informazioni sul servizio e sulla privacy](https://overpass.private.coffee/#privacy-policy).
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
