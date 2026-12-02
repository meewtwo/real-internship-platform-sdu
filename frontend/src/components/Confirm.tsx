import { AlertTriangle } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type Ask = (options: string | ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<Ask>(() => Promise.resolve(false));

/**
 * Accessible replacement for window.confirm(): one styled dialog, a promise-based API and the same
 * keyboard contract everywhere (Escape cancels, the safe action is focused first).
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [state, setState] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();

  const ask = useCallback<Ask>((options) => {
    const opts = typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setState(opts);
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setState(null);
  }, []);

  useEffect(() => {
    if (!state) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state, close]);

  const value = useMemo(() => ask, [ask]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-navy-deep/45 p-4 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false); }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}
            className="pop-in w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${state.danger ? 'bg-danger/10 text-danger-text' : 'bg-brand-50 text-brand'}`} aria-hidden>
                <AlertTriangle size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-[17px] font-bold text-navy">{state.title ?? t('app:confirmTitle')}</h2>
                <p id={messageId} className="mt-1 text-[14px] leading-6 text-ink">{state.message}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button ref={cancelRef} type="button" className="inline-flex h-10 items-center justify-center rounded-lg bg-white px-4 text-[14px] font-bold text-navy ring-1 ring-inset ring-line transition hover:bg-brand-50"
                onClick={() => close(false)}>{state.cancelLabel ?? t('cancel')}</button>
              <button type="button" onClick={() => close(true)}
                className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-[14px] font-extrabold text-white transition ${state.danger ? 'bg-danger-text hover:bg-[#a82328]' : 'bg-orange-dark hover:bg-[#8f3f08]'}`}>
                {state.confirmLabel ?? t('yes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
