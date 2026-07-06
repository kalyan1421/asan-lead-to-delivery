import type { HeatmapDay } from '@/lib/types';

function bucketClass(count: number, max: number): string {
  if (count === 0) return 'bg-surface-sunken';
  const ratio = count / max;
  if (ratio > 0.75) return 'bg-rust';
  if (ratio > 0.5) return 'bg-rust/70';
  if (ratio > 0.25) return 'bg-rust/40';
  return 'bg-rust/20';
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** GitHub-contributions-style grid: leads added per day. `data` may be sparse — zero-count days are filled in here. */
export function LeadHeatmap({ data }: { data: HeatmapDay[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-ink-faint">No leads in this range.</p>;
  }

  const byDate = new Map(data.map((d) => [d.date, d.count]));
  const start = new Date(`${data[0].date}T00:00:00`);
  const end = new Date(`${data[data.length - 1].date}T00:00:00`);

  // Pad to full weeks (Sun–Sat columns) so the grid lines up cleanly.
  const gridStart = new Date(start);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());
  const gridEnd = new Date(end);
  gridEnd.setDate(gridEnd.getDate() + (6 - gridEnd.getDay()));

  const days: { date: string; count: number }[] = [];
  for (let d = new Date(gridStart); d <= gridEnd; d.setDate(d.getDate() + 1)) {
    const date = ymd(d);
    days.push({ date, count: byDate.get(date) ?? 0 });
  }

  const weeks: { date: string; count: number }[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const max = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="flex gap-[3px] overflow-x-auto pb-1">
      {weeks.map((week, i) => (
        <div key={i} className="flex flex-col gap-[3px]">
          {week.map((day) => (
            <div
              key={day.date}
              title={`${day.date}: ${day.count} lead${day.count === 1 ? '' : 's'}`}
              className={`h-[11px] w-[11px] rounded-[2px] ${bucketClass(day.count, max)}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
