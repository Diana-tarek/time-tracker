import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router';
import { api, type Me } from './lib/api.ts';
import { supabase } from './lib/supabase.ts';
import { Toasts } from './components/ui.tsx';
import Dashboard from './pages/Dashboard.tsx';
import Login from './pages/Login.tsx';
import ResetPassword from './pages/ResetPassword.tsx';
import ShiftsReports from './pages/ShiftsReports.tsx';
import TimeEntries from './pages/TimeEntries.tsx';
import './index.css';

const readTheme = () => { try { return localStorage.getItem('theme') === 'dark'; } catch { return false; } };

function Shell() {
  const [userId, setUserId] = useState<string | null>();
  const [me, setMe] = useState<Me>();
  const [notice, setNotice] = useState('');
  const [dark, setDark] = useState(readTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage unavailable */ }
  }, [dark]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMe(undefined);
    if (!userId) return;
    api.get<Me>('/auth/me')
      .then(async (profile) => {
        if (profile.role === 'employee') {
          setNotice('This dashboard is for managers and admins. Please use the mobile app.');
          await supabase.auth.signOut();
        } else { setNotice(''); setMe(profile); }
      })
      .catch(async (e: Error) => { setNotice(e.message); await supabase.auth.signOut(); });
  }, [userId]);

  if (userId === undefined || (userId && !me)) return <div className="grid min-h-screen place-items-center text-muted">Loading…</div>;
  if (!me) return <Login notice={notice} />;

  const link = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${isActive ? 'bg-brand text-white' : 'text-muted hover:bg-bg'}`;

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex gap-1 overflow-x-auto border-line bg-card p-3 md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-r">
        <p className="hidden px-3 py-3 text-lg font-bold md:block">⏱ TimeTracker</p>
        <NavLink to="/" end className={link}>Dashboard</NavLink>
        <NavLink to="/entries" className={link}>Time entries</NavLink>
        <NavLink to="/shifts" className={link}>Shifts & reports</NavLink>
        <div className="flex items-center gap-2 md:mt-auto md:flex-col md:items-stretch">
          <p className="hidden px-3 text-xs text-muted md:block">{me.name} · {me.role}</p>
          <button className="btn-ghost whitespace-nowrap" onClick={() => setDark(!dark)}>{dark ? 'Light mode' : 'Dark mode'}</button>
          <button className="btn-ghost whitespace-nowrap" onClick={() => void supabase.auth.signOut()}>Sign out</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/entries" element={<TimeEntries />} />
          <Route path="/shifts" element={<ShiftsReports />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Toasts>
      <BrowserRouter>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<Shell />} />
        </Routes>
      </BrowserRouter>
    </Toasts>
  </StrictMode>,
);
