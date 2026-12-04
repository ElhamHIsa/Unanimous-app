import { Router } from 'express';
import { checkReadiness } from '../db/database.ts';

export const healthRoutes = Router();

healthRoutes.get('/', async (_req, res) => {
  try {
    await checkReadiness();
    res.json({ ready: true });
  } catch (error) {
    console.error('Readiness check failed', error);
    res.status(503).json({ ready: false });
  }
});
