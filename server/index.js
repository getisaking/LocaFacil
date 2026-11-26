import { getConfig } from './config.js';
import { connectDatabase } from './db/connection.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';

const config = getConfig();
const db = await connectDatabase(config);
if (process.env.AUTO_MIGRATE !== 'false') await migrate(db);
if (process.env.SEED_DEMO === 'true') await seed(db, { demo: true });
// Provisionamento inicial de administrador usa variáveis do ambiente, sem senha padrão.
if (config.production && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) await seed(db, { demo: false });
const server = createApp(db, config).listen(config.port, config.host, () => {
  console.log(`LocaFácil: http://${config.host}:${config.port} (${db.kind === 'pglite' ? 'PostgreSQL local embutido' : 'PostgreSQL'})`);
});
async function shutdown() { server.close(async () => { await db.close(); process.exit(0); }); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
