import { createClient } from '@supabase/supabase-js';
import env from '../config.ts';

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Service-role client: bypasses RLS. Used only for writes, after the API has authorised the request. */
export const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, options);

/** Fresh anonymous client for sign-in flows (never shares a session between requests). */
export const anonClient = () => createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, options);

/** Acts as the signed-in user, so Row Level Security applies to every read. */
export const userClient = (token: string) =>
  createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    ...options,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
