import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { vehiclePhotos } from '../shared/vehiclePhotos.js';
import { connectDatabase } from '../server/db/connection.js';
import { migrate } from '../server/db/migrate.js';
import { seed } from '../server/db/seed.js';

test('biblioteca tem fotos locais válidas e referências rastreáveis para os 25 modelos', async () => {
  assert.equal(vehiclePhotos.length, 25);
  assert.equal(new Set(vehiclePhotos.map(p => p.id)).size, vehiclePhotos.length);
  const credits = JSON.parse(await readFile(new URL('../public/vehicles/credits.json', import.meta.url), 'utf8'));
  for (const photo of vehiclePhotos) {
    assert.match(photo.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.match(photo.src, /^\/vehicles\/[a-z0-9-]+\.(png|jpg|jpeg|webp)$/);
    const bytes = await readFile(new URL(`../public${photo.src}`, import.meta.url));
    assert.ok(bytes.length > 1000, `${photo.id}: arquivo vazio ou inválido`);
    assert.ok(bytes[0] === 0x89 || bytes[0] === 0xff || bytes.subarray(0,4).toString() === 'RIFF', `${photo.id}: esperado arquivo de imagem`);
    assert.ok(credits.some(c => c.id === photo.id && /^https:\/\//.test(c.sourcePage)), `${photo.id}: fonte ausente`);
  }
});

test('expansão preserva alterações, históricos e exclusões da frota anterior', async () => {
  const db = await connectDatabase({dataDir:'memory://'});
  try {
    await migrate(db);
    await db.query("INSERT INTO seed_history(name) VALUES('catalogo_demo_v1')");
    const cat = (await db.query("INSERT INTO categorias(nome) VALUES('Econômico') RETURNING id")).rows[0].id;
    await db.query("INSERT INTO veiculos(categoria_id,placa,marca,modelo,ano,cor,valor_diaria,status_operacional) VALUES($1,'LOC1A01','Fiat','Argo',2024,'Azul',177.77,'inativo'),($1,'LOC1A03','Jeep','Modelo editado',2024,'Preto',333.33,'ativo')", [cat]);
    await seed(db,{demo:true,env:{}});
    const argo = (await db.query("SELECT * FROM veiculos WHERE placa='LOC1A01'")).rows[0];
    assert.equal(Number(argo.valor_diaria),177.77);
    assert.equal(argo.cor,'Azul'); assert.equal(argo.status_operacional,'inativo');
    assert.ok(argo.foto_id);
    assert.equal((await db.query("SELECT foto_id FROM veiculos WHERE placa='LOC1A03'")).rows[0].foto_id,'');
    assert.equal((await db.query("SELECT id FROM veiculos WHERE placa='LOC1A04'")).rows.length,0);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM veiculos')).rows[0].n,19);
    await db.query("DELETE FROM veiculos WHERE placa='LOC2A01'");
    await seed(db,{demo:true,env:{}});
    assert.equal((await db.query("SELECT id FROM veiculos WHERE placa='LOC2A01'")).rows.length,0);
  } finally { await db.close(); }
});
