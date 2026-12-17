import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase.ts';
import { useToast } from '../components/ui.tsx';

/** Target of the Supabase password-reset email (works for employees and admins). */
export default function ResetPassword() {
  const toast = useToast();
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return toast(error.message, true);
    await supabase.auth.signOut();
    setDone(true);
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      {done ? (
        <p className="card">Password updated. You can sign in with it now.</p>
      ) : (
        <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8">
          <h1 className="text-xl font-bold">Choose a new password</h1>
          <input className="input" name="password" type="password" minLength={8} required placeholder="At least 8 characters" />
          <button className="btn w-full">Save password</button>
        </form>
      )}
    </main>
  );
}
