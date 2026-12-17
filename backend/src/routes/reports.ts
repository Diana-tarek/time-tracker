import type { FastifyInstance, FastifyRequest } from 'fastify';
import { DateTime } from 'luxon';
import { z } from 'zod';
import env from '../config.ts';
import { requireStaff } from '../lib/auth.ts';
import { admin } from '../lib/supabase.ts';
import { unwrap } from '../lib/errors.ts';
import { csvCell } from '../lib/calc.ts';
import { decorate, ENTRY_SELECT, loadRules, type EntryRow } from '../lib/entries.ts';
import { range } from '../lib/time.ts';

const query = z.object({
  group: z.enum(['day', 'week', 'month']).default('week'),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

async function fetchEntries(req: FastifyRequest, from: string, to: string) {
  const { start, end } = range(from, to, env.APP_TIMEZONE);
  const rows: EntryRow[] = [];
  // page through results: Supabase returns at most 1000 rows per request
  for (let offset = 0; ; offset += 1000) {
    const batch = unwrap(
      await req.db.from('time_entries').select(ENTRY_SELECT).gte('clock_in', start).lte('clock_in', end)
        .order('clock_in').range(offset, offset + 999),
    ) as EntryRow[];
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return decorate(rows, await loadRules(req.db));
}

async function buildReport(req: FastifyRequest) {
  const q = query.parse(req.query);
  const now = DateTime.now().setZone(env.APP_TIMEZONE);
  const from = q.from ?? now.startOf(q.group).toISODate()!;
  const to = q.to ?? now.endOf(q.group).toISODate()!;

  const groups = new Map<string, { employee: string; period: string; workedMinutes: number; overtimeMinutes: number; lateArrivals: number }>();
  for (const e of await fetchEntries(req, from, to)) {
    const day = DateTime.fromISO(e.day, { zone: env.APP_TIMEZONE });
    const period = day.startOf(q.group).toISODate()!;
    const key = `${e.user_id}|${period}`;
    const g = groups.get(key) ?? { employee: e.profile?.name ?? '', period, workedMinutes: 0, overtimeMinutes: 0, lateArrivals: 0 };
    g.workedMinutes += e.workedMinutes;
    g.overtimeMinutes += e.overtimeMinutes;
    g.lateArrivals += e.late ? 1 : 0;
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => b.period.localeCompare(a.period) || a.employee.localeCompare(b.employee));
  return { group: q.group, from, to, rows };
}

export default async function reportRoutes(app: FastifyInstance) {
  app.get('/reports/summary', { preHandler: requireStaff }, async (req) => {
    const report = await buildReport(req);
    const now = DateTime.now().setZone(env.APP_TIMEZONE);
    const week = await fetchEntries(req, now.startOf('week').toISODate()!, now.endOf('week').toISODate()!);
    const open = unwrap(await req.db.from('time_entries').select(ENTRY_SELECT).is('clock_out', null)) as EntryRow[];
    const active = decorate(open, await loadRules(req.db));
    return {
      ...report,
      kpis: {
        clockedInNow: active.length,
        minutesThisWeek: week.reduce((s, e) => s + e.workedMinutes, 0),
        overtimeMinutesThisWeek: week.reduce((s, e) => s + e.overtimeMinutes, 0),
        lateToday: week.filter((e) => e.late && e.day === now.toISODate()).length,
      },
      active: active.map((e) => ({
        id: e.id,
        name: e.profile?.name ?? '',
        clock_in: e.clock_in,
        onBreak: e.breaks.some((b) => !b.end_at),
      })),
    };
  });

  app.get('/reports/export', { preHandler: requireStaff }, async (req, reply) => {
    const report = await buildReport(req);
    const hours = (m: number) => (m / 60).toFixed(2);
    const csv = [
      ['Employee', 'Period starting', 'Hours', 'Overtime hours', 'Late arrivals'],
      ...report.rows.map((r) => [r.employee, r.period, hours(r.workedMinutes), hours(r.overtimeMinutes), r.lateArrivals]),
    ].map((line) => line.map(csvCell).join(',')).join('\r\n');

    const name = `report-${report.group}-${report.from}-${report.to}.csv`;
    const stored = await admin.storage.from('exports')
      .upload(`${req.user.id}/${Date.now()}-${name}`, Buffer.from(csv), { contentType: 'text/csv' });
    if (stored.error) req.log.warn(stored.error.message);

    reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${name}"`);
    return '\uFEFF' + csv;
  });
}
