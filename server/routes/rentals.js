import { Router } from 'express';
import { z } from 'zod';
import { id, rentalSchema, periodSchema, statusSchema } from '../lib/validation.js';
import { notFound } from '../lib/errors.js';
import { rentalList } from '../repositories/catalog.js';
import { createRental, updateRental, changeRentalStatus, deleteRental } from '../services/rentals.js';

export function rentalRoutes(db) {
  const router = Router();
  const get = async (user, rentalId) => {
    const row = (await rentalList(db, user, undefined, rentalId))[0];
    if (!row) throw notFound();
    return row;
  };
  router.get('/locacoes', async (req, res) => {
    const status = req.query.status ? z.enum(['reservada','em_andamento','concluida','cancelada']).parse(req.query.status) : undefined;
    res.json(await rentalList(db, req.user, status));
  });
  router.get('/locacoes/:id', async (req, res) => res.json(await get(req.user, id(req.params.id))));
  router.post('/locacoes', async (req, res) => {
    const row = await createRental(db, req.user, rentalSchema.parse(req.body));
    res.status(201).json(await get(req.user, row.id));
  });
  router.put('/locacoes/:id', async (req, res) => {
    const rentalId = id(req.params.id);
    await updateRental(db, req.user, rentalId, periodSchema.parse(req.body));
    res.json(await get(req.user, rentalId));
  });
  router.patch('/locacoes/:id/status', async (req, res) => {
    const rentalId = id(req.params.id);
    await changeRentalStatus(db, req.user, rentalId, statusSchema.parse(req.body).status);
    res.json(await get(req.user, rentalId));
  });
  router.delete('/locacoes/:id', async (req, res) => {
    await deleteRental(db, req.user, id(req.params.id));
    res.status(204).end();
  });
  return router;
}
