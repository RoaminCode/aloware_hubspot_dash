import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../db/client.js';
import { upsertContact } from './match.js';

beforeEach(async () => {
  await prisma.contact.deleteMany();
});

describe('upsertContact', () => {
  it('reconciles Aloware and HubSpot records of the same person by phone', async () => {
    const fromAloware = await upsertContact({
      alowareId: 'al-1',
      firstName: 'Dana',
      phone: '(310) 555-1234',
    });
    const fromHubspot = await upsertContact({
      hubspotId: 'hs-1',
      lastName: 'Rivers',
      phone: '+1 310 555 1234',
    });

    expect(fromHubspot).toBe(fromAloware);
    const merged = await prisma.contact.findUnique({ where: { id: fromAloware } });
    expect(merged?.alowareId).toBe('al-1');
    expect(merged?.hubspotId).toBe('hs-1');
    expect(merged?.phone).toBe('+13105551234');
    // Backfilled both name parts without clobbering.
    expect(merged?.firstName).toBe('Dana');
    expect(merged?.lastName).toBe('Rivers');
  });

  it('falls back to email matching when no phone is present', async () => {
    const a = await upsertContact({ alowareId: 'al-2', email: 'Pat@Example.com' });
    const b = await upsertContact({ hubspotId: 'hs-2', email: 'pat@example.com' });
    expect(b).toBe(a);
    expect(await prisma.contact.count()).toBe(1);
  });

  it('creates distinct contacts for different people', async () => {
    await upsertContact({ alowareId: 'al-3', phone: '3105550001' });
    await upsertContact({ alowareId: 'al-4', phone: '3105550002' });
    expect(await prisma.contact.count()).toBe(2);
  });

  it('does not overwrite an existing identifier with a different one', async () => {
    const id = await upsertContact({ alowareId: 'al-5', phone: '3105550003' });
    // Same phone, but a stray different alowareId should not clobber the original.
    await upsertContact({ alowareId: 'al-DIFFERENT', phone: '3105550003' });
    const c = await prisma.contact.findUnique({ where: { id } });
    expect(c?.alowareId).toBe('al-5');
  });
});
