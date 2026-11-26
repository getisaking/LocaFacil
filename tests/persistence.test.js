import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { connectDatabase } from '../server/db/connection.js';
import { migrate } from '../server/db/migrate.js';
import { seed } from '../server/db/seed.js';

test('dados persistem após encerrar e reabrir o PostgreSQL embutido',async()=>{
  const parent=path.resolve(tmpdir());
  const folder=await mkdtemp(path.join(parent,'locafacil-persistence-'));
  let db;
  try {
    db=await connectDatabase({dataDir:path.join(folder,'postgres')});
    await migrate(db);
    await db.query("INSERT INTO categorias(nome) VALUES('Persistência verificada')");
    await db.close();db=null;
    db=await connectDatabase({dataDir:path.join(folder,'postgres')});
    await migrate(db);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM categorias WHERE nome='Persistência verificada'")).rows[0].n,1);
  } finally {
    if(db) await db.close();
    const resolved=path.resolve(folder);
    if(path.dirname(resolved)!==parent || !path.basename(resolved).startsWith('locafacil-persistence-')) throw new Error('Diretório temporário fora do escopo.');
    await rm(resolved,{recursive:true,force:true});
  }
});

test('reinicializar dados de demonstração não restaura veículos excluídos',async()=>{
  const db=await connectDatabase({dataDir:'memory://'});
  try {
    await migrate(db);
    await seed(db,{demo:true,env:{}});
    assert.equal((await db.query('SELECT count(*)::int AS n FROM veiculos')).rows[0].n,25);
    await db.query('DELETE FROM veiculos');
    await seed(db,{demo:true,env:{}});
    assert.equal((await db.query('SELECT count(*)::int AS n FROM veiculos')).rows[0].n,0);
  } finally {await db.close();}
});
