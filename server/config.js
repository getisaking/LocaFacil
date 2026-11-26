import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
if (process.env.NODE_ENV !== 'production') dotenv.config({ path: path.join(root, '.env'), quiet: true });

export function getConfig() {
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('Configure JWT_SECRET com 32 caracteres ou mais. Para uso local, execute npm run setup.');
  if (production && !process.env.DATABASE_URL) throw new Error('DATABASE_URL é obrigatória em produção.');
  if (production && process.env.SEED_DEMO === 'true') throw new Error('SEED_DEMO deve ser false em produção.');
  const origins = (process.env.CORS_ORIGIN ?? (production ? '' : 'http://127.0.0.1:5173,http://localhost:5173'))
    .split(',').map(origin => origin.trim()).filter(Boolean);
  for (const origin of origins) {
    const parsed = new URL(origin);
    if (parsed.origin !== origin || !['https:', ...(production ? [] : ['http:'])].includes(parsed.protocol)) {
      throw new Error('CORS_ORIGIN exige origens explícitas. Em produção, use HTTPS.');
    }
  }
  return {
    production,
    secret,
    port: Number(process.env.PORT || 3001),
    host: process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1'),
    databaseUrl: process.env.DATABASE_URL,
    dataDir: path.resolve(root, process.env.PGLITE_DIR || '.data/postgres'),
    origins,
    trustProxy: production && process.env.TRUST_ONE_PROXY === 'true' ? 1 : false,
  };
}
