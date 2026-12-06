import { getDatabase } from './sqlite';

export const env = {
  CICERONE_RUNTIME: 'render',
  get PUBLIC_ORIGIN() { return process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL; },
  get DB() { return getDatabase() as unknown as D1Database; },
  get OPENAI_API_KEY() { return process.env.OPENAI_API_KEY; },
  get OPENAI_MODEL() { return process.env.OPENAI_MODEL; },
  get TRIPADVISOR_API_KEY() { return process.env.TRIPADVISOR_API_KEY; },
  get GOOGLE_CLIENT_ID() { return process.env.GOOGLE_CLIENT_ID; },
  get GOOGLE_CLIENT_SECRET() { return process.env.GOOGLE_CLIENT_SECRET; },
  get APPLE_CLIENT_ID() { return process.env.APPLE_CLIENT_ID; },
  get APPLE_TEAM_ID() { return process.env.APPLE_TEAM_ID; },
  get APPLE_KEY_ID() { return process.env.APPLE_KEY_ID; },
  get APPLE_PRIVATE_KEY() { return process.env.APPLE_PRIVATE_KEY; },
  get FACEBOOK_CLIENT_ID() { return process.env.FACEBOOK_CLIENT_ID; },
  get FACEBOOK_CLIENT_SECRET() { return process.env.FACEBOOK_CLIENT_SECRET; },
  get INSTAGRAM_CLIENT_ID() { return process.env.INSTAGRAM_CLIENT_ID; },
  get INSTAGRAM_CLIENT_SECRET() { return process.env.INSTAGRAM_CLIENT_SECRET; },
};
