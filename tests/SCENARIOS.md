# Interazioni complete simulate

## Percorsi GUI sul build Render

`npm run test:render` comprende anche tre percorsi con registrazione e login
tramite l’interfaccia, ripetuti su desktop, tablet e mobile: **9 casi**.
Account, cookie, profilo e itinerari passano dal vero server Next.js e dal
database SQLite di test. Non si inseriscono identità sintetiche negli header.

| Scenario | Interazioni | Risultato verificato |
| --- | --- | --- |
| Viaggio persistente | Registrazione → profilo → pianificazione → questionario gastronomico → salva → ricarica → logout → login → apri → naviga → elimina → ricarica | Nome, preferenza, data e tappe persistono; la navigazione parte dalle coordinate salvate; la cancellazione persiste |
| Errori e tastiera | Password di conferma diversa → correzione con Invio → logout → password errata → nuovo tentativo con Invio → profilo → Escape | Gli errori sono visibili, lo username resta disponibile e il focus torna al pulsante del profilo |
| Due account | Primo account salva → secondo account parte vuoto e salva lo stesso percorso → primo elimina → secondo riapre | Login e logout cambiano realmente identità; eliminare un viaggio non modifica quello dell’altro account |

I report si aprono con `npm run test:render:report`; i passaggi hanno nomi
leggibili e i fallimenti conservano screenshot, video e trace. In CI vengono
caricati nell’artifact `render-gui-report`.

## Percorsi GUI sul Worker

La suite `tests/browser/journeys.spec.ts` esegue ciascuna storia su desktop
1366×900, tablet 820×1180 e mobile 390×844: **18 simulazioni complete**.
I test fanno clic, compilano campi e dialogano con la guida attraverso il browser.
Ogni passaggio contiene verifiche del risultato visibile o dei dati inviati.

| Scenario | Interazione dell’utente | Risultato verificato |
| --- | --- | --- |
| 1. Turista senza account | Ingresso senza posizione → proposte Roma → messaggio alla guida → quattro domande → dettaglio tappa e Tripadvisor → navigazione → tentativo di salvataggio | Percorso coerente con cultura, due ore, budget basso e ritmo tranquillo; numero di pin corretto; navigazione dalla partenza Roma; invito ad accedere per salvare |
| 2. Viaggio gastronomico | Login → modifica nome e preferenza → pianificazione del 12 ottobre → questionario gastronomico → salvataggio → ricaricamento → nuova sessione → apertura e navigazione → eliminazione → logout | Profilo, data e percorso persistono nel database e sono disponibili alla stessa identità in un altro contesto browser; eliminazione persistente e uscita dal profilo |
| 3. Passeggiata live con AI | Posizione consentita → login → due turni di conversazione → percorso Pantheon/Navona → pin e recensione → salvataggio → ricaricamento → navigazione | La prima risposta chiede chiarimenti; la seconda crea due tappe ordinate; il contesto completo della conversazione e la posizione sono inviati; la partenza originale resta nel viaggio salvato |
| 4. Viaggio a Firenze | Login → città errata → correzione → pianificazione del 14 ottobre → questionario → salvataggio → nuovo ingresso a Roma → riapertura Firenze → navigazione | L’errore non cancella la città attuale; il viaggio recuperato mantiene Firenze, data, tappe e coordinate della partenza |
| 5. Guasti e riprova | Login → errore AI → reinvio → routing indisponibile → consultazione tappa → errore di salvataggio → riprova → errore di eliminazione → riprova e ricaricamento | Il messaggio e il percorso restano disponibili; il tracciato mostra il collegamento indicativo; salvataggio ed eliminazione diventano persistenti dopo la riprova riuscita |
| 6. Due account | Giulia salva un viaggio per il 9 ottobre → Paolo accede in un contesto distinto → salva lo stesso ID per il 10 ottobre → Giulia elimina il suo viaggio → Paolo riapre il proprio | Nessun viaggio dell’altra identità appare; date separate per lo stesso ID; eliminare il viaggio di Giulia lascia quello di Paolo disponibile |

## Eseguire e guardare la simulazione

Dalla cartella `site`, con i requisiti del [README](README.md):

```sh
npm run test:journeys
npm run test:report
```

Per seguire solo mobile, aggiungere `-- --project=mobile`. Nel report HTML
aprire un caso per vedere i passaggi, gli screenshot allegati, il video e il
trace interattivo. I video delle sessioni aggiuntive sono allegati al caso
originale. `npm test` include queste storie insieme ai test del codice, delle
API, di accessibilità e di confronto grafico.

## Cosa è reale e cosa è simulato

L’interfaccia e il Worker sono quelli del build di produzione. Sessione, profilo,
salvataggio, lettura ed eliminazione usano i veri endpoint e un database D1
temporaneo. Ogni test genera identità uniche; i test di secondo dispositivo
riutilizzano intenzionalmente la stessa identità in un contesto browser nuovo.

Il provider di login viene sostituito da un ritorno controllato che inserisce
gli header d’identità del test solo nelle richieste al Worker locale. Non si
verifica il login esterno ChatGPT. Le risposte AI e Tripadvisor, la ricerca di
Firenze e il routing sono dati simulati; Google Maps viene aperto in una nuova
scheda intercettata localmente. Si controlla il flusso dell’app e il contenuto
della richiesta di navigazione, senza contattare servizi esterni o usare chiavi.

I dispositivi sono emulati in Chromium. L’esito dell’ultima esecuzione completa
è in [VERIFICATION.md](VERIFICATION.md); i dettagli e gli allegati sono nel
report locale `playwright-report/index.html`.
