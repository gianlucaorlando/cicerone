# Test GUI automatici con interazioni utente — 6 dicembre 2026

Aggiunti nove casi al build Render: tre percorsi su desktop, tablet e mobile
con registrazione, login e cookie reali e persistenza SQLite. Coprono profilo,
questionario, pianificazione, salvataggio, ricaricamento, nuovo accesso,
navigazione, eliminazione, errori dei moduli, tastiera e separazione degli account.

- TypeScript ed ESLint sui nuovi test e configurazioni: superati.
- Suite GUI: **129 casi superati**.
- Interazioni della mappa sincronizzate con la fine delle animazioni; impulso
  della rotella compatibile con la normalizzazione Leaflet su macOS e Linux.
- Build Render e controlli API/GUI: **14 casi superati**, inclusi i 9 nuovi.
- Report dedicati HTML/JSON e prove visive conservati; gli errori mantengono
  screenshot, video e trace.
- GitHub esegue entrambe le suite a ogni push su `main` e pull request, con
  artifact conservati per 7 giorni. I riferimenti PNG macOS restano nella
  suite grafica locale separata dai controlli GUI Linux.

Account e dati sono creati soltanto nei database temporanei locali. I servizi
esterni e il login social restano simulati, senza chiavi reali.

# Destinazione richiesta in chat — 6 dicembre 2026

La chat carica la città richiesta prima di scegliere le tappe. La nuova
destinazione aggiorna mappa, catalogo, partenza, itinerario salvato e contesto
dei messaggi successivi, mantenendo la conversazione. Le risposte tardive
non sostituiscono una città scelta nel frattempo.
La città risolta viene mantenuta anche se il servizio dei luoghi o la seconda
risposta AI falliscono. «Riprova» recupera pin e itinerari nella nuova area.

- TypeScript, ESLint mirato e build Next.js di produzione: superati.
- Test unitari: **122 superati**, inclusi cambio città, ritorno a Roma,
  convalida delle nuove tappe, singolo conteggio d’uso e guasti del provider.
- Browser: **81 casi superati** fra flussi, loader e destinazione in chat;
  i 24 nuovi scenari coprono desktop, tablet e mobile.
- Test Render: **5 superati**.
- Prova con OpenAI reale: **5 casi superati**, con geocodifica e luoghi
  simulati per isolare il riconoscimento di Torino, Parigi e Kyoto e le
  richieste senza scelta della destinazione. Nessuna credenziale nei report.
- Screenshot desktop e mobile del nuovo percorso: controllati visivamente.
- Ricerca reale di Torino sul servizio pubblico: HTTP 200, coordinate della
  città, 45 luoghi e 2 itinerari restituiti.

# Loader dei risultati — 6 dicembre 2026

Il caricamento è segnalato sopra la mappa e nella lista durante le ricerche
per area e città. I punti già disponibili restano consultabili; la risposta
o l’errore terminano l’attesa e «Riprova» riattiva il loader.

- TypeScript e build di produzione: superati.
- Browser: **39 casi superati** su desktop, tablet e mobile, inclusi 9 casi
  dedicati a caricamento, errore, riprova e ricerca città.
- Test Render: **5 superati**.
- Controlli Axe durante il caricamento: superati.
- Screenshot desktop e mobile: controllati visivamente.
- ESLint sul nuovo file di test e controllo del diff: superati.

# Predisposizione Apple e Meta — 6 dicembre 2026

L’informativa descrive anche i dati richiesti da Apple, Facebook e Instagram.
La pagina pubblica `/eliminazione-dati`, collegata dall’informativa, spiega
come richiedere al titolare la cancellazione dei dati. È utilizzabile come
**Data Deletion Instructions URL** nella console Meta, non come callback POST.

- TypeScript e build di produzione: superati.
- Test Render: **5 superati**, inclusi navigazione, contatto email,
  accessibilità e assenza di overflow della pagina di cancellazione.
- Screenshot mobile della pagina: controllato visivamente.

Le console Meta e Apple richiedono l’accesso personale dell’amministratore;
non è ancora possibile verificare applicazioni, abbonamento Developer e
credenziali dei tre provider. Le relative variabili non sono state aggiunte
su Render e i pulsanti restano disabilitati. Il login Google resta configurato.

# Pubblicazione Google e informative — 6 dicembre 2026

Le pagine pubbliche `/privacy` e `/termini` descrivono i dati realmente usati,
i contatti del gestore e le funzioni del servizio. Sono collegate dalla guida
e dall’accesso. L’informativa distingue i dati Google dai messaggi inviati alla
guida AI e descrive cookie, posizione e servizi esterni.

- TypeScript e build di produzione: superati.
- Test unitari: **111 superati**.
- Test del build Render: **5 superati**, inclusa navigazione fra accesso,
  privacy e condizioni, assenza di overflow mobile e controlli Axe.
- Screenshot mobile dell’informativa: controllato visivamente.

La configurazione del provider richiede un client Google per applicazione web
con il solo callback pubblico Render e gli ambiti `openid`, `email`, `profile`.
Le credenziali restano nell’Environment server, fuori dal repository.

# Accessi social — 6 dicembre 2026

Predisposti Google, Apple, Facebook e Instagram professionale nel runtime
Render, con creazione e recupero degli account e sessioni Cicerone esistenti.

- TypeScript e build di produzione: superati.
- Test unitari: **111 superati**, inclusi 15 casi di accesso social.
- Test del build Render: **4 superati**, inclusi layout mobile/desktop,
  accessibilità, provider senza credenziali e messaggi di errore.
- Screenshot della pagina di accesso mobile: controllato visivamente.

I provider sono simulati nei test; gli ID token Google e Apple usano vere
firme con chiavi generate solo per la suite. Sono verificati firma,
destinatario, emittente, scadenza, nonce, PKCE, binding al browser e stati
monouso. In questa prima verifica le credenziali dei provider non erano presenti
sul servizio Render: i pulsanti erano indicati come «Presto» e il login reale
esterno non era ancora attivato o verificato. Instagram supporta solo Business
e Creator.

# Lista dei punti visibili — 6 dicembre 2026

La lista e il conteggio escludono sia i punti fuori inquadratura sia quelli
coperti dalla guida laterale o dalla scheda mobile. La visibilità viene
aggiornata anche aprendo o chiudendo il pannello, senza spostare la mappa.
Le tappe di un itinerario selezionato rimangono nel percorso.

- TypeScript e build di produzione: superati.
- Test unitari: 96 superati.
- Browser, flussi completi, accessibilità e confronti grafici: 117 superati.
- Test Render di accesso, sessioni e persistenza: 3 superati.

Totale della verifica mirata: **216 casi superati**. La vista mobile allargata
mostra soltanto i tre luoghi scoperti nella porzione di mappa sopra la scheda;
il riferimento grafico è stato aggiornato e controllato visivamente.

# Verifica dell’unzoom — 5 dicembre 2026

Allargando la mappa restano visibili tutti i punti già trovati nell’area e si
aggiungono quelli della nuova inquadratura, senza riduzioni legate allo zoom.

- TypeScript: superato.
- Test unitari: 95 superati.
- Mappa e confronti grafici su desktop, tablet e mobile: 45 superati.
- Build Next.js di produzione e test Render: 3 superati.

Totale della verifica mirata: **143 casi superati**. Verificati anche gli
allargamenti ripetuti con animazioni attive, i filtri, la riprova dopo un guasto,
le risposte fuori ordine e la conservazione delle tappe dell’itinerario.
I tre nuovi riferimenti grafici della vista allargata sono stati controllati
visivamente e confermati con un confronto senza aggiornamento automatico.

La ricerca dei nuovi luoghi usa l’istanza pubblica Overpass di Private.coffee.
Le query richiedono anche le coordinate dei nodi, necessarie per creare i pin.
Un guasto del provider, anche con HTTP 200 e contenuto non valido, attiva un
ripiego sull’istanza europea Dresel. Entrambe le connessioni sono state
controllate direttamente dal server Render.

La verifica completa storica è riportata di seguito.

# Esito verificato — 4 ottobre 2026

Eseguito `npm test` sul build di produzione locale, con aggiornamento automatico
degli screenshot disabilitato.

| Verifica | Esito |
| --- | --- |
| TypeScript, applicazione e suite | Passato |
| Vitest: 5 file, 85 casi | 85 superati |
| Flussi e accessibilità: 16 casi × 3 dimensioni | 48 superati |
| API Worker e D1 temporaneo | 7 superati |
| Risultati sulla mappa: 8 casi × 3 dimensioni | 24 superati |
| Confronti grafici: 7 schermate × 3 dimensioni | 21 superati |
| Interazioni complete: 6 storie × 3 dimensioni | 18 superati |
| Totale casi automatizzati | **203 superati, 0 falliti, 0 saltati** |

Ambiente: macOS arm64, Node 24.19.0, Vitest 5.0.3, Playwright 1.63.0,
Chromium 153.0.8010.12. Il gruppo browser/API ha richiesto circa 1,3 minuti,
con 118 casi passati e nessun caso instabile.
I nuovi screenshot e tutti i riferimenti modificati sono stati controllati
visivamente prima del confronto finale; sono presenti 21 riferimenti approvati.
La pulizia dello stato D1 temporaneo è stata verificata al termine.

Le [sei interazioni complete](SCENARIOS.md) sono state eseguite prima con
`npm run test:journeys` (18 casi passati), poi di nuovo nella suite completa.
Coprono visita senza account, viaggio gastronomico, posizione e dialogo AI,
Firenze, riprova dopo guasti e isolamento di due account. Profili e itinerari
sono stati scritti e riletti tramite il Worker e D1 reali locali, anche da nuovi
contesti browser. Il report conserva video, trace e screenshot dei passaggi
anche per le simulazioni riuscite.

La ricerca per area è verificata con filtri, trascinamento, pulsanti di zoom,
doppio clic, tastiera e rotella, risposte ricevute fuori ordine e guasti del
provider. Il confronto grafico include la vista d’insieme con 8 risultati in evidenza
su 15 luoghi simulati, dopo la conclusione della ricerca. Con le animazioni
attive, il pulsante − passa da 12 a 8, 4, 2 e 1 pin; il pulsante + ripristina
progressivamente i dettagli. Pin, lista e conteggio restano sincronizzati.
La prova manuale nell’anteprima locale ha mostrato 4 luoghi in evidenza su
132 disponibili dopo una risposta effettiva di OpenStreetMap, con apertura
del dettaglio di un luogo nuovo. È stato verificato anche il fallback durante
un errore temporaneo: la riduzione della densità funziona sui luoghi già noti.

Problemi rilevati e corretti:

- Contrasto di testi secondari e pulsanti sullo sfondo chiaro.
- Apertura dei pin con Invio/Spazio e ritorno del focus alla chiusura del dettaglio.
- Centratura delle finestre di dettaglio e profilo.
- Sovrapposizione dei controlli mobile al riepilogo e alle tappe.
- Inquadratura della mappa durante i cambi di vista e rispetto del movimento ridotto.

Il report dettagliato dell’esecuzione è in `playwright-report/index.html`;
avviarlo con `npm run test:report`. Le prove AI/Tripadvisor usano servizi simulati,
senza chiavi reali. I limiti e le istruzioni per ripetere i test sono nel [README](README.md).
