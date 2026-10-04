import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'Cicerone · La città, al tuo ritmo',description:'Scopri itinerari turistici e gastronomici, esplora la mappa e crea il tuo percorso personale. Parti da dove sei o pianifica il prossimo viaggio.',icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="it"><body>{children}</body></html>;}
