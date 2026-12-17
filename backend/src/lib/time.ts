import { DateTime } from 'luxon';

/** All "days" and "weeks" are business-timezone days, not UTC days. */
export const local = (iso: string, zone: string) => DateTime.fromISO(iso, { setZone: true }).setZone(zone);
export const dayKey = (iso: string, zone: string) => local(iso, zone).toISODate()!;

export function range(from: string, to: string, zone: string) {
  return {
    start: DateTime.fromISO(from, { zone }).startOf('day').toUTC().toISO()!,
    end: DateTime.fromISO(to, { zone }).endOf('day').toUTC().toISO()!,
  };
}
