import type { Metadata } from 'next';
import Link from 'next/link';
import { siteContact } from '@/lib/site-info';
import '../informazioni.css';

export const metadata: Metadata = { title: 'Privacy · Cicerone', description: 'Come Cicerone utilizza i dati di accesso, i percorsi e le informazioni condivise con la guida.' };

export default function Privacy() {
  return <main className="information-page"><article className="information-card">
    <Link href="/" className="information-brand" aria-label="Cicerone, scopri la città">cicerone<span>.</span></Link>
    <h1>Informativa privacy</h1><p className="information-date">Aggiornata il 6 dicembre 2026</p>
    <p>Cicerone aiuta a esplorare città e creare itinerari. Questa informativa descrive i dati trattati dal sito e dai provider di accesso disponibili. Un provider può essere usato soltanto quando il relativo pulsante è attivo.</p>
    <h2>Chi gestisce i dati</h2>
    <p>Il titolare del trattamento è {siteContact.name}. Per domande, richieste sui tuoi dati o cancellazione dell’account puoi scrivere a <a href={`mailto:${siteContact.email}`}>{siteContact.email}</a>.</p>
    <h2>Dati dell’account e accesso con Google</h2>
    <p>Se scegli Google, Cicerone richiede soltanto il tuo identificativo Google, il nome e l’indirizzo email. Servono per creare il profilo e ritrovare lo stesso account agli accessi successivi. La password Google viene inserita esclusivamente su Google e non viene ricevuta da Cicerone.</p>
    <p>Cicerone non richiede accesso a Gmail, contatti, Drive o calendario. I token ricevuti da Google vengono usati durante l’accesso e non vengono conservati nel database. L’identificativo del provider, il nome e l’email verificata sono conservati con l’account. Non vengono collegati automaticamente account di provider diversi tramite l’email.</p>
    <h2>Apple, Facebook e Instagram</h2>
    <p>Quando disponibile, l’accesso Apple utilizza l’identificativo dell’account, il nome condiviso e l’email verificata. Se scegli “Nascondi la mia email”, Cicerone riceve l’indirizzo relay fornito da Apple. L’accesso Facebook richiede soltanto il profilo pubblico: Cicerone usa l’identificativo specifico dell’app e il nome, senza richiedere email, amici, pagine o contenuti.</p>
    <p>L’accesso Instagram è limitato agli account professionali Business o Creator. Cicerone richiede il permesso di base per leggere l’identificativo del profilo e il nome pubblico o username, usati per creare e riconoscere l’account. Non richiede permessi per pubblicare, gestire commenti o leggere messaggi. I token di questi provider vengono usati durante l’accesso e non vengono conservati nel database; le password dei provider non vengono ricevute da Cicerone.</p>
    <p>Puoi anche registrarti con username e password: la password viene conservata come derivazione crittografica con un sale casuale. Il profilo contiene il nome scelto e l’interesse preferito; i percorsi salvati contengono le tappe, l’eventuale data e il punto di partenza selezionato.</p>
    <h2>Finalità e basi del trattamento</h2>
    <p>Account, sessioni, profilo e itinerari sono trattati per fornire le funzioni che richiedi. I controlli contro abusi e accessi non autorizzati rispondono all’interesse legittimo di proteggere il servizio. La posizione del dispositivo viene richiesta soltanto quando scegli di usarla e il browser ti chiede il permesso. Puoi negarlo e selezionare una città manualmente.</p>
    <h2>Guida AI e servizi esterni</h2>
    <ul>
      <li><strong>Google:</strong> gestisce l’autenticazione se premi “Continua con Google”, secondo la propria <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">informativa privacy</a>.</li>
      <li><strong>Apple e Meta:</strong> quando scegli un loro accesso attivo, gestiscono l’autenticazione secondo le informative di <a href="https://www.apple.com/it/legal/privacy/" target="_blank" rel="noreferrer">Apple</a> e <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noreferrer">Meta</a>. Ricevono le informazioni necessarie al collegamento con Cicerone e ai loro controlli di sicurezza.</li>
      <li><strong>Render:</strong> ospita il sito e il database del servizio in Frankfurt. Le richieste al sito comportano il trattamento dei dati tecnici di connessione, come indirizzo IP e informazioni del browser, da parte dell’infrastruttura.</li>
      <li><strong>OpenAI:</strong> quando invii un messaggio alla guida AI, riceve il testo della conversazione, la città, i luoghi proposti, le preferenze, l’eventuale data e il punto di partenza. Cicerone non include in queste richieste il tuo identificativo Google o la tua email. Il testo che scrivi può comunque contenere dati personali: condividi solo ciò che è necessario. Le conversazioni non sono salvate nel database di Cicerone; la richiesta API usa l’opzione di non conservazione della risposta. Restano applicabili le condizioni del fornitore e gli eventuali log di sicurezza.</li>
      <li><strong>Mappe e luoghi:</strong> OpenStreetMap fornisce le immagini cartografiche; Photon, Overpass e OSRM ricevono le ricerche, l’area inquadrata o le coordinate necessarie a trovare città, luoghi e percorsi. Se usi la posizione, queste richieste possono includerla. I collegamenti esterni a Google Maps e Tripadvisor aprono servizi con proprie informative. Quando configurata, l’integrazione Tripadvisor usa nome e coordinate del luogo per cercare le recensioni.</li>
    </ul>
    <p>I fornitori possono trattare dati anche al di fuori dello Spazio economico europeo secondo le proprie condizioni e garanzie di trasferimento. I dati ricevuti dai provider di accesso vengono usati per autenticazione e profilo, non per pubblicità, vendita di dati o addestramento di modelli da parte di Cicerone.</p>
    <h2>Cookie e conservazione</h2>
    <p>Il cookie tecnico di sessione dura fino a 30 giorni e viene revocato quando esci dal profilo. I cookie temporanei di accesso social durano fino a dieci minuti. Il database conserva il digest del token di sessione, gli stati temporanei di autenticazione e contatori per limitare tentativi di accesso e uso giornaliero della guida AI. Cicerone non imposta cookie pubblicitari o di analisi del traffico.</p>
    <p>I dati dell’account, le preferenze e i percorsi restano disponibili finché mantieni l’account o ne richiedi la cancellazione. Le sessioni scadute e gli stati di accesso vengono eliminati nelle successive operazioni di autenticazione. La conservazione dei log tecnici dei fornitori segue le loro condizioni.</p>
    <h2>Le tue scelte e i tuoi diritti</h2>
    <p>Puoi modificare nome e preferenze dal profilo, eliminare gli itinerari salvati, uscire dall’account e revocare il permesso di posizione nelle impostazioni del browser. Puoi inoltre revocare l’accesso Google dalle <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">connessioni del tuo Account Google</a>; la revoca non elimina da sola i dati già presenti in Cicerone.</p>
    <p>Scrivendo al contatto indicato puoi chiedere accesso, rettifica, cancellazione e, nei casi previsti, portabilità, limitazione od opposizione al trattamento. Puoi presentare un reclamo al <a href="https://www.garanteprivacy.it/" target="_blank" rel="noreferrer">Garante per la protezione dei dati personali</a>. Per richieste riguardanti un account verificheremo l’identità del richiedente prima di intervenire.</p>
    <p>Per eliminare l’account o i dati ricevuti da Google, Apple, Facebook o Instagram, segui le <Link href="/eliminazione-dati">istruzioni per la cancellazione dei dati</Link>. La richiesta viene gestita dal titolare e non richiede di comunicare password o codici di accesso.</p>
    <nav className="information-nav" aria-label="Informazioni su Cicerone"><Link href="/">Torna a esplorare</Link><Link href="/accesso">Accedi</Link><Link href="/termini">Condizioni d’uso</Link><Link href="/eliminazione-dati">Cancellazione dati</Link></nav>
  </article></main>;
}
