import { getConfig } from '../server/config.js';
import { connectDatabase } from '../server/db/connection.js';
import { createApp } from '../server/app.js';

let application;

async function initialize() {
  const config = getConfig();
  if (!config.production || !config.databaseUrl) {
    throw new Error('Configure NODE_ENV=production e DATABASE_URL na Vercel.');
  }
  const db = await connectDatabase(config);
  // A função recebe requisições exclusivamente pelo proxy HTTPS da Vercel.
  return createApp(db, { ...config, trustProxy: 1 });
}

export default async function handler(req, res) {
  try {
    if (!application) {
      application = initialize().catch(error => {
        application = undefined;
        throw error;
      });
    }
    const app = await application;
    return app(req, res);
  } catch (error) {
    console.error('Falha ao iniciar a API:', error.name, error.code || 'sem código');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ message: 'Serviço temporariamente indisponível.' });
  }
}
