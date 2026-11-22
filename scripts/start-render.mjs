import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// Run Next in this process so it receives Render's shutdown signals directly.
process.argv = [process.execPath, require.resolve('next/dist/bin/next'),
  'start', '--hostname', '0.0.0.0', '--port', process.env.PORT || '3000'];
await import('next/dist/bin/next');
