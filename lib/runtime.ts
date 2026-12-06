// Sites provides these bindings. Next.js resolves this module to the Node
// implementation in server/render-runtime.ts instead.
import { env as bindings } from 'cloudflare:workers';

export const env = bindings as Cloudflare.Env & {
  CICERONE_RUNTIME?: 'render'; PUBLIC_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string;
  APPLE_CLIENT_ID?: string; APPLE_TEAM_ID?: string; APPLE_KEY_ID?: string; APPLE_PRIVATE_KEY?: string;
  FACEBOOK_CLIENT_ID?: string; FACEBOOK_CLIENT_SECRET?: string;
  INSTAGRAM_CLIENT_ID?: string; INSTAGRAM_CLIENT_SECRET?: string;
};
