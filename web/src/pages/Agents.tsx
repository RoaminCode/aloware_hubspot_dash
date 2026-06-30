import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMetrics } from '../api/client.js';
import type { DateRange } from '../components/DateRangePicker.js';
import { formatDuration, formatPercent } from '../lib/format.js';
import { Empty, ErrorBox, Loading, Panel } from './Overview.js';

export function Agents({ range }: { range: DateRange }) {
  const { data, isLoading, error } = useMetrics(range);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox message={(error as Error)?.message} />;

  const { agents } = data;
  if (agents.length === 0) {
    return (
      <Panel title="Per Sales Coach">
        <Empty />
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Calls by Sales Coach">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={agents} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="calls" fill="#1e40af" name="Calls" />
            <Bar dataKey="answered" fill="#0d9488" name="Answered" />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Per Sales Coach detail">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Sales Coach</th>
                <th className="py-2 pr-4 font-medium">Calls</th>
                <th className="py-2 pr-4 font-medium">Answered</th>
                <th className="py-2 pr-4 font-medium">Connect rate</th>
                <th className="py-2 pr-4 font-medium">Talk time</th>
                <th className="py-2 pr-4 font-medium">SMS</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.agentId} className="border-b border-slate-100">
                  <td className="py-2 pr-4 font-medium text-slate-800">{a.name}</td>
                  <td className="py-2 pr-4">{a.calls}</td>
                  <td className="py-2 pr-4">{a.answered}</td>
                  <td className="py-2 pr-4">{formatPercent(a.connectRate)}</td>
                  <td className="py-2 pr-4">{formatDuration(a.talkTimeSec)}</td>
                  <td className="py-2 pr-4">{a.sms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
