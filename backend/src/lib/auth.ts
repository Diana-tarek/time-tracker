import type { FastifyRequest } from 'fastify';
import type { SupabaseClient } from '@supabase/supabase-js';
import { admin, userClient } from './supabase.ts';
import { HttpError, unwrap } from './errors.ts';

export type Role = 'employee' | 'manager' | 'admin';
export interface Profile {
  id: string;
  name: string;
  email: string;
  role: Role;
  weekly_target_hours: number;
  avatar_url: string | null;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: Profile;
    db: SupabaseClient;
  }
}

export async function authenticate(req: FastifyRequest) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Missing access token');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Session expired, please sign in again');
  const profile = unwrap(await admin.from('profiles').select('*').eq('id', data.user.id).single());
  req.user = { ...profile, email: data.user.email ?? '' };
  req.db = userClient(token);
}

export async function requireStaff(req: FastifyRequest) {
  await authenticate(req);
  if (req.user.role === 'employee') throw new HttpError(403, 'Admin or manager access required');
}
