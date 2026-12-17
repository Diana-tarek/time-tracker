import type { SupabaseClient } from '@supabase/supabase-js';
import env from '../config.ts';
import { unwrap } from './errors.ts';
import { calculate, isLate, overtime, type BreakRow, type Rule } from './calc.ts';
import { dayKey } from './time.ts';

export const ENTRY_SELECT =
  '*, breaks(id, start_at, end_at), shift:shifts(id, planned_start, planned_end, location), profile:profiles!time_entries_user_id_fkey(name)';

export interface EntryRow {
  id: string;
  user_id: string;
  shift_id: string | null;
  clock_in: string;
  clock_out: string | null;
  status: 'pending' | 'approved' | 'corrected';
  correction_note: string | null;
  breaks: BreakRow[];
  shift: { id: string; planned_start: string; planned_end: string; location: string } | null;
  profile: { name: string } | null;
}

export async function loadRules(db: SupabaseClient): Promise<Rule[]> {
  return unwrap(await db.from('break_rules').select('min_work_minutes, required_break_minutes'));
}

/** Adds calculated fields. Overtime is per employee per day and shown on the day's last entry. */
export function decorate(rows: EntryRow[], rules: Rule[]) {
  const dayTotals = new Map<string, number>();
  const firstOfDay = new Set<string>();
  const ascending = [...rows].sort((a, b) => a.clock_in.localeCompare(b.clock_in));

  const out = ascending.map((row) => {
    const day = dayKey(row.clock_in, env.APP_TIMEZONE);
    const key = `${row.user_id}|${day}`;
    const calc = calculate(row.clock_in, row.clock_out, row.breaks, rules);
    const late = !firstOfDay.has(key) && !!row.shift && isLate(row.clock_in, row.shift.planned_start);
    firstOfDay.add(key);
    const before = dayTotals.get(key) ?? 0;
    const after = before + calc.workedMinutes;
    dayTotals.set(key, after);
    return { ...row, ...calc, day, late, overtimeMinutes: overtime(after) - overtime(before) };
  });
  return out.reverse();
}
