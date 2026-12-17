import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

type Toast = { id: number; text: string; error?: boolean };
const ToastContext = createContext<(text: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function Toasts({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, error?: boolean) => {
    const id = Date.now() + Math.random();
    setItems((all) => [...all, { id, text, error }]);
    setTimeout(() => setItems((all) => all.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed right-4 bottom-4 z-50 space-y-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.error ? 'bg-rose-600' : 'bg-emerald-600'}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Loading / error / data state for a request. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load()
      .then((d) => { if (!cancelled) { setData(d); setError(''); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}

export function State({ error, loading, empty, onRetry, children }: {
  error: string; loading: boolean; empty?: string | false; onRetry: () => void; children: ReactNode;
}) {
  if (error)
    return (
      <div className="card text-center">
        <p className="mb-3 text-sm text-rose-500">{error}</p>
        <button className="btn-ghost" onClick={onRetry}>Try again</button>
      </div>
    );
  if (loading)
    return (
      <div className="card animate-pulse space-y-3" aria-label="Loading">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-8 rounded-lg bg-line" />)}
      </div>
    );
  if (empty) return <div className="card py-12 text-center text-sm text-muted">{empty}</div>;
  return <>{children}</>;
}

const tones: Record<string, string> = {
  approved: 'bg-emerald-500/15 text-emerald-600',
  pending: 'bg-amber-500/15 text-amber-600',
  corrected: 'bg-sky-500/15 text-sky-600',
  late: 'bg-rose-500/15 text-rose-600',
};
export const Badge = ({ value }: { value: string }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${tones[value] ?? 'bg-line'}`}>{value}</span>
);

export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
    {children}
  </header>
);
