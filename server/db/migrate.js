import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function migrate(db) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  const directory = new URL('../../database/migrations/', import.meta.url);
  const files = (await readdir(directory)).filter(x => x.endsWith('.sql')).sort();
  await db.transaction(async tx => {
    if (db.kind === 'postgres') await tx.query('SELECT pg_advisory_xact_lock(73812190)');
    for (const name of files) {
      const source = await readFile(new URL(name, directory), 'utf8');
      const checksum = createHash('sha256').update(source).digest('hex');
      const { rows } = await tx.query('SELECT checksum FROM schema_migrations WHERE name = $1', [name]);
      if (rows.length) {
        if (rows[0].checksum !== checksum) throw new Error(`Migração alterada após aplicação: ${name}. Crie uma nova migração.`);
        continue;
      }
      await tx.exec(source.replace(/^\s*(BEGIN|COMMIT);\s*$/gm, ''));
      await tx.query('INSERT INTO schema_migrations(name, checksum) VALUES ($1, $2)', [name, checksum]);
    }
  });
}
