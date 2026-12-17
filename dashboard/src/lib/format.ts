// The dashboard shows times in the business timezone, whatever the laptop is set to.
export const ZONE = 'Africa/Cairo';
export const hours = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
export const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' });
export const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
/** YYYY-MM-DD in the business timezone */
export const isoDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: ZONE });
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

function offsetMs(utc: number) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(utc).map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!) - Math.floor(utc / 1000) * 1000;
}
/** "YYYY-MM-DDTHH:mm" wall-clock time in the business zone -> UTC ISO string */
export function fromLocalInput(value: string) {
  const guess = Date.parse(`${value}:00Z`);
  return new Date(guess - offsetMs(guess - offsetMs(guess))).toISOString();
}
export const toLocalInput = (iso: string) => `${isoDay(new Date(iso))}T${time(iso)}`;
