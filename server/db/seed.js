import bcrypt from 'bcryptjs';
import { email, password } from '../lib/validation.js';
import { vehiclePhotos } from '../../shared/vehiclePhotos.js';
import { expandedFleet, originalFleet } from './demoFleet.js';

export async function seed(db, { demo = false, env = process.env } = {}) {
  const accounts = [{ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, nome: 'Administrador', perfil: 'admin' }];
  if (demo) accounts.push({ email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD, nome: 'Marina Costa', perfil: 'cliente' });
  for (const account of accounts) {
    if (!account.email || !account.password) continue;
    const normalized = email.parse(account.email);
    password.parse(account.password);
    const existing = (await db.query('SELECT perfil FROM usuarios WHERE lower(btrim(email))=$1', [normalized])).rows[0];
    if (existing) {
      if (account.perfil === 'admin' && existing.perfil !== 'admin') throw new Error('ADMIN_EMAIL pertence a um cliente. Use outro e-mail para provisionamento.');
      continue;
    }
    const hash = await bcrypt.hash(account.password, 12);
    await db.query('INSERT INTO usuarios(nome,email,senha_hash,perfil) VALUES($1,$2,$3,$4)', [account.nome, normalized, hash, account.perfil]);
  }
  if (!demo) return;
  await db.transaction(async tx => {
    const marker = await tx.query("INSERT INTO seed_history(name) VALUES('catalogo_demo_v1') ON CONFLICT DO NOTHING RETURNING name");
    if (!marker.rows.length) return;
    const categories = [
      ['Econômico', 'Praticidade e economia para o dia a dia.'],
      ['Sedan', 'Mais conforto para aproveitar o caminho.'],
      ['SUV', 'Espaço e liberdade para seus planos.'],
      ['Premium', 'Uma experiência especial a cada viagem.'],
    ];
    const ids = {};
    for (const [nome, descricao] of categories) {
      await tx.query('INSERT INTO categorias(nome,descricao) VALUES($1,$2) ON CONFLICT DO NOTHING', [nome, descricao]);
      ids[nome] = (await tx.query('SELECT id FROM categorias WHERE lower(btrim(nome))=lower($1)', [nome])).rows[0].id;
    }
    const cars = [
      ['Econômico','LOC1A01','Fiat','Argo',2025,'Branco',119.90],
      ['Sedan','LOC1A02','Toyota','Corolla',2025,'Prata',249.90],
      ['SUV','LOC1A03','Jeep','Compass',2025,'Verde',289.90],
      ['Econômico','LOC1A04','Hyundai','HB20',2024,'Azul',129.90],
      ['SUV','LOC1A05','Volkswagen','T-Cross',2025,'Cinza',229.90],
      ['Premium','LOC1A06','BMW','320i',2025,'Preto',459.90],
      ['Sedan','LOC1A07','Chevrolet','Onix Plus',2024,'Branco',159.90],
      ['SUV','LOC1A08','Nissan','Kicks',2025,'Laranja',219.90],
    ];
    for (const [category, ...values] of cars) {
      await tx.query('INSERT INTO veiculos(categoria_id,placa,marca,modelo,ano,cor,valor_diaria) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(placa) DO NOTHING', [ids[category], ...values]);
    }
  });
  await expandPhotoCatalog(db);
}

async function expandPhotoCatalog(db) {
  await db.transaction(async tx => {
    const marker = await tx.query("INSERT INTO seed_history(name) VALUES('catalogo_fotos_v2') ON CONFLICT DO NOTHING RETURNING name");
    if (!marker.rows.length) return;
    const photoId = (marca, modelo) => vehiclePhotos.find(p => p.marca === marca && p.modelo === modelo)?.id || '';
    // Apenas os novos exemplos são inseridos. Exclusões do catálogo anterior são respeitadas.
    for (const [category, placa, marca, modelo, ano, cor, daily] of expandedFleet) {
      await tx.query('INSERT INTO categorias(nome,descricao) VALUES($1,$2) ON CONFLICT DO NOTHING', [category, category === 'Picapes' ? 'Versatilidade para transportar seus planos.' : 'Opções para sua próxima viagem.']);
      const categoryId = (await tx.query('SELECT id FROM categorias WHERE lower(btrim(nome))=lower($1)', [category])).rows[0].id;
      await tx.query('INSERT INTO veiculos(categoria_id,placa,marca,modelo,ano,cor,valor_diaria,foto_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(placa) DO NOTHING', [categoryId,placa,marca,modelo,ano,cor,daily,photoId(marca,modelo)]);
    }
    // Não substitui fotos escolhidas nem dados de veículos editados pelo usuário.
    for (const [plate, brand, model] of originalFleet) {
      await tx.query("UPDATE veiculos SET foto_id=$1 WHERE placa=$2 AND marca=$3 AND modelo=$4 AND foto_id=''", [photoId(brand,model),plate,brand,model]);
    }
  });
}
