import { enabledSocialProviders } from '@/lib/social-auth';
import LoginForm from './login-form';

export const dynamic = 'force-dynamic';
const messages: Record<string, string> = {
  unavailable: 'Questo accesso non è ancora disponibile. Puoi usare username e password.',
  cancelled: 'Accesso annullato. Puoi riprovare quando vuoi.',
  expired: 'La richiesta di accesso è scaduta. Riprova dal pulsante qui sotto.',
  busy: 'Troppi tentativi di accesso. Riprova tra qualche minuto.',
  failed: 'Non è stato possibile completare l’accesso. Riprova oppure usa username e password.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ social_error?: string }> }) {
  const { social_error } = await searchParams;
  return <LoginForm enabledProviders={enabledSocialProviders()} initialError={social_error ? Object.hasOwn(messages, social_error) ? messages[social_error] : messages.failed : ''}/>;
}
