'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { providerNames, socialProviders, type SocialProvider } from '@/lib/social-providers';
import './accesso.css';

function ProviderIcon({ provider }: { provider: SocialProvider }) {
  if (provider === 'google') return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.04.96-3.38.96-2.6 0-4.81-1.76-5.6-4.12H3.05v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.92a6 6 0 0 1 0-3.84V7.49H3.05a10 10 0 0 0 0 9.02l3.35-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.35 2.59A5.99 5.99 0 0 1 12 5.96Z"/></svg>;
  if (provider === 'apple') return <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M17.05 12.54c.02 3.18 2.79 4.24 2.82 4.25-.02.07-.44 1.51-1.46 2.99-.88 1.28-1.8 2.55-3.23 2.58-1.4.03-1.85-.83-3.45-.83s-2.1.8-3.42.86c-1.38.05-2.43-1.38-3.31-2.65-1.8-2.6-3.18-7.35-1.33-10.56.92-1.59 2.56-2.6 4.34-2.63 1.35-.03 2.63.92 3.46.92.83 0 2.39-1.14 4.03-.97.69.03 2.62.28 3.86 2.1-.1.06-2.3 1.34-2.28 3.94ZM14.4 4.75c.74-.9 1.24-2.14 1.1-3.38-1.07.04-2.37.71-3.14 1.61-.69.8-1.29 2.07-1.13 3.29 1.2.09 2.43-.61 3.17-1.52Z"/></svg>;
  if (provider === 'facebook') return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#0866ff"/><path fill="white" d="M13.6 22v-8.2h2.8l.4-3.2h-3.2v-2c0-.9.3-1.5 1.6-1.5H17V4.2a22 22 0 0 0-2.5-.2c-2.5 0-4.2 1.5-4.2 4.3v2.4H7.5v3.2h2.8V22Z"/></svg>;
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg>;
}

export default function LoginForm({ enabledProviders, initialError }: { enabledProviders: SocialProvider[]; initialError: string }) {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (register && password !== confirmation) { setError('Le password non coincidono.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: register ? 'register' : 'login', username, password, ...(register && name.trim() ? { name: name.trim() } : {}) }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Accesso non riuscito. Riprova.');
      router.replace('/'); router.refresh();
    } catch (error) { setError(error instanceof Error ? error.message : 'Accesso non riuscito. Riprova.'); }
    finally { setBusy(false); }
  }

  return <main className="login-page"><section className="login-card" aria-labelledby="login-title">
    <Link className="login-brand" href="/" aria-label="Cicerone, scopri la città">cicerone<span>.</span></Link>
    <div className="eyebrow">LE TUE PROSSIME AVVENTURE</div>
    <h1 id="login-title">{register ? 'Il tuo prossimo viaggio inizia qui.' : 'Bentornato, esploratore.'}</h1>
    <p>{register ? 'Crea un account per conservare i tuoi itinerari.' : 'Accedi per ritrovare i tuoi percorsi, su tutti i tuoi dispositivi.'}</p>
    <div className="social-logins" aria-label="Accesso con un altro account">
      {socialProviders.map(provider => enabledProviders.includes(provider)
        ? <a key={provider} className={`social-login ${provider}`} href={`/api/auth/${provider}`}><ProviderIcon provider={provider}/>Continua con {providerNames[provider]}</a>
        : <button key={provider} className={`social-login ${provider}`} type="button" disabled><ProviderIcon provider={provider}/><span>Continua con {providerNames[provider]}</span><small>Presto</small></button>)}
    </div>
    <small className="social-note">Instagram è disponibile solo per account Business o Creator.</small>
    <p className="login-privacy">Usiamo i dati di accesso per il tuo account e i tuoi itinerari. <Link href="/privacy">Privacy</Link> · <Link href="/termini">Condizioni d’uso</Link></p>
    <div className="login-divider"><span>oppure usa il tuo username</span></div>
    {error && <p className="login-error" role="alert">{error}</p>}
    <form onSubmit={submit}>
      {register && <label>Come ti chiami? <span>(facoltativo)</span><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={80}/></label>}
      <label>Username<input autoComplete="username" autoCapitalize="none" spellCheck={false} value={username}
        onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_.\-]+" aria-describedby={register ? 'username-help' : undefined}/></label>
      {register && <small id="username-help">Da 3 a 32 caratteri: lettere, numeri, punto, trattino o underscore.</small>}
      <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password}
        onChange={e => setPassword(e.target.value)} required minLength={register ? 12 : 1} maxLength={128} aria-describedby={register ? 'password-help' : undefined}/></label>
      {register && <><small id="password-help">Usa almeno 12 caratteri.</small><label>Conferma password<input type="password" autoComplete="new-password" value={confirmation}
        onChange={e => setConfirmation(e.target.value)} required maxLength={128}/></label></>}
      <button className="primary full-width" disabled={busy} type="submit">{busy ? 'Un momento…' : register ? 'Crea account' : 'Accedi'}</button>
    </form>
    <button className="login-switch" type="button" disabled={busy} onClick={() => { setRegister(!register); setError(''); setPassword(''); setConfirmation(''); }}>
      {register ? 'Hai già un account? Accedi' : 'Non hai un account? Registrati'}
    </button>
    <Link className="login-back" href="/">Torna a esplorare</Link>
  </section></main>;
}
