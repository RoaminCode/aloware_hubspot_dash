export interface DateRange {
  from: string; // ISO
  to: string; // ISO
}

/** Build a range covering the last `days` days, ending now. */
export function lastNDays(days: number): DateRange {
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  return { from: from.toISOString(), to: to.toISOString() };
}

const PRESETS = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
];

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export function DateRangePicker({ value, onChange }: Props) {
  // Determine which preset (if any) is active by comparing the span in days.
  const spanDays = Math.round(
    (new Date(value.to).getTime() - new Date(value.from).getTime()) / (24 * 60 * 60 * 1000),
  );
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white">
      {PRESETS.map((p) => {
        const active = spanDays === p.days;
        return (
          <button
            key={p.label}
            onClick={() => onChange(lastNDays(p.days))}
            className={
              'px-3 py-1.5 text-sm font-medium ' +
              (active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')
            }
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
