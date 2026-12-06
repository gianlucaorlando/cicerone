import { beginSocialLogin, socialError, socialProvider } from '@/lib/social-auth';

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = socialProvider((await params).provider);
  if (!provider) return new Response(null, { status: 404 });
  try { return await beginSocialLogin(request, provider); }
  catch { return socialError(request, 'failed'); }
}
