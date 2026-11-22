import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

class SqliteStatement {
  constructor(readonly database: DatabaseSync, readonly query: string, readonly values: SQLInputValue[] = []) {}
  bind(...values: SQLInputValue[]) { return new SqliteStatement(this.database, this.query, values); }
  async first<T = Record<string, unknown>>() {
    return (this.database.prepare(this.query).get(...this.values) ?? null) as T | null;
  }
  async all<T = Record<string, unknown>>() {
    return { results: this.database.prepare(this.query).all(...this.values) as T[] };
  }
  async run() { this.database.prepare(this.query).run(...this.values); return { success: true }; }
}

export class SqliteDatabase {
  readonly connection: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.connection = new DatabaseSync(path);
    this.connection.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate() {
    const sql = this.connection;
    sql.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY NOT NULL)');
    for (const folder of ['drizzle', 'server/migrations']) {
      const directory = join(process.cwd(), folder);
      for (const name of readdirSync(directory).filter(name => /^\d+.*\.sql$/.test(name)).sort()) {
      const migration = `${folder}/${name}`;
      if (sql.prepare('SELECT name FROM _migrations WHERE name = ?').get(migration)) continue;
      sql.exec('BEGIN IMMEDIATE');
      try {
        sql.exec(readFileSync(join(directory, name), 'utf8'));
        sql.prepare('INSERT INTO _migrations (name) VALUES (?)').run(migration);
        sql.exec('COMMIT');
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    }
    }
  }

  prepare(query: string) { return new SqliteStatement(this.connection, query); }

  async batch(statements: SqliteStatement[]) {
    // Keep the whole transaction synchronous so concurrent requests cannot
    // interleave between deleting and replacing an itinerary.
    this.connection.exec('BEGIN IMMEDIATE');
    try {
      for (const statement of statements) {
        if (statement.database !== this.connection) throw new Error('Foreign database in batch');
        this.connection.prepare(statement.query).run(...statement.values);
      }
      this.connection.exec('COMMIT');
      return statements.map(() => ({ success: true }));
    } catch (error) {
      this.connection.exec('ROLLBACK');
      throw error;
    }
  }
}

let database: SqliteDatabase | undefined;
export function getDatabase() {
  const path = process.env.SQLITE_PATH;
  if (process.env.RENDER === 'true' && !path?.startsWith('/var/data/')) {
    throw new Error('Render requires SQLITE_PATH under the persistent /var/data disk');
  }
  return database ??= new SqliteDatabase(path || '.local/cicerone.sqlite');
}
