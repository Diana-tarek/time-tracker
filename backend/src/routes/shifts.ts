import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import env from '../config.ts';
import { authenticate, requireStaff } from '../lib/auth.ts';
import { admin } from '../lib/supabase.ts';
import { unwrap } from '../lib/errors.ts';
import { range } from '../lib/time.ts';

const date = z.iso.date();
const timestamp = z.iso.datetime({ offset: true });
const SELECT = '*, profile:profiles(name)';
const shiftBody = z.object({
  user_id: z.guid(),
  planned_start: timestamp,
  planned_end: timestamp,
  location: z.string().trim().min(1).max(100),
});

export default async function shiftRoutes(app: FastifyInstance) {
  app.get('/shifts/my', { preHandler: authenticate }, async (req) => {
    const q = z.object({ from: date, to: date }).parse(req.query);
    const { start, end } = range(q.from, q.to, env.APP_TIMEZONE);
    return unwrap(
      await req.db.from('shifts').select('*').eq('user_id', req.user.id).eq('status', 'planned')
        .gte('planned_start', start).lte('planned_start', end).order('planned_start'),
    );
  });

  app.get('/shifts', { preHandler: requireStaff }, async (req) => {
    const q = z.object({ from: date, to: date, user_id: z.guid().optional() }).parse(req.query);
    const { start, end } = range(q.from, q.to, env.APP_TIMEZONE);
    let query = req.db.from('shifts').select(SELECT).gte('planned_start', start).lte('planned_start', end);
    if (q.user_id) query = query.eq('user_id', q.user_id);
    return unwrap(await query.order('planned_start'));
  });

  app.post('/shifts', { preHandler: requireStaff }, async (req, reply) => {
    const body = shiftBody
      .refine((s) => Date.parse(s.planned_end) > Date.parse(s.planned_start), 'End must be after start')
      .parse(req.body);
    reply.code(201);
    return unwrap(await admin.from('shifts').insert(body).select(SELECT).single());
  });

  app.patch('/shifts/:id', { preHandler: requireStaff }, async (req) => {
    const { id } = z.object({ id: z.guid() }).parse(req.params);
    const body = shiftBody
      .partial()
      .extend({ status: z.enum(['planned', 'cancelled']).optional() })
      .refine((b) => Object.keys(b).length > 0, 'Nothing to update')
      .parse(req.body);
    return unwrap(await admin.from('shifts').update(body).eq('id', id).select(SELECT).maybeSingle());
  });

  app.get('/employees', { preHandler: requireStaff }, async (req) =>
    unwrap(await req.db.from('profiles').select('id, name, role, weekly_target_hours').order('name')),
  );

  app.get('/break-rules', { preHandler: authenticate }, async (req) =>
    unwrap(await req.db.from('break_rules').select('*').order('min_work_minutes')),
  );
}
