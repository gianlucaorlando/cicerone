import { finishSocialLogin, socialProvider } from '@/lib/social-auth';

async function callback(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = socialProvider((await params).provider);
  if (!provider) return new Response(null, { status: 404 });
  return finishSocialLogin(request, provider);
}
export { callback as GET, callback as POST };
