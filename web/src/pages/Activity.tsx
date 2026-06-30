import { useActivity } from '../api/client.js';
import { formatDateTime, formatDuration } from '../lib/format.js';
import { Empty, ErrorBox, Loading, Panel } from './Overview.js';

function Badge({ type, direction }: { type: 'call' | 'sms'; direction: string }) {
  const isCall = type === 'call';
  const color = isCall ? 'bg-blue-100 text-blue-700' : 'bg-teal-100 text-teal-700';
  const arrow = direction === 'inbound' ? '↓' : direction === 'outbound' ? '↑' : '•';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>
      {arrow} {type.toUpperCase()}
    </span>
  );
}

export function Activity() {
  const { data, isLoading, error } = useActivity(100);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox message={(error as Error)?.message} />;

  return (
    <Panel title="Recent activity (auto-refreshing)">
      {data.length === 0 ? (
        <Empty />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((item) => (
            <li key={`${item.type}-${item.id}`} className="flex items-start gap-3 py-3">
              <Badge type={item.type} direction={item.direction} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-sm">
                  <span className="font-medium text-slate-800">
                    {item.contactName ?? 'Unknown contact'}
                  </span>
                  {item.agentName ? (
                    <span className="text-slate-400">via {item.agentName}</span>
                  ) : null}
                  {item.type === 'call' && item.durationSec ? (
                    <span className="text-slate-400">· {formatDuration(item.durationSec)}</span>
                  ) : null}
                  {item.disposition ? (
                    <span className="text-slate-400">· {item.disposition}</span>
                  ) : null}
                </div>
                {item.body ? (
                  <p className="mt-0.5 truncate text-sm text-slate-500">{item.body}</p>
                ) : null}
              </div>
              <time className="shrink-0 text-xs text-slate-400">{formatDateTime(item.occurredAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
