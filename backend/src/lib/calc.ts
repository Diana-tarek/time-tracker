/** Pure business rules. No database access, so they are easy to unit test. */
export interface BreakRow { id: string; start_at: string; end_at: string | null }
export interface Rule { min_work_minutes: number; required_break_minutes: number }

export const DAILY_OVERTIME_MINUTES = 8 * 60;
export const LATE_GRACE_MINUTES = 5;

const ms = (iso: string) => new Date(iso).getTime();

export function calculate(
  clockIn: string,
  clockOut: string | null,
  breaks: BreakRow[],
  rules: Rule[],
  now: Date = new Date(),
) {
  const start = ms(clockIn);
  const end = clockOut ? ms(clockOut) : now.getTime();
  // breaks are clamped to the entry, so an admin correction can never produce negative time
  const breakMs = breaks.reduce((sum, b) => {
    const from = Math.max(ms(b.start_at), start);
    const to = Math.min(b.end_at ? ms(b.end_at) : end, end);
    return sum + Math.max(0, to - from);
  }, 0);

  const breakMinutes = Math.floor(breakMs / 60000);
  const grossMinutes = Math.max(0, Math.floor((end - start) / 60000));
  const netMinutes = Math.max(0, grossMinutes - breakMinutes);
  const requiredBreakMinutes = rules
    .filter((r) => netMinutes > r.min_work_minutes)
    .reduce((max, r) => Math.max(max, r.required_break_minutes), 0);
  const shortfall = Math.max(0, requiredBreakMinutes - breakMinutes);
  // the missing break is deducted once the entry is closed; while open we only warn
  const deductedMinutes = clockOut ? shortfall : 0;

  return {
    breakMinutes,
    requiredBreakMinutes,
    deductedMinutes,
    breakWarning: shortfall > 0,
    workedMinutes: Math.max(0, netMinutes - deductedMinutes),
  };
}

export const overtime = (dayMinutes: number) => Math.max(0, dayMinutes - DAILY_OVERTIME_MINUTES);

export const isLate = (clockIn: string, plannedStart: string) =>
  ms(clockIn) - ms(plannedStart) > LATE_GRACE_MINUTES * 60000;

/** CSV cell: quoted, and protected against spreadsheet formula injection. */
export function csvCell(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
