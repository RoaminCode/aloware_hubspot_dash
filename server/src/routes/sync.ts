import { Router } from 'express';
import { prisma } from '../db/client.js';
import { runFullSync } from '../sync/index.js';

export const syncRouter = Router();

let running = false;

/**
 * POST /api/sync
 * Triggers a full pull from Aloware and HubSpot on demand. Guards against
 * overlapping runs so a manual trigger can't pile up on the cron job.
 */
syncRouter.post('/sync', async (_req, res) => {
  if (running) {
    return res.status(409).json({ error: 'A sync is already running' });
  }
  running = true;
  try {
    const summary = await runFullSync();
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  } finally {
    running = false;
  }
});

/**
 * GET /api/sync/status
 * Reports the last successful sync time per source.
 */
syncRouter.get('/sync/status', async (_req, res) => {
  const states = await prisma.syncState.findMany({ orderBy: { source: 'asc' } });
  res.json({ running, sources: states });
});
