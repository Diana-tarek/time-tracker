import { useEffect } from 'react';
import { api, type Summary } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { hours, time } from '../lib/format.ts';
import { PageTitle, State, useLoad } from '../components/ui.tsx';

export default function Dashboard() {
  const { data, error, reload } = useLoad(() => api.get<Summary>('/reports/summary'), []);

  // live board: refetch whenever an entry or break changes, with a slow poll as a fallback
  useEffect(() => {
    const channel = supabase
      .channel('live-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries' }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaks' }, reload)
      .subscribe();
    const timer = setInterval(reload, 30_000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [reload]);

  const cards = data
    ? [
        ['Clocked in now', String(data.kpis.clockedInNow)],
        ['Hours this week', hours(data.kpis.minutesThisWeek)],
        ['Overtime this week', hours(data.kpis.overtimeMinutesThisWeek)],
        ['Late arrivals today', String(data.kpis.lateToday)],
      ]
    : [];

  return (
    <>
      <PageTitle title="Dashboard" />
      <State error={error} loading={!data} onRetry={reload}>
        <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
          {cards.map(([label, value]) => (
            <div key={label} className="card">
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <section className="card">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" /> Who is clocked in
          </h2>
          {data?.active.length === 0 && <p className="py-6 text-center text-sm text-muted">Nobody is clocked in right now.</p>}
          <ul className="divide-y divide-line">
            {data?.active.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-3 text-sm">
                <span className="font-medium">{a.name}</span>
                <span className="text-muted">
                  since {time(a.clock_in)}
                  <span className={`ml-3 rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.onBreak ? 'bg-amber-500/15 text-amber-600' : 'bg-emerald-500/15 text-emerald-600'}`}>
                    {a.onBreak ? 'On break' : 'Working'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </State>
    </>
  );
}
