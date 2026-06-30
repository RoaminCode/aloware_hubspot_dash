import { prisma } from '../db/client.js';

export interface MetricsRange {
  from: Date;
  to: Date;
}

export interface Kpis {
  totalCalls: number;
  outboundCalls: number;
  inboundCalls: number;
  answeredCalls: number;
  connectRate: number; // answered / total, 0..1
  talkTimeSec: number;
  smsSent: number;
  contactsReached: number;
  dealsInfluenced: number;
}

export interface DayPoint {
  date: string; // YYYY-MM-DD
  calls: number;
  sms: number;
  talkTimeSec: number;
}

export interface AgentBreakdown {
  agentId: string;
  name: string;
  calls: number;
  answered: number;
  connectRate: number;
  talkTimeSec: number;
  sms: number;
}

export interface StagePoint {
  stage: string;
  count: number;
  amount: number;
}

export interface MetricsResult {
  range: { from: string; to: string };
  kpis: Kpis;
  series: DayPoint[];
  agents: AgentBreakdown[];
  funnel: StagePoint[];
}

const ANSWERED = new Set(['answered', 'completed', 'connected']);

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Aggregate calls, messages, and deals for a date range into dashboard metrics.
 * Reads are scoped to [from, to] on the activity timestamps. Deal funnel is a
 * current snapshot (deals are slow-moving), while "dealsInfluenced" counts
 * deals whose contact had any call or SMS within the range.
 */
export async function computeMetrics(range: MetricsRange): Promise<MetricsResult> {
  const where = { occurredAt: { gte: range.from, lte: range.to } };

  const [calls, messages, deals, agents] = await Promise.all([
    prisma.call.findMany({ where, select: { direction: true, durationSec: true, disposition: true, occurredAt: true, agentId: true, contactId: true } }),
    prisma.message.findMany({ where, select: { direction: true, occurredAt: true, agentId: true, contactId: true } }),
    prisma.deal.findMany({ select: { stage: true, amount: true, contactId: true } }),
    prisma.agent.findMany({ select: { id: true, name: true } }),
  ]);

  // KPIs
  const outboundCalls = calls.filter((c) => c.direction === 'outbound').length;
  const inboundCalls = calls.filter((c) => c.direction === 'inbound').length;
  const answeredCalls = calls.filter((c) => c.disposition && ANSWERED.has(c.disposition.toLowerCase())).length;
  const talkTimeSec = calls.reduce((sum, c) => sum + (c.durationSec ?? 0), 0);
  const smsSent = messages.filter((m) => m.direction === 'outbound').length;

  const reachedContacts = new Set<string>();
  for (const c of calls) if (c.contactId) reachedContacts.add(c.contactId);
  for (const m of messages) if (m.contactId) reachedContacts.add(m.contactId);

  const dealsInfluenced = deals.filter(
    (d) => d.contactId && reachedContacts.has(d.contactId),
  ).length;

  const kpis: Kpis = {
    totalCalls: calls.length,
    outboundCalls,
    inboundCalls,
    answeredCalls,
    connectRate: calls.length ? answeredCalls / calls.length : 0,
    talkTimeSec,
    smsSent,
    contactsReached: reachedContacts.size,
    dealsInfluenced,
  };

  // Per-day series
  const dayMap = new Map<string, DayPoint>();
  const ensureDay = (k: string) =>
    dayMap.get(k) ?? dayMap.set(k, { date: k, calls: 0, sms: 0, talkTimeSec: 0 }).get(k)!;
  for (const c of calls) {
    const p = ensureDay(dayKey(c.occurredAt));
    p.calls++;
    p.talkTimeSec += c.durationSec ?? 0;
  }
  for (const m of messages) {
    ensureDay(dayKey(m.occurredAt)).sms++;
  }
  const series = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  // Per-agent breakdown
  const nameById = new Map(agents.map((a) => [a.id, a.name]));
  const agentMap = new Map<string, AgentBreakdown>();
  const ensureAgent = (id: string) =>
    agentMap.get(id) ??
    agentMap
      .set(id, {
        agentId: id,
        name: nameById.get(id) ?? 'Unknown',
        calls: 0,
        answered: 0,
        connectRate: 0,
        talkTimeSec: 0,
        sms: 0,
      })
      .get(id)!;
  for (const c of calls) {
    if (!c.agentId) continue;
    const a = ensureAgent(c.agentId);
    a.calls++;
    a.talkTimeSec += c.durationSec ?? 0;
    if (c.disposition && ANSWERED.has(c.disposition.toLowerCase())) a.answered++;
  }
  for (const m of messages) {
    if (!m.agentId) continue;
    ensureAgent(m.agentId).sms++;
  }
  const agentBreakdown = [...agentMap.values()]
    .map((a) => ({ ...a, connectRate: a.calls ? a.answered / a.calls : 0 }))
    .sort((a, b) => b.calls - a.calls);

  // Deal-stage funnel (snapshot)
  const stageMap = new Map<string, StagePoint>();
  for (const d of deals) {
    const stage = d.stage ?? 'unknown';
    const s = stageMap.get(stage) ?? { stage, count: 0, amount: 0 };
    s.count++;
    s.amount += d.amount ?? 0;
    stageMap.set(stage, s);
  }
  const funnel = [...stageMap.values()].sort((a, b) => b.count - a.count);

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    kpis,
    series,
    agents: agentBreakdown,
    funnel,
  };
}
