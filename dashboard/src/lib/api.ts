import { supabase } from './supabase.ts';

const BASE = (import.meta.env.VITE_API_URL as string) ?? 'http://localhost:3000';

export interface Me { id: string; name: string; email: string; role: 'employee' | 'manager' | 'admin' }
export interface Employee { id: string; name: string; role: string; weekly_target_hours: number }
export interface Entry {
  id: string; user_id: string; clock_in: string; clock_out: string | null; day: string;
  status: 'pending' | 'approved' | 'corrected'; correction_note: string | null;
  workedMinutes: number; breakMinutes: number; deductedMinutes: number; overtimeMinutes: number;
  late: boolean; breakWarning: boolean; profile: { name: string } | null;
}
export interface Shift {
  id: string; user_id: string; planned_start: string; planned_end: string; location: string;
  status: 'planned' | 'cancelled';
}
export interface Summary {
  from: string; to: string;
  rows: { employee: string; period: string; workedMinutes: number; overtimeMinutes: number; lateArrivals: number }[];
  kpis: { clockedInNow: number; minutesThisWeek: number; overtimeMinutesThisWeek: number; lateToday: number };
  active: { id: string; name: string; clock_in: string; onBreak: boolean }[];
}

async function send(path: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      authorization: `Bearer ${data.session?.access_token ?? ''}`,
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    if (res.status === 401) await supabase.auth.signOut();
    throw new Error(body?.message ?? `Request failed (${res.status})`);
  }
  return res;
}

export const api = {
  get: async <T,>(path: string) => (await send(path)).json() as Promise<T>,
  post: async <T,>(path: string, body: unknown) =>
    (await send(path, { method: 'POST', body: JSON.stringify(body) })).json() as Promise<T>,
  patch: async <T,>(path: string, body?: unknown) =>
    (await send(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined })).json() as Promise<T>,
  download: async (path: string, filename: string) => {
    const url = URL.createObjectURL(await (await send(path)).blob());
    Object.assign(document.createElement('a'), { href: url, download: filename }).click();
    URL.revokeObjectURL(url);
  },
};
