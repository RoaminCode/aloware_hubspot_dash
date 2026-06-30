import { prisma } from '../db/client.js';
import { aloware } from '../integrations/aloware.js';
import { hubspot } from '../integrations/hubspot.js';
import { normalizeEmail } from '../lib/phone.js';
import { upsertContact } from './match.js';
import { recordCall, recordMessage } from './record.js';

/** Result summary returned to the /api/sync route and logged by the cron job. */
export interface SyncSummary {
  agents: number;
  contacts: number;
  deals: number;
  calls: number;
  messages: number;
  startedAt: string;
  finishedAt: string;
  errors: string[];
}

async function markSynced(source: string, cursor?: string) {
  await prisma.syncState.upsert({
    where: { source },
    create: { source, lastSyncAt: new Date(), cursor },
    update: { lastSyncAt: new Date(), cursor },
  });
}

/** Upsert agents from Aloware users, matched to HubSpot owners by email. */
async function syncAgents(): Promise<number> {
  const [users, owners] = await Promise.all([aloware.listUsers(), hubspot.getAllOwners()]);
  const ownerByEmail = new Map<string, string>();
  for (const o of owners) {
    const e = normalizeEmail(o.email);
    if (e) ownerByEmail.set(e, o.id);
  }

  let count = 0;
  for (const u of users) {
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ');
    const name = u.name ?? (fullName || 'Unknown');
    const email = normalizeEmail(u.email);
    const hubspotOwnerId = email ? ownerByEmail.get(email) : undefined;
    await prisma.agent.upsert({
      where: { alowareId: String(u.id) },
      create: {
        alowareId: String(u.id),
        name,
        email: email ?? undefined,
        hubspotOwnerId,
      },
      update: {
        name,
        email: email ?? undefined,
        hubspotOwnerId,
      },
    });
    count++;
  }
  await markSynced('aloware:users');
  return count;
}

/** Upsert HubSpot contacts into the unified Contact table. */
async function syncHubSpotContacts(): Promise<number> {
  const contacts = await hubspot.getAllContacts();
  for (const c of contacts) {
    await upsertContact({
      hubspotId: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      email: c.email,
      phone: c.phone,
    });
  }
  await markSynced('hubspot:contacts');
  return contacts.length;
}

/** Upsert HubSpot deals, linking to the first associated contact when present. */
async function syncHubSpotDeals(): Promise<number> {
  const deals = await hubspot.getAllDeals();
  for (const d of deals) {
    let contactId: string | undefined;
    if (d.contactIds[0]) {
      const c = await prisma.contact.findUnique({ where: { hubspotId: d.contactIds[0] } });
      contactId = c?.id;
    }
    await prisma.deal.upsert({
      where: { hubspotId: d.id },
      create: {
        hubspotId: d.id,
        name: d.name,
        stage: d.stage,
        amount: d.amount,
        ownerId: d.ownerId,
        closeDate: d.closeDate ? new Date(d.closeDate) : undefined,
        contactId,
      },
      update: {
        name: d.name,
        stage: d.stage,
        amount: d.amount,
        ownerId: d.ownerId,
        closeDate: d.closeDate ? new Date(d.closeDate) : undefined,
        contactId,
      },
    });
  }
  await markSynced('hubspot:deals');
  return deals.length;
}

/** Upsert Aloware calls, linking to agent and contact. */
async function syncCalls(since?: string): Promise<number> {
  const calls = await aloware.listCalls({ since });
  for (const c of calls) {
    await recordCall(c);
  }
  await markSynced('aloware:calls');
  return calls.length;
}

/** Upsert Aloware SMS messages, linking to agent and contact. */
async function syncMessages(since?: string): Promise<number> {
  const messages = await aloware.listMessages({ since });
  for (const m of messages) {
    await recordMessage(m);
  }
  await markSynced('aloware:messages');
  return messages.length;
}

/**
 * Run a full sync. Order matters: agents and HubSpot contacts first so calls,
 * messages, and deals can link to existing rows. Each stage is wrapped so one
 * failing source does not abort the rest; failures are collected in `errors`.
 */
export async function runFullSync(): Promise<SyncSummary> {
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  const summary = { agents: 0, contacts: 0, deals: 0, calls: 0, messages: 0 };

  const stages: Array<[keyof typeof summary, () => Promise<number>]> = [
    ['agents', syncAgents],
    ['contacts', syncHubSpotContacts],
    ['deals', syncHubSpotDeals],
    ['calls', () => syncCalls()],
    ['messages', () => syncMessages()],
  ];

  for (const [key, fn] of stages) {
    try {
      summary[key] = await fn();
    } catch (err) {
      errors.push(`${key}: ${(err as Error).message}`);
    }
  }

  return { ...summary, startedAt, finishedAt: new Date().toISOString(), errors };
}
