import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function postJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// --- Types mirroring the server responses ---

export interface Kpis {
  totalCalls: number;
  outboundCalls: number;
  inboundCalls: number;
  answeredCalls: number;
  connectRate: number;
  talkTimeSec: number;
  smsSent: number;
  contactsReached: number;
  dealsInfluenced: number;
}

export interface DayPoint {
  date: string;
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

export interface ActivityItem {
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

// --- Hooks ---

export function useMetrics(range: { from: string; to: string }) {
  return useQuery({
    queryKey: ['metrics', range.from, range.to],
    queryFn: () =>
      getJson<MetricsResult>(`/api/metrics?from=${range.from}&to=${range.to}`),
  });
}

export function useActivity(limit = 50) {
  return useQuery({
    queryKey: ['activity', limit],
    queryFn: () => getJson<ActivityItem[]>(`/api/activity?limit=${limit}`),
    refetchInterval: 15_000, // keep the live feed fresh
  });
}

export function useSync() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => postJson<SyncSummary>('/api/sync'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['metrics'] });
      qc.invalidateQueries({ queryKey: ['activity'] });
    },
  });
}
