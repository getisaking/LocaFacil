import { getConfig } from '../config.js';
import { connectDatabase } from './connection.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

const config = getConfig();
const db = await connectDatabase(config);
try {
  await migrate(db);
  if (process.argv[2] === 'seed') await seed(db, { demo: !config.production && process.env.SEED_DEMO === 'true' });
  console.log('Banco atualizado com sucesso.');
} finally { await db.close(); }
