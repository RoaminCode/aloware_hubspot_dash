import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMetrics } from '../api/client.js';
import type { DateRange } from '../components/DateRangePicker.js';
import { KpiCard } from '../components/KpiCard.js';
import { formatDuration, formatNumber, formatPercent } from '../lib/format.js';

const STAGE_COLORS = ['#0f172a', '#1e40af', '#0369a1', '#0d9488', '#65a30d', '#ca8a04', '#b91c1c'];

export function Overview({ range }: { range: DateRange }) {
  const { data, isLoading, error } = useMetrics(range);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox message={(error as Error)?.message} />;

  const { kpis, series, funnel } = data;
  const chartData = series.map((d) => ({ ...d, label: d.date.slice(5) }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Total calls" value={formatNumber(kpis.totalCalls)} />
        <KpiCard label="Connect rate" value={formatPercent(kpis.connectRate)} hint={`${kpis.answeredCalls} answered`} />
        <KpiCard label="Talk time" value={formatDuration(kpis.talkTimeSec)} />
        <KpiCard label="SMS sent" value={formatNumber(kpis.smsSent)} />
        <KpiCard label="Contacts reached" value={formatNumber(kpis.contactsReached)} />
        <KpiCard label="Deals influenced" value={formatNumber(kpis.dealsInfluenced)} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Calls & SMS over time">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="calls" stroke="#1e40af" strokeWidth={2} dot={false} name="Calls" />
              <Line type="monotone" dataKey="sms" stroke="#0d9488" strokeWidth={2} dot={false} name="SMS" />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Deal stage funnel">
          {funnel.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={funnel} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="stage" width={120} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Deals">
                  {funnel.map((_, i) => (
                    <Cell key={i} fill={STAGE_COLORS[i % STAGE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-slate-700">{title}</h2>
      {children}
    </div>
  );
}

export function Loading() {
  return <div className="p-8 text-center text-slate-400">Loading…</div>;
}

export function Empty() {
  return <div className="flex h-[280px] items-center justify-center text-slate-400">No data yet</div>;
}

export function ErrorBox({ message }: { message?: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
      Failed to load data. {message ?? ''} Is the API server running?
    </div>
  );
}
