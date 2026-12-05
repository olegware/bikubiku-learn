import { MIGRATIONS, splitStatements } from './schema';

let schemaReady: Promise<void> | null = null;

/**
 * Apply any migrations the database has not seen yet. Runs once per worker
 * isolate; afterwards it costs nothing. Statements are idempotent, so two
 * isolates racing on a fresh database is harmless.
 */
export function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaReady) {
    schemaReady = migrate(db).catch((err) => {
      schemaReady = null; // try again on the next request
      throw err;
    });
  }
  return schemaReady;
}

async function migrate(db: D1Database): Promise<void> {
  let current = 0;
  try {
    const row = await db.prepare('SELECT MAX(version) AS v FROM schema_version').first<{ v: number | null }>();
    current = row?.v ?? 0;
  } catch {
    current = 0; // table does not exist yet
  }
  const pending = MIGRATIONS.filter((m) => m.version > current);
  if (pending.length === 0) return;
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)',
  ).run();
  for (const m of pending) {
    const stmts = splitStatements(m.sql).map((s) => db.prepare(s));
    stmts.push(
      db
        .prepare('INSERT OR IGNORE INTO schema_version (version, name, applied_at) VALUES (?, ?, ?)')
        .bind(m.version, m.name, Date.now()),
    );
    await db.batch(stmts);
  }
}

/** For tests: forget that the schema was checked. */
export function resetSchemaFlag(): void {
  schemaReady = null;
}

/** True when an error looks like a D1 free-tier limit or overload. */
export function isLimitError(err: unknown): boolean {
  const msg = String((err as Error)?.message ?? err);
  return /limit|exceeded|too many|quota|overloaded/i.test(msg) && /D1|SQL|database|quer/i.test(msg);
}
