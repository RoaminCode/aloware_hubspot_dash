import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/client.js';
import { computeMetrics } from '../metrics/compute.js';

export const metricsRouter = Router();

const rangeSchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

/**
 * GET /api/metrics?from=ISO&to=ISO
 * Returns KPIs, a per-day series, and a per-agent breakdown for the range.
 * Defaults to the last 30 days when no range is given.
 */
metricsRouter.get('/metrics', async (req, res) => {
  const parsed = rangeSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const to = parsed.data.to ? new Date(parsed.data.to) : new Date();
  const from = parsed.data.from
    ? new Date(parsed.data.from)
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

  const metrics = await computeMetrics({ from, to });
  res.json(metrics);
});

/**
 * GET /api/agents
 * Lightweight list of agents for filters/labels.
 */
metricsRouter.get('/agents', async (_req, res) => {
  const agents = await prisma.agent.findMany({
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
  });
  res.json(agents);
});
