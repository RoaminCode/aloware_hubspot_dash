import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../db/client.js';
import { computeMetrics } from './compute.js';

const FROM = new Date('2026-06-01T00:00:00.000Z');
const TO = new Date('2026-06-30T23:59:59.000Z');

beforeEach(async () => {
  // Order matters due to FKs.
  await prisma.call.deleteMany();
  await prisma.message.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.agent.deleteMany();
});

async function seed() {
  const agent = await prisma.agent.create({ data: { alowareId: 'u1', name: 'Sky Coach' } });
  const c1 = await prisma.contact.create({ data: { phone: '+13105550001' } });
  const c2 = await prisma.contact.create({ data: { phone: '+13105550002' } });

  await prisma.call.createMany({
    data: [
      { alowareId: 'c1', direction: 'outbound', durationSec: 120, disposition: 'answered', occurredAt: new Date('2026-06-10T10:00:00Z'), agentId: agent.id, contactId: c1.id },
      { alowareId: 'c2', direction: 'outbound', durationSec: 0, disposition: 'no-answer', occurredAt: new Date('2026-06-10T11:00:00Z'), agentId: agent.id, contactId: c2.id },
      { alowareId: 'c3', direction: 'inbound', durationSec: 60, disposition: 'completed', occurredAt: new Date('2026-06-11T09:00:00Z'), agentId: agent.id, contactId: c1.id },
      // Out of range: must be excluded.
      { alowareId: 'c4', direction: 'outbound', durationSec: 999, disposition: 'answered', occurredAt: new Date('2026-05-01T09:00:00Z'), agentId: agent.id, contactId: c1.id },
    ],
  });
  await prisma.message.create({
    data: { alowareId: 'm1', direction: 'outbound', occurredAt: new Date('2026-06-10T10:05:00Z'), agentId: agent.id, contactId: c1.id },
  });
  await prisma.deal.create({
    data: { hubspotId: 'd1', stage: 'qualified', amount: 50000, contactId: c1.id },
  });
  await prisma.deal.create({
    data: { hubspotId: 'd2', stage: 'qualified', amount: 25000, contactId: null },
  });
  return { agent };
}

describe('computeMetrics', () => {
  it('aggregates KPIs within the date range only', async () => {
    await seed();
    const m = await computeMetrics({ from: FROM, to: TO });

    expect(m.kpis.totalCalls).toBe(3); // c4 excluded
    expect(m.kpis.outboundCalls).toBe(2);
    expect(m.kpis.inboundCalls).toBe(1);
    expect(m.kpis.answeredCalls).toBe(2); // answered + completed
    expect(m.kpis.connectRate).toBeCloseTo(2 / 3);
    expect(m.kpis.talkTimeSec).toBe(180); // 120 + 0 + 60
    expect(m.kpis.smsSent).toBe(1);
    expect(m.kpis.contactsReached).toBe(2);
    expect(m.kpis.dealsInfluenced).toBe(1); // only d1's contact had activity
  });

  it('builds a per-day series and per-agent breakdown', async () => {
    await seed();
    const m = await computeMetrics({ from: FROM, to: TO });

    const june10 = m.series.find((d) => d.date === '2026-06-10');
    expect(june10?.calls).toBe(2);
    expect(june10?.sms).toBe(1);

    expect(m.agents).toHaveLength(1);
    expect(m.agents[0].calls).toBe(3);
    expect(m.agents[0].answered).toBe(2);

    const qualified = m.funnel.find((s) => s.stage === 'qualified');
    expect(qualified?.count).toBe(2);
    expect(qualified?.amount).toBe(75000);
  });

  it('returns zeroed KPIs when there is no data', async () => {
    const m = await computeMetrics({ from: FROM, to: TO });
    expect(m.kpis.totalCalls).toBe(0);
    expect(m.kpis.connectRate).toBe(0);
    expect(m.series).toHaveLength(0);
  });
});
