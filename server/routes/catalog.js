import { Router } from 'express';
import { z } from 'zod';
import { admin } from '../lib/auth.js';
import { AppError, notFound } from '../lib/errors.js';
import { categorySchema, vehicleSchema, id, periodSchema } from '../lib/validation.js';
import { categories, vehicles } from '../repositories/catalog.js';
import { validatePeriod } from '../services/rentals.js';

export function catalogRoutes(db) {
  const router = Router();
  router.get('/categorias', async (req, res) => res.json(await categories(db)));
  router.get('/categorias/:id', async (req, res) => {
    const row = (await db.query('SELECT * FROM categorias WHERE id=$1', [id(req.params.id)])).rows[0];
    if (!row) throw notFound();
    res.json(row);
  });
  router.post('/categorias', admin, async (req, res) => {
    const input = categorySchema.parse(req.body);
    res.status(201).json((await db.query('INSERT INTO categorias(nome,descricao) VALUES($1,$2) RETURNING *', [input.nome, input.descricao])).rows[0]);
  });
  router.put('/categorias/:id', admin, async (req, res) => {
    const input = categorySchema.parse(req.body);
    const row = (await db.query('UPDATE categorias SET nome=$1,descricao=$2 WHERE id=$3 RETURNING *', [input.nome, input.descricao, id(req.params.id)])).rows[0];
    if (!row) throw notFound();
    res.json(row);
  });
  router.delete('/categorias/:id', admin, async (req, res) => {
    const row = (await db.query('DELETE FROM categorias WHERE id=$1 RETURNING id', [id(req.params.id)])).rows[0];
    if (!row) throw notFound();
    res.status(204).end();
  });
  router.get('/veiculos', async (req, res) => {
    const filters = {};
    if (req.query.categoria_id) filters.categoria_id = id(req.query.categoria_id);
    if (req.query.busca) filters.busca = z.string().max(100).parse(req.query.busca);
    if (req.query.data_inicio || req.query.data_fim) {
      Object.assign(filters, periodSchema.parse({ data_inicio: req.query.data_inicio, data_fim: req.query.data_fim }));
      validatePeriod(filters);
    }
    res.json(await vehicles(db, filters, req.user.perfil === 'admin'));
  });
  router.get('/veiculos/:id', async (req, res) => {
    const row = (await db.query('SELECT v.*,c.nome AS categoria_nome FROM veiculos v JOIN categorias c ON c.id=v.categoria_id WHERE v.id=$1', [id(req.params.id)])).rows[0];
    if (!row || (req.user.perfil !== 'admin' && row.status_operacional !== 'ativo')) throw notFound();
    res.json(row);
  });
  router.post('/veiculos', admin, async (req, res) => {
    const v = vehicleSchema.parse(req.body);
    res.status(201).json((await db.query('INSERT INTO veiculos(categoria_id,placa,marca,modelo,ano,cor,valor_diaria,status_operacional,foto_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *', [v.categoria_id, v.placa, v.marca, v.modelo, v.ano, v.cor, v.valor_diaria, v.status_operacional, v.foto_id ?? ''])).rows[0]);
  });
  router.put('/veiculos/:id', admin, async (req, res) => {
    const vehicleId = id(req.params.id), v = vehicleSchema.parse(req.body);
    const result = await db.transaction(async tx => {
      if (!(await tx.query('SELECT id FROM veiculos WHERE id=$1 FOR UPDATE', [vehicleId])).rows[0]) throw notFound();
      if (v.status_operacional !== 'ativo') {
        const active = (await tx.query("SELECT id FROM locacoes WHERE veiculo_id=$1 AND status IN ('reservada','em_andamento') LIMIT 1", [vehicleId])).rows[0];
        if (active) throw new AppError(409, 'Resolva as reservas e locações em andamento antes de indisponibilizar o veículo.');
      }
      return (await tx.query('UPDATE veiculos SET categoria_id=$1,placa=$2,marca=$3,modelo=$4,ano=$5,cor=$6,valor_diaria=$7,status_operacional=$8,foto_id=COALESCE($9,foto_id) WHERE id=$10 RETURNING *', [v.categoria_id,v.placa,v.marca,v.modelo,v.ano,v.cor,v.valor_diaria,v.status_operacional,v.foto_id ?? null,vehicleId])).rows[0];
    });
    res.json(result);
  });
  router.delete('/veiculos/:id', admin, async (req, res) => {
    const row = (await db.query('DELETE FROM veiculos WHERE id=$1 RETURNING id', [id(req.params.id)])).rows[0];
    if (!row) throw notFound();
    res.status(204).end();
  });
  return router;
}
