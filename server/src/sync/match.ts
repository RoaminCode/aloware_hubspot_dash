import { prisma } from '../db/client.js';
import { normalizeEmail, normalizePhone } from '../lib/phone.js';

export interface ContactInput {
  alowareId?: string | null;
  hubspotId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  /** Raw phone; normalized to E.164 internally. */
  phone?: string | null;
}

/**
 * Find or create a unified Contact, reconciling Aloware and HubSpot records.
 *
 * Match priority:
 *   1. Same source id (alowareId / hubspotId) if we've seen it before.
 *   2. Normalized E.164 phone.
 *   3. Normalized email.
 * On a match we backfill missing identifiers/fields; otherwise we insert.
 *
 * Returns the Contact id.
 */
export async function upsertContact(input: ContactInput): Promise<string> {
  const phone = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);

  // 1. Match by known source id.
  const existing = await prisma.contact.findFirst({
    where: {
      OR: [
        input.alowareId ? { alowareId: input.alowareId } : undefined,
        input.hubspotId ? { hubspotId: input.hubspotId } : undefined,
        phone ? { phone } : undefined,
        email ? { email } : undefined,
      ].filter(Boolean) as object[],
    },
  });

  const data = {
    alowareId: input.alowareId ?? undefined,
    hubspotId: input.hubspotId ?? undefined,
    firstName: input.firstName ?? undefined,
    lastName: input.lastName ?? undefined,
    email: email ?? undefined,
    phone: phone ?? undefined,
  };

  if (existing) {
    // Backfill only fields that are currently empty so we never clobber good data.
    await prisma.contact.update({
      where: { id: existing.id },
      data: {
        alowareId: existing.alowareId ?? data.alowareId,
        hubspotId: existing.hubspotId ?? data.hubspotId,
        firstName: existing.firstName ?? data.firstName,
        lastName: existing.lastName ?? data.lastName,
        email: existing.email ?? data.email,
        phone: existing.phone ?? data.phone,
      },
    });
    return existing.id;
  }

  const created = await prisma.contact.create({ data });
  return created.id;
}
