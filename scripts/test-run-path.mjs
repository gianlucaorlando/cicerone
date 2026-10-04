import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Shared by Playwright, its child server and the final cleanup hook.
process.env.CICERONE_TEST_RUN_ID ||= randomUUID();
export const runDirectory = join(fileURLToPath(new URL('../', import.meta.url)), '.sites-runtime', `tests-${process.env.CICERONE_TEST_RUN_ID}`);
