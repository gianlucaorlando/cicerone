// Sites provides these bindings. Next.js resolves this module to the Node
// implementation in server/render-runtime.ts instead.
import { env as bindings } from 'cloudflare:workers';

export const env = bindings as Cloudflare.Env & {
  CICERONE_RUNTIME?: 'render'; PUBLIC_ORIGIN?: string;
};
