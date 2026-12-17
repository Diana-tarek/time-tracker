import { DateTime } from 'luxon';
import env from './config.ts';
import { admin } from './lib/supabase.ts';
import { unwrap } from './lib/errors.ts';

const password = process.env.SEED_PASSWORD ?? 'Demo!12345';
const DOMAIN = '@demo.orderking.test';
const people = [
  { email: 'admin', name: 'Mona Adel', role: 'admin' },
  { email: 'employee', name: 'Omar Hassan', role: 'employee' },
  { email: 'sara', name: 'Sara Nabil', role: 'employee' },
  { email: 'youssef', name: 'Youssef Ali', role: 'employee' },
  { email: 'nour', name: 'Nour Ibrahim', role: 'employee' },
  { email: 'karim', name: 'Karim Samy', role: 'employee' },
] as const;

// only removes previously seeded demo accounts (rows cascade)
const existing = await admin.auth.admin.listUsers({ perPage: 1000 });
if (existing.error) throw existing.error;
for (const u of existing.data.users) {
  if (u.email?.endsWith(DOMAIN)) await admin.auth.admin.deleteUser(u.id);
}

const ids: Record<string, string> = {};
for (const p of people) {
  const { data, error } = await admin.auth.admin.createUser({
    email: p.email + DOMAIN, password, email_confirm: true, user_metadata: { name: p.name },
  });
  if (error) throw error;
  ids[p.email] = data.user.id;
  unwrap(await admin.from('profiles').update({ role: p.role }).eq('id', data.user.id).select('id').single());
}

const today = DateTime.now().setZone(env.APP_TIMEZONE).startOf('day');
const iso = (d: DateTime) => d.toUTC().toISO()!;
const staff = people.filter((p) => p.role === 'employee');

for (const [i, person] of staff.entries()) {
  for (let offset = -14; offset <= 7; offset++) {
    const day = today.plus({ days: offset });
    // past weeks follow the Sunday-Thursday week; upcoming days always have a shift for the demo
    if (offset < 0 && (day.weekday === 5 || day.weekday === 6)) continue;
    const start = day.set({ hour: 9 });
    const shift = unwrap(await admin.from('shifts').insert({
      user_id: ids[person.email], planned_start: iso(start), planned_end: iso(start.plus({ hours: 8, minutes: 30 })),
      location: i % 2 ? 'Nasr City Branch' : 'Maadi Branch',
    }).select('id').single());

    const n = Math.abs(offset) + i;
    // the demo employee is left free today so you can clock in live
    const runningToday = offset === 0 && person.email !== 'employee' && i < 3 && DateTime.now() > start.plus({ minutes: 30 });
    if (offset >= 0 && !runningToday) continue;

    const clockIn = start.plus({ minutes: n % 4 === 0 ? 18 : -(n % 5) }); // some late arrivals
    const clockOut = runningToday ? null : start.plus({ minutes: n % 3 === 0 ? 630 : 512 }); // some overtime
    const entry = unwrap(await admin.from('time_entries').insert({
      user_id: ids[person.email], shift_id: shift.id, clock_in: iso(clockIn),
      clock_out: clockOut && iso(clockOut), status: offset < -3 ? 'approved' : 'pending',
    }).select('id').single());

    if (clockOut && n % 7 !== 0) { // a few missed breaks trigger the break rule
      const breakStart = start.plus({ hours: 4 });
      unwrap(await admin.from('breaks').insert({
        time_entry_id: entry.id, start_at: iso(breakStart), end_at: iso(breakStart.plus({ minutes: 30 })),
      }).select('id'));
    }
  }
}

console.log(`Seed complete. Admin: admin${DOMAIN}  Employee: employee${DOMAIN}  Password: ${password}`);
