import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const source = resolve(process.env.SQLITE_PATH || '.local/cicerone.sqlite');
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || destination === source) throw new Error('Provide a backup path different from the running database.');
mkdirSync(dirname(destination), { recursive: true });
const database = new DatabaseSync(source, { readOnly: true });
try { await backup(database, destination); }
finally { database.close(); }
const restored = new DatabaseSync(destination, { readOnly: true });
try {
  const check = restored.prepare('PRAGMA integrity_check').get();
  if (check.integrity_check !== 'ok') throw new Error('Backup integrity check failed');
} finally { restored.close(); }
console.log('SQLite backup created and verified.');
