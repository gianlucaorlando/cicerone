# Esito verificato — 4 ottobre 2026

Eseguito `npm test` sul build di produzione locale, con aggiornamento automatico
degli screenshot disabilitato.

| Verifica | Esito |
| --- | --- |
| TypeScript, applicazione e suite | Passato |
| Vitest: 4 file, 68 casi | 68 superati |
| Flussi e accessibilità: 16 casi × 3 dimensioni | 48 superati |
| API Worker e D1 temporaneo | 6 superati |
| Confronti grafici: 6 schermate × 3 dimensioni | 18 superati |
| Totale casi automatizzati | **140 superati, 0 falliti, 0 saltati** |

Ambiente: macOS arm64, Node 24.19.0, Vitest 5.0.3, Playwright 1.63.0,
Chromium 153.0.8010.12. Il gruppo browser/API ha richiesto circa 30 secondi.
I 18 screenshot sono stati controllati visivamente prima del confronto finale.
La pulizia dello stato D1 temporaneo è stata verificata al termine.

Problemi rilevati e corretti:

- Contrasto di testi secondari e pulsanti sullo sfondo chiaro.
- Apertura dei pin con Invio/Spazio e ritorno del focus alla chiusura del dettaglio.
- Centratura delle finestre di dettaglio e profilo.
- Sovrapposizione dei controlli mobile al riepilogo e alle tappe.
- Inquadratura della mappa durante i cambi di vista e rispetto del movimento ridotto.

Il report dettagliato dell’esecuzione è in `playwright-report/index.html`;
avviarlo con `npm run test:report`. Le prove AI/Tripadvisor usano servizi simulati,
senza chiavi reali. I limiti e le istruzioni per ripetere i test sono nel [README](README.md).
