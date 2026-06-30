import { Router } from 'express';
import { z } from 'zod';
import { env } from '../env.js';
import { recordCall, recordMessage } from '../sync/record.js';

export const webhookRouter = Router();

/**
 * Aloware webhook payloads vary by event. We accept a permissive shape and
 * route on an event-type hint, then reuse the same recorders the batch sync
 * uses so a live event and a synced record converge on the same row.
 */
const payloadSchema = z
  .object({
    type: z.string().optional(),
    event: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    call: z.record(z.any()).optional(),
    message: z.record(z.any()).optional(),
    sms: z.record(z.any()).optional(),
  })
  .passthrough();

function isAuthorized(req: { query: Record<string, unknown>; headers: Record<string, unknown> }): boolean {
  // No secret configured => accept (useful for local dev). Otherwise require a match.
  if (!env.ALOWARE_WEBHOOK_SECRET) return true;
  const provided =
    (req.query.token as string | undefined) ??
    (req.headers['x-aloware-token'] as string | undefined) ??
    (req.headers['x-webhook-secret'] as string | undefined);
  return provided === env.ALOWARE_WEBHOOK_SECRET;
}

/**
 * POST /webhooks/aloware
 * Real-time call/SMS ingestion. Returns 202 quickly; recording happens inline
 * but errors are logged rather than surfaced so Aloware does not retry-storm.
 */
webhookRouter.post('/aloware', async (req, res) => {
  if (!isAuthorized(req)) {
    return res.status(401).json({ error: 'Unauthorized webhook' });
  }

  const parsed = payloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const body = parsed.data;
  const kind = (body.type ?? body.event ?? '').toLowerCase();

  try {
    if (body.call || kind.includes('call')) {
      await recordCall((body.call ?? body) as never);
    } else if (body.message || body.sms || kind.includes('sms') || kind.includes('message')) {
      await recordMessage((body.message ?? body.sms ?? body) as never);
    } else {
      return res.status(202).json({ status: 'ignored', reason: 'unrecognized event' });
    }
  } catch (err) {
    // Log and still 202 so Aloware does not hammer retries on our parse bugs.
    console.error('[webhook] failed to record event:', (err as Error).message);
    return res.status(202).json({ status: 'error-logged' });
  }

  res.status(202).json({ status: 'recorded' });
});
