import { useState, type FormEvent } from 'react';
import { api, type Employee, type Entry } from '../lib/api.ts';
import { dayLabel, fromLocalInput, hours, time, toLocalInput } from '../lib/format.ts';
import { Badge, PageTitle, State, useLoad, useToast } from '../components/ui.tsx';

const LIMIT = 15;

export default function TimeEntries() {
  const toast = useToast();
  const [filter, setFilter] = useState({ user_id: '', status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Entry>();
  const [busy, setBusy] = useState(false);
  const employees = useLoad(() => api.get<Employee[]>('/employees'), []);
  const { data, error, reload } = useLoad(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    Object.entries(filter).forEach(([k, v]) => v && params.set(k, v));
    return api.get<{ items: Entry[]; total: number }>(`/time-entries?${params}`);
  }, [filter, page]);

  const set = (key: keyof typeof filter, value: string) => { setFilter({ ...filter, [key]: value }); setPage(1); };

  async function act(work: () => Promise<unknown>, message: string) {
    setBusy(true);
    try { await work(); toast(message); setEditing(undefined); reload(); }
    catch (e) { toast((e as Error).message, true); }
    finally { setBusy(false); }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void act(
      () => api.patch(`/time-entries/${editing!.id}`, {
        clock_in: fromLocalInput(String(f.get('in'))),
        clock_out: fromLocalInput(String(f.get('out'))),
        correction_note: String(f.get('note')),
      }),
      'Entry corrected',
    );
  }

  return (
    <>
      <PageTitle title="Time entries" />
      <div className="card mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label><span className="label">Employee</span>
          <select className="input" value={filter.user_id} onChange={(e) => set('user_id', e.target.value)}>
            <option value="">All employees</option>
            {employees.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label><span className="label">Status</span>
          <select className="input" value={filter.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option><option value="approved">Approved</option><option value="corrected">Corrected</option>
          </select>
        </label>
        <label><span className="label">From</span><input type="date" className="input" value={filter.from} onChange={(e) => set('from', e.target.value)} /></label>
        <label><span className="label">To</span><input type="date" className="input" value={filter.to} onChange={(e) => set('to', e.target.value)} /></label>
      </div>

      <State error={error} loading={!data} onRetry={reload} empty={data?.items.length === 0 && 'No entries match these filters.'}>
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-left text-sm whitespace-nowrap">
            <thead className="border-b border-line text-xs text-muted uppercase">
              <tr>{['Employee', 'Date', 'In', 'Out', 'Break', 'Worked', 'Status', ''].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data?.items.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-medium">{e.profile?.name}</td>
                  <td className="px-4 py-3">{dayLabel(e.day)}</td>
                  <td className="px-4 py-3 tabular-nums">{time(e.clock_in)} {e.late && <Badge value="late" />}</td>
                  <td className="px-4 py-3 tabular-nums">{e.clock_out ? time(e.clock_out) : 'Running'}</td>
                  <td className="px-4 py-3">
                    {e.breakMinutes}m
                    {e.deductedMinutes > 0 && <span className="ml-1 text-xs text-amber-600" title="Required break was missing">+{e.deductedMinutes}m auto</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {hours(e.workedMinutes)}
                    {e.overtimeMinutes > 0 && <span className="ml-1 text-xs text-brand">{hours(e.overtimeMinutes)} OT</span>}
                  </td>
                  <td className="px-4 py-3" title={e.correction_note ?? ''}><Badge value={e.status} /></td>
                  <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                    <button className="btn-ghost" onClick={() => setEditing(e)}>Correct</button>
                    <button className="btn-ghost" disabled={busy || !e.clock_out || e.status === 'approved'}
                      onClick={() => void act(() => api.patch(`/time-entries/${e.id}/approve`), 'Entry approved')}>Approve</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          <span>{data?.total} entries</span>
          <div className="space-x-2">
            <button className="btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn-ghost" disabled={page * LIMIT >= (data?.total ?? 0)} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </State>

      {editing && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4">
          <form onSubmit={save} className="card w-full max-w-md space-y-3">
            <h2 className="text-lg font-bold">Correct entry · {editing.profile?.name}</h2>
            <label className="block"><span className="label">Clock in (Cairo time)</span>
              <input name="in" type="datetime-local" className="input" required defaultValue={toLocalInput(editing.clock_in)} />
            </label>
            <label className="block"><span className="label">Clock out (Cairo time)</span>
              <input name="out" type="datetime-local" className="input" required defaultValue={editing.clock_out ? toLocalInput(editing.clock_out) : ''} />
            </label>
            <label className="block"><span className="label">Correction note (required)</span>
              <textarea name="note" className="input" rows={3} required minLength={3} defaultValue={editing.correction_note ?? ''} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(undefined)}>Cancel</button>
              <button className="btn" disabled={busy}>Save correction</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
