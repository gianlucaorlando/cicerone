import { rmSync } from 'node:fs';
import { runDirectory } from '../scripts/test-run-path.mjs';

export default function cleanup() {
  // Playwright may force-kill its server, bypassing Node's exit callbacks.
  rmSync(runDirectory, { recursive: true, force: true });
}
