import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(path.join(root, '.env'))) {
  console.log('O arquivo .env já existe e foi preservado.');
} else {
  const adminPassword = randomBytes(12).toString('base64url') + 'A1!';
  const demoPassword = randomBytes(12).toString('base64url') + 'A1!';
  const env = [
    'PORT=3001', 'HOST=127.0.0.1', 'DATABASE_URL=', 'PGLITE_DIR=.data/postgres',
    `JWT_SECRET=${randomBytes(48).toString('hex')}`,
    'CORS_ORIGIN=http://127.0.0.1:5173,http://localhost:5173', 'AUTO_MIGRATE=true', 'SEED_DEMO=true',
    'ADMIN_EMAIL=admin@locafacil.local', `ADMIN_PASSWORD=${adminPassword}`,
    'DEMO_EMAIL=cliente@locafacil.local', `DEMO_PASSWORD=${demoPassword}`, '',
  ].join('\n');
  await writeFile(path.join(root, '.env'), env, { flag: 'wx', mode: 0o600 });
  console.log('Configuração local criada. Consulte os campos ADMIN_ e DEMO_ do .env em particular.');
}
console.log('Próximo passo: npm run dev');
