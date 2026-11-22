import { rmSync } from 'node:fs';
import { dirname } from 'node:path';

export default function teardown() {
  const path = process.env.CICERONE_RENDER_TEST_DB;
  if (path && dirname(path).includes('render-test-')) rmSync(dirname(path), { recursive: true, force: true });
}
