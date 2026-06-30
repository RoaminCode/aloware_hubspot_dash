import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/client.js';

export const activityRouter = Router();

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

interface ActivityItem {
  id: string;
  type: 'call' | 'sms';
  direction: string;
  occurredAt: string;
  durationSec?: number;
  body?: string | null;
  disposition?: string | null;
  agentName?: string | null;
  contactName?: string | null;
  contactId?: string | null;
}

function contactName(c: { firstName: string | null; lastName: string | null } | null): string | null {
  if (!c) return null;
  const n = [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
  return n || null;
}

/**
 * GET /api/activity?limit=50
 * Unified, reverse-chronological feed merging recent calls and SMS, each with
 * its linked agent and HubSpot contact.
 */
activityRouter.get('/activity', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { limit } = parsed.data;

  const include = {
    agent: { select: { name: true } },
    contact: { select: { id: true, firstName: true, lastName: true } },
  } as const;

  const [calls, messages] = await Promise.all([
    prisma.call.findMany({ orderBy: { occurredAt: 'desc' }, take: limit, include }),
    prisma.message.findMany({ orderBy: { occurredAt: 'desc' }, take: limit, include }),
  ]);

  const items: ActivityItem[] = [
    ...calls.map((c): ActivityItem => ({
      id: c.id,
      type: 'call',
      direction: c.direction,
      occurredAt: c.occurredAt.toISOString(),
      durationSec: c.durationSec,
      disposition: c.disposition,
      agentName: c.agent?.name ?? null,
      contactName: contactName(c.contact),
      contactId: c.contact?.id ?? null,
    })),
    ...messages.map((m): ActivityItem => ({
      id: m.id,
      type: 'sms',
      direction: m.direction,
      occurredAt: m.occurredAt.toISOString(),
      body: m.body,
      agentName: m.agent?.name ?? null,
      contactName: contactName(m.contact),
      contactId: m.contact?.id ?? null,
    })),
  ]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, limit);

  res.json(items);
});
