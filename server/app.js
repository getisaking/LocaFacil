import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { root } from './config.js';
import { errorHandler, AppError } from './lib/errors.js';
import { authenticate } from './lib/auth.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { rentalRoutes } from './routes/rentals.js';

export function createApp(db, config) {
  const app = express();
  app.set('trust proxy', config.trustProxy ?? false);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"],
    imgSrc: ["'self'"], fontSrc: ["'self'"], connectSrc: ["'self'"],
    frameAncestors: ["'none'"], objectSrc: ["'none'"], baseUri: ["'none'"],
    upgradeInsecureRequests: config.production ? [] : null,
  } } }));
  app.use((req, res, next) => {
    if (config.production && !req.secure && req.path !== '/api/health') {
      return res.status(426).set('Cache-Control', 'no-store').json({ message: 'Use uma conexão HTTPS.' });
    }
    next();
  });
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (config.production) {
      const requestId = randomUUID();
      res.set('X-Request-Id', requestId);
      res.on('finish', () => {
        if (res.statusCode >= 400 || !['GET','HEAD','OPTIONS'].includes(req.method)) {
          console.info(JSON.stringify({ event: 'api', requestId, method: req.method,
            route: req.route?.path ?? 'api', status: res.statusCode }));
        }
      });
    }
    next();
  });
  app.use('/api', cors({ origin: config.origins, methods: ['GET','POST','PUT','PATCH','DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'] }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Limite de requisições atingido. Aguarde um minuto.' } }));
  app.use('/api', (req, res, next) => {
    if ((req.get('transfer-encoding') || Number(req.get('content-length')) > 0) && !req.is('application/json')) {
      return res.status(415).json({ message: 'Envie o conteúdo como application/json.' });
    }
    next();
  }, express.json({ limit: '32kb', inflate: false }));
  app.get('/api/health', async (req, res) => { await db.query('SELECT 1'); res.json({ status: 'ok' }); });
  app.use('/api', authRoutes(db, config.secret));
  app.use('/api', authenticate(db, config.secret), catalogRoutes(db), rentalRoutes(db));
  app.use('/api', () => { throw new AppError(404, 'Rota não encontrada.'); });
  const dist = path.join(root, 'dist');
  if (existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(['/', '/inicio', '/login', '/cadastro', '/veiculos', '/locacoes', '/perfil', '/admin/frota', '/admin/categorias'],
      (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use((req, res) => res.status(404).json({ message: 'Recurso não encontrado.' }));
  app.use(errorHandler);
  return app;
}
