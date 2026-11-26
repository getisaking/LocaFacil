import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { poolOptions } from '../server/db/connection.js';
import vite from '../vite.config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = { production: true, trustProxy: 1, secret: 'a'.repeat(48), origins: ['https://locafacil.example'] };
const app = createApp({ query: async () => ({ rows: [] }) }, config);

test('o ambiente público de desenvolvimento inclui apenas os diretórios da interface', () => {
  assert.equal(path.resolve(vite.root), path.join(root, 'src'));
  assert.deepEqual(vite.server.fs.allow.map(dir => path.relative(root, dir)).sort(), ['node_modules','public','shared','src']);
  assert.equal(vite.server.fs.strict, true);
  assert.equal(vite.envDir, false);
  assert.deepEqual(vite.envPrefix, []);
  assert.equal(vite.build.sourcemap, false);
  const [prefix] = Object.keys(vite.server.proxy);
  assert.ok(new RegExp(prefix).test('/api/health'));
  assert.ok(!new RegExp(prefix).test('/api.js'));
});

test('produção exige transporte seguro e protege respostas da API contra cache e incorporação', async () => {
  const http = await request(app).get('/api/usuarios/me');
  assert.equal(http.status, 426);
  const secure = await request(app).get('/api/usuarios/me').set('X-Forwarded-Proto', 'https');
  assert.equal(secure.status, 401);
  assert.equal(secure.headers['cache-control'], 'no-store');
  assert.match(secure.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.ok(secure.headers['strict-transport-security']);
  assert.ok(secure.headers['x-request-id']);
});

test('API aceita JSON e só autoriza leitura entre origens cadastradas', async () => {
  const post = await request(app).post('/api/auth/login').set('X-Forwarded-Proto', 'https').type('text').send('texto');
  assert.equal(post.status, 415);
  for (const origin of [config.origins[0], 'https://outro.example']) {
    const health = await request(app).get('/api/health').set('Origin', origin);
    assert.equal(health.headers['access-control-allow-origin'], origin === config.origins[0] ? origin : undefined);
  }
});

test('conexão PostgreSQL de produção exige certificado e limita tempo e conexões', () => {
  const options = poolOptions('postgres://host.example/locadora?sslmode=disable', true);
  assert.equal(new URL(options.connectionString).searchParams.get('sslmode'), 'verify-full');
  assert.equal(options.max, 10);
  assert.ok(options.connectionTimeoutMillis > 0 && options.statement_timeout > 0);
});
