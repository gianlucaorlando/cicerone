import { getDatabase } from './sqlite';

export const env = {
  CICERONE_RUNTIME: 'render',
  get PUBLIC_ORIGIN() { return process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL; },
  get DB() { return getDatabase() as unknown as D1Database; },
  get OPENAI_API_KEY() { return process.env.OPENAI_API_KEY; },
  get OPENAI_MODEL() { return process.env.OPENAI_MODEL; },
  get TRIPADVISOR_API_KEY() { return process.env.TRIPADVISOR_API_KEY; },
};
