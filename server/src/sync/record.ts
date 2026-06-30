import { prisma } from '../db/client.js';
import type { AlowareCall, AlowareMessage } from '../integrations/aloware.js';
import { upsertContact } from './match.js';

/** Resolve our internal Agent id from an Aloware user id. */
async function agentIdForAlowareUser(alowareUserId?: string | number): Promise<string | undefined> {
  if (alowareUserId === undefined || alowareUserId === null) return undefined;
  const a = await prisma.agent.findUnique({ where: { alowareId: String(alowareUserId) } });
  return a?.id;
}

/** Upsert a single Aloware call (used by both batch sync and the live webhook). */
export async function recordCall(c: AlowareCall): Promise<void> {
  const contactId = c.contact
    ? await upsertContact({
        alowareId: String(c.contact.id),
        firstName: c.contact.first_name,
        lastName: c.contact.last_name,
        email: c.contact.email,
        phone: c.contact.phone_number ?? c.contact.phone,
      })
    : undefined;
  const fields = {
    direction: c.direction ?? 'unknown',
    durationSec: c.duration ?? 0,
    disposition: c.disposition_status ?? c.status,
    agentId: await agentIdForAlowareUser(c.user_id),
    contactId,
  };
  await prisma.call.upsert({
    where: { alowareId: String(c.id) },
    create: {
      alowareId: String(c.id),
      occurredAt: c.created_at ? new Date(c.created_at) : new Date(),
      ...fields,
    },
    update: fields,
  });
}

/** Upsert a single Aloware SMS message. */
export async function recordMessage(m: AlowareMessage): Promise<void> {
  const contactId = m.contact
    ? await upsertContact({
        alowareId: String(m.contact.id),
        firstName: m.contact.first_name,
        lastName: m.contact.last_name,
        email: m.contact.email,
        phone: m.contact.phone_number ?? m.contact.phone,
      })
    : undefined;
  const fields = {
    direction: m.direction ?? 'unknown',
    body: m.body,
    agentId: await agentIdForAlowareUser(m.user_id),
    contactId,
  };
  await prisma.message.upsert({
    where: { alowareId: String(m.id) },
    create: {
      alowareId: String(m.id),
      occurredAt: m.created_at ? new Date(m.created_at) : new Date(),
      ...fields,
    },
    update: fields,
  });
}
