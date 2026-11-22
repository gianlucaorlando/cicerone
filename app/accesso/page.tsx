'use client';
import { useState, type FormEvent } from 'react';
import './accesso.css';

export default function Login() {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (register && password !== confirmation) { setError('Le password non coincidono.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: register ? 'register' : 'login', username, password, ...(register && name.trim() ? { name: name.trim() } : {}) }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Accesso non riuscito. Riprova.');
      window.location.assign('/');
    } catch (error) { setError(error instanceof Error ? error.message : 'Accesso non riuscito. Riprova.'); }
    finally { setBusy(false); }
  }

  return <main className="login-page"><section className="login-card" aria-labelledby="login-title">
    <a className="login-brand" href="/" aria-label="Cicerone, scopri la città">cicerone<span>.</span></a>
    <div className="eyebrow">LE TUE PROSSIME AVVENTURE</div>
    <h1 id="login-title">{register ? 'Il tuo prossimo viaggio inizia qui.' : 'Bentornato, esploratore.'}</h1>
    <p>{register ? 'Crea un account per conservare i tuoi itinerari.' : 'Accedi per ritrovare i tuoi percorsi, su tutti i tuoi dispositivi.'}</p>
    <form onSubmit={submit}>
      {register && <label>Come ti chiami? <span>(facoltativo)</span><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={80}/></label>}
      <label>Username<input autoComplete="username" autoCapitalize="none" spellCheck={false} value={username}
        onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_.\-]+" aria-describedby={register ? 'username-help' : undefined}/></label>
      {register && <small id="username-help">Da 3 a 32 caratteri: lettere, numeri, punto, trattino o underscore.</small>}
      <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password}
        onChange={e => setPassword(e.target.value)} required minLength={register ? 12 : 1} maxLength={128} aria-describedby={register ? 'password-help' : undefined}/></label>
      {register && <><small id="password-help">Usa almeno 12 caratteri.</small><label>Conferma password<input type="password" autoComplete="new-password" value={confirmation}
        onChange={e => setConfirmation(e.target.value)} required maxLength={128}/></label></>}
      {error && <p className="login-error" role="alert">{error}</p>}
      <button className="primary full-width" disabled={busy} type="submit">{busy ? 'Un momento…' : register ? 'Crea account' : 'Accedi'}</button>
    </form>
    <button className="login-switch" type="button" disabled={busy} onClick={() => { setRegister(!register); setError(''); setPassword(''); setConfirmation(''); }}>
      {register ? 'Hai già un account? Accedi' : 'Non hai un account? Registrati'}
    </button>
    <a className="login-back" href="/">Torna a esplorare</a>
  </section></main>;
}
