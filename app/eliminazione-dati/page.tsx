import type { Metadata } from 'next';
import Link from 'next/link';
import { siteContact } from '@/lib/site-info';
import '../informazioni.css';

export const metadata: Metadata = {
  title: 'Cancellazione dati · Cicerone',
  description: 'Come richiedere la cancellazione dei dati e dell’account Cicerone, compresi i dati di accesso ricevuti dai provider social.',
};

export default function DataDeletion() {
  return <main className="information-page"><article className="information-card">
    <Link href="/" className="information-brand" aria-label="Cicerone, scopri la città">cicerone<span>.</span></Link>
    <h1>Cancellazione dei dati</h1><p className="information-date">Aggiornata il 6 dicembre 2026</p>
    <p>Puoi chiedere a {siteContact.name}, gestore di Cicerone, la cancellazione dell’account e dei dati associati, inclusi quelli ricevuti tramite Google, Apple, Facebook o Instagram.</p>
    <h2>Come inviare la richiesta</h2>
    <p>Scrivi a <a href={`mailto:${siteContact.email}?subject=${encodeURIComponent('Cicerone — richiesta cancellazione dati')}`}>{siteContact.email}</a> con oggetto “Cicerone — richiesta cancellazione dati”. Indica il provider usato per accedere e l’email, lo username o il nome del profilo Cicerone da identificare. Se puoi, scrivi dall’indirizzo collegato all’account.</p>
    <p>Non inviare password, token o codici di verifica. Prima di intervenire potremo chiederti una conferma dell’identità sufficiente a evitare la cancellazione dei dati di altre persone. La richiesta è gestita dal titolare: aprire questa pagina non cancella automaticamente l’account.</p>
    <h2>Quali dati riguarda</h2>
    <p>La richiesta può riguardare l’intero account Cicerone: identificativo del provider, nome ed eventuale email conservati, preferenze, itinerari salvati, sessioni e contatori associati. Eventuali obblighi di conservazione applicabili saranno comunicati nella risposta. La cancellazione da Cicerone non elimina il tuo account presso Google, Apple, Facebook o Instagram.</p>
    <h2>Revocare il collegamento al provider</h2>
    <p>Puoi anche rimuovere Cicerone dalla sezione dedicata ad app e siti web nelle impostazioni Facebook o Instagram, dalle connessioni del tuo Account Google, oppure dalla sezione “Accedi con Apple” del tuo Apple Account. La sola revoca del collegamento non elimina i dati già presenti in Cicerone: per questo invia anche la richiesta indicata sopra.</p>
    <p>Puoi eliminare singoli itinerari dalla sezione “I miei itinerari” e aggiornare nome e preferenze dal profilo, senza richiedere la cancellazione dell’account.</p>
    <nav className="information-nav" aria-label="Informazioni su Cicerone"><Link href="/privacy">Informativa privacy</Link><Link href="/termini">Condizioni d’uso</Link><Link href="/">Torna a esplorare</Link></nav>
  </article></main>;
}
