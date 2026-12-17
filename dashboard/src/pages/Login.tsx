import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase.ts';
import { useToast } from '../components/ui.tsx';

export default function Login({ notice }: { notice: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')), password: String(form.get('password')),
    });
    setBusy(false);
    if (error) toast(error.message, true);
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8">
        <div>
          <h1 className="text-2xl font-bold">TimeTracker Admin</h1>
          <p className="text-sm text-muted">Managers and administrators only</p>
        </div>
        {notice && <p className="rounded-lg bg-rose-500/15 p-3 text-sm text-rose-600">{notice}</p>}
        <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" required /></label>
        <label className="block"><span className="label">Password</span><input className="input" name="password" type="password" required /></label>
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
