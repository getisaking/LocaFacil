import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import pg from 'pg';
import { mkdir } from 'node:fs/promises';

export function poolOptions(databaseUrl, production) {
  let connectionString = databaseUrl;
  if (production) {
    let url;
    try { url = new URL(databaseUrl); } catch { throw new Error('DATABASE_URL inválida.'); }
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) throw new Error('Endereço PostgreSQL inválido.');
    url.searchParams.set('sslmode', 'verify-full');
    connectionString = url.toString();
  }
  return { connectionString, max: 10, connectionTimeoutMillis: 5000, statement_timeout: 15000 };
}

export async function connectDatabase({ databaseUrl, dataDir, production = false }) {
  if (databaseUrl) {
    const pool = new pg.Pool(poolOptions(databaseUrl, production));
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      await pool.end();
      throw error;
    }
    return {
      kind: 'postgres',
      query: (sql, params) => pool.query(sql, params),
      exec: sql => pool.query(sql),
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn({ query: (sql, params) => client.query(sql, params), exec: sql => client.query(sql) });
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally { client.release(); }
      },
      close: () => pool.end(),
    };
  }
  if (dataDir && dataDir !== 'memory://') await mkdir(dataDir, { recursive: true });
  const embedded = new PGlite(dataDir || 'memory://', { extensions: { btree_gist } });
  await embedded.waitReady;
  return {
    kind: 'pglite',
    query: (sql, params) => embedded.query(sql, params),
    exec: sql => embedded.exec(sql),
    transaction: fn => embedded.transaction(fn),
    close: () => embedded.close(),
  };
}
