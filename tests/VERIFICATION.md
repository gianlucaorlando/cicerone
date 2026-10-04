# Esito verificato — 4 ottobre 2026

Eseguito `npm test` sul build di produzione locale, con aggiornamento automatico
degli screenshot disabilitato.

| Verifica | Esito |
| --- | --- |
| TypeScript, applicazione e suite | Passato |
| Vitest: 5 file, 83 casi | 83 superati |
| Flussi e accessibilità: 16 casi × 3 dimensioni | 48 superati |
| API Worker e D1 temporaneo | 7 superati |
| Risultati sulla mappa: 7 casi × 3 dimensioni | 21 superati |
| Confronti grafici: 7 schermate × 3 dimensioni | 21 superati |
| Interazioni complete: 6 storie × 3 dimensioni | 18 superati |
| Totale casi automatizzati | **198 superati, 0 falliti, 0 saltati** |

Ambiente: macOS arm64, Node 24.19.0, Vitest 5.0.3, Playwright 1.63.0,
Chromium 153.0.8010.12. Il gruppo browser/API ha richiesto circa 2,8 minuti,
con 115 casi passati e nessun caso instabile.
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
provider. Il confronto grafico include la lista con 15 risultati simulati dopo
l’allargamento. La prova manuale nell’anteprima locale ha confermato pin, lista
e conteggio sincronizzati, con 65 luoghi effettivi dopo una risposta del servizio
OpenStreetMap. È stato verificato anche il fallback durante un errore temporaneo.

Problemi rilevati e corretti:

- Contrasto di testi secondari e pulsanti sullo sfondo chiaro.
- Apertura dei pin con Invio/Spazio e ritorno del focus alla chiusura del dettaglio.
- Centratura delle finestre di dettaglio e profilo.
- Sovrapposizione dei controlli mobile al riepilogo e alle tappe.
- Inquadratura della mappa durante i cambi di vista e rispetto del movimento ridotto.

Il report dettagliato dell’esecuzione è in `playwright-report/index.html`;
avviarlo con `npm run test:report`. Le prove AI/Tripadvisor usano servizi simulati,
senza chiavi reali. I limiti e le istruzioni per ripetere i test sono nel [README](README.md).
