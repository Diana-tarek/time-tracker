import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import env from '../config.ts';
import { authenticate } from '../lib/auth.ts';
import { admin, anonClient } from '../lib/supabase.ts';
import { HttpError, unwrap } from '../lib/errors.ts';

const email = z.email().max(200);
const password = z.string().min(8, 'Password needs at least 8 characters').max(72);

async function signIn(credentials: { email: string; password: string }) {
  const { data, error } = await anonClient().auth.signInWithPassword(credentials);
  if (error || !data.session) throw new HttpError(401, 'Wrong email or password');
  return { token: data.session.access_token, expiresAt: data.session.expires_at! };
}

export default async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (req, reply) => {
    const body = z.object({ name: z.string().trim().min(1).max(100), email, password }).parse(req.body);
    const { data, error } = await admin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { name: body.name },
    });
    if (error) throw new HttpError(400, error.message);
    // set the role after sign-up so the JWT role claim is written by our database trigger
    unwrap(await admin.from('profiles').update({ role: 'employee' }).eq('id', data.user.id).select('id').single());
    reply.code(201);
    return signIn(body);
  });

  app.post('/auth/login', async (req) => signIn(z.object({ email, password: z.string().min(1) }).parse(req.body)));

  app.post('/auth/forgot-password', async (req) => {
    const body = z.object({ email }).parse(req.body);
    const { error } = await anonClient().auth.resetPasswordForEmail(body.email, {
      redirectTo: `${env.DASHBOARD_URL}/reset-password`,
    });
    if (error) req.log.warn(error.message);
    // same answer whether or not the account exists
    return { message: 'If that account exists, a reset link has been sent.' };
  });

  app.get('/auth/me', { preHandler: authenticate }, async (req) => req.user);

  app.post('/auth/me/avatar', { preHandler: authenticate, bodyLimit: 4_000_000 }, async (req) => {
    const body = z
      .object({ mimeType: z.enum(['image/jpeg', 'image/png']), base64: z.base64().max(3_500_000) })
      .parse(req.body);
    const path = `${req.user.id}/avatar`;
    const upload = await admin.storage
      .from('avatars')
      .upload(path, Buffer.from(body.base64, 'base64'), { contentType: body.mimeType, upsert: true });
    if (upload.error) throw new Error(upload.error.message);
    const url = `${admin.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    unwrap(await admin.from('profiles').update({ avatar_url: url }).eq('id', req.user.id).select('id').single());
    return { avatar_url: url };
  });
}
