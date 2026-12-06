import type { Metadata } from 'next';
import Link from 'next/link';
import { siteContact } from '@/lib/site-info';
import '../informazioni.css';

export const metadata: Metadata = { title: 'Condizioni d’uso · Cicerone' };
export default function Terms() {
  return <main className="information-page"><article className="information-card">
    <Link href="/" className="information-brand" aria-label="Cicerone, scopri la città">cicerone<span>.</span></Link>
    <h1>Condizioni d’uso</h1><p className="information-date">Aggiornate il 6 dicembre 2026</p>
    <h2>Il servizio</h2><p>Cicerone, gestito da {siteContact.name}, offre strumenti per esplorare città e preparare itinerari turistici. La consultazione della mappa è disponibile senza account; l’account consente di salvare percorsi e utilizzare le funzioni riservate. Per assistenza: <a href={`mailto:${siteContact.email}`}>{siteContact.email}</a>.</p>
    <h2>Account e utilizzo</h2><p>Usa un account tuo, proteggi le credenziali e condividi soltanto informazioni che sei autorizzato a utilizzare. Non tentare di accedere ai dati di altri utenti, aggirare i limiti o compromettere il servizio. Account username/password e account dei diversi provider restano distinti, salvo un futuro collegamento esplicito.</p>
    <h2>Itinerari e guida AI</h2><p>Percorsi, durate, distanze e budget sono indicazioni orientative. I luoghi e le risposte AI possono contenere errori o non essere aggiornati. Verifica presso i luoghi orari, accessibilità, allergeni, prezzi, prenotazioni e condizioni di sicurezza. Cicerone non effettua prenotazioni. La navigazione esterna è fornita dal servizio che scegli di aprire.</p>
    <h2>Disponibilità</h2><p>La disponibilità dipende anche da fornitori di mappe, autenticazione, routing e AI. Possono verificarsi interruzioni o limiti temporanei. Gli eventuali limiti di utilizzo vengono indicati nell’interfaccia. Eventuali servizi a pagamento richiederebbero condizioni e informazioni specifiche prima dell’acquisto.</p>
    <h2>Dati e contatti</h2><p>L’<Link href="/privacy">informativa privacy</Link> descrive i dati trattati e come esercitare i tuoi diritti. Puoi richiedere la cancellazione dell’account scrivendo al contatto indicato. Restano salvi i diritti inderogabili previsti dalla normativa applicabile.</p>
    <nav className="information-nav" aria-label="Informazioni su Cicerone"><Link href="/">Torna a esplorare</Link><Link href="/privacy">Privacy</Link><Link href="/accesso">Accedi</Link></nav>
  </article></main>;
}
