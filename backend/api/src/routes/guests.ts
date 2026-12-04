import { Router } from 'express';
import { createGuest } from '../auth.ts';

export const guestRoutes = Router();

guestRoutes.post('/', async (_req, res) => {
  res.status(201).json(await createGuest());
});
