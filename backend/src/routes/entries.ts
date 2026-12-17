import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import { z } from 'zod';
import env from '../config.ts';
import { authenticate, requireStaff } from '../lib/auth.ts';
import { admin } from '../lib/supabase.ts';
import { HttpError, unwrap } from '../lib/errors.ts';
import { decorate, ENTRY_SELECT, loadRules, type EntryRow } from '../lib/entries.ts';
import { range } from '../lib/time.ts';

const idParams = z.object({ id: z.guid() });
const date = z.iso.date();
const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
};

async function loadEntry(id: string) {
  const row = unwrap(await admin.from('time_entries').select(ENTRY_SELECT).eq('id', id).maybeSingle()) as EntryRow;
  return decorate([row], await loadRules(admin))[0]!;
}

const openEntry = async (userId: string) =>
  (await admin.from('time_entries').select('id, clock_in').eq('user_id', userId).is('clock_out', null).maybeSingle()).data;

/** Today's planned shift that is closest to now. */
async function todaysShift(userId: string): Promise<string | null> {
  const today = DateTime.now().setZone(env.APP_TIMEZONE).toISODate()!;
  const { start, end } = range(today, today, env.APP_TIMEZONE);
  const shifts = unwrap(
    await admin.from('shifts').select('id, planned_start').eq('user_id', userId).eq('status', 'planned')
      .gte('planned_start', start).lte('planned_start', end),
  );
  const distance = (s: { planned_start: string }) => Math.abs(Date.parse(s.planned_start) - Date.now());
  return shifts.sort((a, b) => distance(a) - distance(b))[0]?.id ?? null;
}

export default async function entryRoutes(app: FastifyInstance) {
  app.post('/time-entries/clock-in', { preHandler: authenticate }, async (req, reply) => {
    if (await openEntry(req.user.id)) throw new HttpError(409, 'You are already clocked in');
    // clock_in comes from the database default: the phone's clock is never trusted
    const created = unwrap(
      await admin.from('time_entries')
        .insert({ user_id: req.user.id, shift_id: await todaysShift(req.user.id) })
        .select('id').single(),
    );
    reply.code(201);
    return loadEntry(created.id);
  });

  app.post('/time-entries/clock-out', { preHandler: authenticate }, async (req) => {
    const open = await openEntry(req.user.id);
    if (!open) throw new HttpError(409, 'You are not clocked in');
    const now = new Date().toISOString();
    unwrap(await admin.from('breaks').update({ end_at: now }).eq('time_entry_id', open.id).is('end_at', null).select('id'));
    unwrap(await admin.from('time_entries').update({ clock_out: now }).eq('id', open.id).select('id').single());
    return loadEntry(open.id); // includes deductedMinutes / breakWarning from the break rules
  });

  app.post('/time-entries/:id/breaks', { preHandler: authenticate }, async (req, reply) => {
    const { id } = idParams.parse(req.params);
    const open = await openEntry(req.user.id);
    if (open?.id !== id) throw new HttpError(409, 'Breaks can only be added to your open entry');
    const created = await admin.from('breaks').insert({ time_entry_id: id }).select('*').single();
    if (created.error?.code === '23505') throw new HttpError(409, 'A break is already running');
    reply.code(201);
    return unwrap(created);
  });

  app.patch('/breaks/:id/end', { preHandler: authenticate }, async (req) => {
    const { id } = idParams.parse(req.params);
    // RLS-scoped read: someone else's break is simply invisible
    const found = unwrap(
      await req.db.from('breaks').select('id, end_at, entry:time_entries!inner(user_id)').eq('id', id).maybeSingle(),
    ) as unknown as { end_at: string | null; entry: { user_id: string } };
    if (found.entry.user_id !== req.user.id) throw new HttpError(404, 'Not found');
    if (found.end_at) throw new HttpError(409, 'Break already ended');
    return unwrap(await admin.from('breaks').update({ end_at: new Date().toISOString() }).eq('id', id).select('*').single());
  });

  app.get('/time-entries/my', { preHandler: authenticate }, async (req) => {
    const q = z.object(paging).parse(req.query);
    const from = (q.page - 1) * q.limit;
    const res = await req.db.from('time_entries').select(ENTRY_SELECT, { count: 'exact' })
      .eq('user_id', req.user.id).order('clock_in', { ascending: false }).range(from, from + q.limit - 1);
    const rows = unwrap(res) as EntryRow[];
    return { items: decorate(rows, await loadRules(req.db)), page: q.page, limit: q.limit, total: res.count ?? 0 };
  });

  app.get('/time-entries', { preHandler: requireStaff }, async (req) => {
    const q = z
      .object({
        ...paging,
        user_id: z.guid().optional(),
        status: z.enum(['pending', 'approved', 'corrected']).optional(),
        from: date.optional(),
        to: date.optional(),
      })
      .parse(req.query);
    let query = req.db.from('time_entries').select(ENTRY_SELECT, { count: 'exact' });
    if (q.user_id) query = query.eq('user_id', q.user_id);
    if (q.status) query = query.eq('status', q.status);
    if (q.from) query = query.gte('clock_in', range(q.from, q.from, env.APP_TIMEZONE).start);
    if (q.to) query = query.lte('clock_in', range(q.to, q.to, env.APP_TIMEZONE).end);
    const offset = (q.page - 1) * q.limit;
    const res = await query.order('clock_in', { ascending: false }).range(offset, offset + q.limit - 1);
    const rows = unwrap(res) as EntryRow[];
    return { items: decorate(rows, await loadRules(req.db)), page: q.page, limit: q.limit, total: res.count ?? 0 };
  });

  app.patch('/time-entries/:id', { preHandler: requireStaff }, async (req) => {
    const { id } = idParams.parse(req.params);
    const body = z
      .object({
        clock_in: z.iso.datetime({ offset: true }),
        clock_out: z.iso.datetime({ offset: true }),
        correction_note: z.string().trim().min(3, 'A correction note is required').max(500),
      })
      .refine((b) => Date.parse(b.clock_out) > Date.parse(b.clock_in), 'Clock-out must be after clock-in')
      .refine((b) => Date.parse(b.clock_out) <= Date.now() + 60_000, 'Clock-out cannot be in the future')
      .parse(req.body);
    unwrap(
      await admin.from('time_entries')
        .update({ ...body, status: 'corrected', corrected_by: req.user.id })
        .eq('id', id).select('id').maybeSingle(),
    );
    unwrap(await admin.from('breaks').update({ end_at: body.clock_out }).eq('time_entry_id', id).is('end_at', null).select('id'));
    return loadEntry(id);
  });

  app.patch('/time-entries/:id/approve', { preHandler: requireStaff }, async (req) => {
    const { id } = idParams.parse(req.params);
    const entry = await loadEntry(id);
    if (!entry.clock_out) throw new HttpError(409, 'Cannot approve a running entry');
    unwrap(await admin.from('time_entries').update({ status: 'approved' }).eq('id', id).select('id').single());
    return loadEntry(id);
  });
}
