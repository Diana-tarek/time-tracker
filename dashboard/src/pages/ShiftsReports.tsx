import { useState, type FormEvent } from 'react';
import { api, type Employee, type Shift, type Summary } from '../lib/api.ts';
import { addDays, dayLabel, fromLocalInput, hours, isoDay, mondayOf, time } from '../lib/format.ts';
import { PageTitle, State, useLoad, useToast } from '../components/ui.tsx';

type Cell = { user: Employee; day: string; shift?: Shift };

export default function ShiftsReports() {
  const toast = useToast();
  const [week, setWeek] = useState(mondayOf(isoDay(new Date())));
  const [cell, setCell] = useState<Cell>();
  const [group, setGroup] = useState<'day' | 'week' | 'month'>('week');
  const [from, setFrom] = useState(addDays(isoDay(new Date()), -14));
  const [to, setTo] = useState(isoDay(new Date()));
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));

  const planner = useLoad(async () => {
    const [employees, shifts] = await Promise.all([
      api.get<Employee[]>('/employees'),
      api.get<Shift[]>(`/shifts?from=${week}&to=${addDays(week, 6)}`),
    ]);
    return { employees: employees.filter((e) => e.role === 'employee'), shifts };
  }, [week]);
  const reportQuery = `group=${group}&from=${from}&to=${to}`;
  const report = useLoad(() => api.get<Summary>(`/reports/summary?${reportQuery}`), [reportQuery]);

  async function run(work: () => Promise<unknown>, message: string) {
    try { await work(); toast(message); setCell(undefined); planner.reload(); }
    catch (e) { toast((e as Error).message, true); }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      user_id: cell!.user.id,
      planned_start: fromLocalInput(`${cell!.day}T${f.get('start')}`),
      planned_end: fromLocalInput(`${cell!.day}T${f.get('end')}`),
      location: String(f.get('location')),
    };
    void run(
      () => (cell!.shift ? api.patch(`/shifts/${cell!.shift.id}`, { ...body, status: 'planned' }) : api.post('/shifts', body)),
      cell!.shift ? 'Shift updated' : 'Shift created',
    );
  }

  return (
    <>
      <PageTitle title="Shifts & reports">
        <div className="flex items-center gap-2 text-sm">
          <button className="btn-ghost" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">←</button>
          <span className="font-medium">{dayLabel(week)} – {dayLabel(addDays(week, 6))}</span>
          <button className="btn-ghost" onClick={() => setWeek(addDays(week, 7))} aria-label="Next week">→</button>
        </div>
      </PageTitle>

      <State error={planner.error} loading={!planner.data} onRetry={planner.reload}
        empty={planner.data?.employees.length === 0 && 'No employees yet.'}>
        <div className="card mb-8 overflow-x-auto p-0">
          <table className="w-full min-w-[820px] table-fixed text-sm">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th className="w-36 px-3 py-3 text-left">Employee</th>
                {days.map((d) => <th key={d} className="px-1 py-3">{dayLabel(d)}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {planner.data?.employees.map((user) => (
                <tr key={user.id}>
                  <td className="px-3 py-2 font-medium">{user.name}</td>
                  {days.map((day) => {
                    const shift = planner.data?.shifts.find(
                      (s) => s.user_id === user.id && s.status === 'planned' && isoDay(new Date(s.planned_start)) === day,
                    );
                    return (
                      <td key={day} className="p-1">
                        <button onClick={() => setCell({ user, day, shift })}
                          className={`h-12 w-full cursor-pointer rounded-lg text-xs ${shift ? 'bg-brand/10 font-semibold text-brand hover:bg-brand/20' : 'border border-dashed border-line text-muted hover:border-brand'}`}>
                          {shift ? <>{time(shift.planned_start)}–{time(shift.planned_end)}<br /><span className="font-normal">{shift.location.replace(' Branch', '')}</span></> : '+'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </State>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-bold">Hours report</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label><span className="label">Group by</span>
            <select className="input" value={group} onChange={(e) => setGroup(e.target.value as typeof group)}>
              <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
            </select>
          </label>
          <label><span className="label">From</span><input type="date" className="input" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
          <label><span className="label">To</span><input type="date" className="input" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
          <button className="btn" onClick={() => api.download(`/reports/export?${reportQuery}`, `report-${from}-${to}.csv`)
            .then(() => toast('CSV downloaded')).catch((e: Error) => toast(e.message, true))}>Export CSV</button>
        </div>
      </div>
      <State error={report.error} loading={!report.data} onRetry={report.reload}
        empty={report.data?.rows.length === 0 && 'No hours recorded in this period.'}>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs text-muted uppercase">
              <tr>{['Employee', 'Period', 'Hours', 'Overtime', 'Late arrivals'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.data?.rows.map((r) => (
                <tr key={r.employee + r.period}>
                  <td className="px-4 py-2.5 font-medium">{r.employee}</td>
                  <td className="px-4 py-2.5">{dayLabel(r.period)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{hours(r.workedMinutes)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{hours(r.overtimeMinutes)}</td>
                  <td className="px-4 py-2.5">{r.lateArrivals}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </State>

      {cell && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4">
          <form onSubmit={save} className="card w-full max-w-sm space-y-3">
            <h2 className="text-lg font-bold">{cell.user.name} · {dayLabel(cell.day)}</h2>
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">Start</span><input name="start" type="time" className="input" required defaultValue={cell.shift ? time(cell.shift.planned_start) : '09:00'} /></label>
              <label><span className="label">End</span><input name="end" type="time" className="input" required defaultValue={cell.shift ? time(cell.shift.planned_end) : '17:30'} /></label>
            </div>
            <label className="block"><span className="label">Location</span><input name="location" className="input" required defaultValue={cell.shift?.location ?? 'Maadi Branch'} /></label>
            <div className="flex justify-between gap-2">
              {cell.shift ? (
                <button type="button" className="btn-ghost text-rose-500"
                  onClick={() => void run(() => api.patch(`/shifts/${cell.shift!.id}`, { status: 'cancelled' }), 'Shift cancelled')}>Cancel shift</button>
              ) : <span />}
              <div className="flex gap-2">
                <button type="button" className="btn-ghost" onClick={() => setCell(undefined)}>Close</button>
                <button className="btn">Save</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
