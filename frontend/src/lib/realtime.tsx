import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

type Listener = () => void;
interface Sub { fn: Listener; ms: number }
interface RealtimeCtx {
  /** Re-run every subscribed listener now (after an action that changed data). */
  refresh: () => void;
  subscribe: (fn: Listener, ms: number) => () => void;
}

const Ctx = createContext<RealtimeCtx | null>(null);

/**
 * One scheduler for all background refreshes. Before this, every widget owned a setInterval
 * (bell 30 s, chat list 20 s, thread 8 s, admin badge 30 s) — up to four timers per tab, all
 * firing while the tab was hidden. Now there is at most one timer per cadence, paused when the
 * document is hidden, and one immediate revalidation when the user comes back.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const subs = useRef(new Map<symbol, Sub>());
  const timers = useRef(new Map<number, ReturnType<typeof setInterval>>());

  const fire = useCallback((ms: number) => {
    for (const s of subs.current.values()) if (s.ms === ms) s.fn();
  }, []);

  const sync = useCallback(() => {
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    const wanted = new Set([...subs.current.values()].map((s) => s.ms));
    for (const [ms, id] of timers.current) if (!visible || !wanted.has(ms)) { clearInterval(id); timers.current.delete(ms); }
    if (!visible) return;
    for (const ms of wanted) if (!timers.current.has(ms)) timers.current.set(ms, setInterval(() => fire(ms), ms));
  }, [fire]);

  const refresh = useCallback(() => { for (const s of subs.current.values()) s.fn(); }, []);

  const subscribe = useCallback((fn: Listener, ms: number) => {
    const key = Symbol('realtime');
    subs.current.set(key, { fn, ms });
    sync();
    return () => { subs.current.delete(key); sync(); };
  }, [sync]);

  useEffect(() => {
    const onVisible = () => { sync(); if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      for (const id of timers.current.values()) clearInterval(id);
      timers.current.clear();
    };
  }, [sync, refresh]);

  const value = useMemo(() => ({ refresh, subscribe }), [refresh, subscribe]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Subscribe a callback to the shared refresh scheduler. `ms` is the cadence (default 20 s). */
export function useRealtime(fn: () => void, ms = 20_000) {
  const ctx = useContext(Ctx);
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => (ctx ? ctx.subscribe(() => latest.current(), ms) : undefined), [ctx, ms]);
  return { refresh: ctx?.refresh ?? (() => undefined) };
}
