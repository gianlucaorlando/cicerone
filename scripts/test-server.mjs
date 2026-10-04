import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDirectory } from './test-run-path.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const runtime = join(root, '.sites-runtime');
mkdirSync(runtime, { recursive: true });
mkdirSync(runDirectory);
const env = { ...process.env, SITES_RUNTIME_ROOT: runDirectory, OPENAI_API_KEY: '', TRIPADVISOR_API_KEY: '' };
const wrangler = join(root, 'node_modules/wrangler/bin/wrangler.js');
const preload = join(root, 'scripts/sites-env.mjs');
let child;
let stopping = false;
function stop(signal = 'SIGTERM') { stopping = true; child?.kill(signal); }
process.on('SIGTERM', () => stop());
process.on('SIGINT', () => stop('SIGINT'));
process.on('exit', () => rmSync(runDirectory, { recursive: true, force: true }));

async function run(args) {
  child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  const code = await new Promise((res, rej) => { child.once('error', rej); child.once('exit', code => res(code)); });
  if (stopping) process.exit(0);
  if (code !== 0) throw new Error(`Test server command failed (${code}).`);
}

// Test the production build, with an isolated local DB and explicitly empty keys.
await run([join(root, 'scripts/run-framework.mjs'), 'build']);
const distDirectory = join(root, 'dist/server');
const config = JSON.parse(readFileSync(join(distDirectory, 'wrangler.json'), 'utf8'));
config.main = resolve(distDirectory, config.main);
config.assets.directory = resolve(distDirectory, config.assets.directory);
config.vars = { ...config.vars, OPENAI_API_KEY: '', TRIPADVISOR_API_KEY: '' };
const configPath = join(runDirectory, 'wrangler.json');
const envPath = join(runDirectory, '.env');
writeFileSync(configPath, JSON.stringify(config));
writeFileSync(envPath, 'OPENAI_API_KEY=\nTRIPADVISOR_API_KEY=\n');
const state = join(runDirectory, 'database');
for (const migration of readdirSync(join(root, 'drizzle')).filter(name => name.endsWith('.sql')).sort()) {
  await run(['--import', preload, wrangler, 'd1', 'execute', 'DB', '--local', '--config', configPath, '--env-file', envPath, '--persist-to', state, '--file', join(root, 'drizzle', migration)]);
}
await run(['--import', preload, wrangler, 'dev', '--config', configPath, '--env-file', envPath,
  '--local', '--persist-to', state, '--ip', '127.0.0.1', '--port', '5180', '--inspector-port', '0', '--log-level', 'warn', '--no-show-interactive-dev-session']);
