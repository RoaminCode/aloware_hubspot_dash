import { useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useSync } from './api/client.js';
import { DateRangePicker, lastNDays, type DateRange } from './components/DateRangePicker.js';
import { Activity } from './pages/Activity.js';
import { Agents } from './pages/Agents.js';
import { Overview } from './pages/Overview.js';

const NAV = [
  { to: '/overview', label: 'Overview' },
  { to: '/agents', label: 'Sales Coaches' },
  { to: '/activity', label: 'Activity' },
];

function SyncButton() {
  const sync = useSync();
  return (
    <button
      onClick={() => sync.mutate()}
      disabled={sync.isPending}
      className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
    >
      {sync.isPending ? 'Syncing…' : 'Sync now'}
    </button>
  );
}

export default function App() {
  const [range, setRange] = useState<DateRange>(() => lastNDays(30));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Aloware + HubSpot Dashboard</h1>
          <p className="text-sm text-slate-500">Sales Coach call &amp; SMS activity, tied to HubSpot deals.</p>
        </div>
        <div className="flex items-center gap-3">
          <DateRangePicker value={range} onChange={setRange} />
          <SyncButton />
        </div>
      </header>

      <nav className="mb-6 flex gap-1 border-b border-slate-200">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className={({ isActive }) =>
              'border-b-2 px-3 py-2 text-sm font-medium ' +
              (isActive
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800')
            }
          >
            {n.label}
          </NavLink>
        ))}
      </nav>

      <Routes>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route path="/overview" element={<Overview range={range} />} />
        <Route path="/agents" element={<Agents range={range} />} />
        <Route path="/activity" element={<Activity />} />
      </Routes>
    </div>
  );
}
