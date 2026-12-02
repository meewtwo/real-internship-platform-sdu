import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  size?: ModalSize;
  children: ReactNode;
  footer?: ReactNode;
  /** Prevent closing while a submission is in flight. */
  busy?: boolean;
}

/**
 * Shared accessible modal dialog (Radix Dialog: focus trap, Esc & backdrop close, scroll lock, mobile support).
 * Every same-page popup uses this exact header / scrollable body / sticky footer structure.
 */
export function Modal({ open, onOpenChange, title, subtitle, size = 'md', children, footer, busy = false }: ModalProps) {
  const { t } = useTranslation();
  const handleChange = (next: boolean) => {
    if (!next && busy) return;
    onOpenChange(next);
  };
  return (
    <Dialog.Root open={open} onOpenChange={handleChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[65] bg-navy-deep/50 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={subtitle ? undefined : undefined}
          onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
          onPointerDownOutside={(e) => { if (busy) e.preventDefault(); }}
          className={cn(
            'pop-in fixed left-1/2 top-1/2 z-[70] flex max-h-[min(90dvh,860px)] w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-float outline-none',
            SIZE_CLASS[size],
          )}
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="text-[17px] font-extrabold leading-snug tracking-[-0.015em] text-navy sm:text-[18px]">
                {title}
              </Dialog.Title>
              {subtitle && (
                <Dialog.Description className="mt-0.5 text-[13px] leading-5 text-muted">
                  {subtitle}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={busy}
                aria-label={t('close')}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-slate-100 hover:text-navy disabled:opacity-40"
              >
                <X size={18} aria-hidden />
              </button>
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            {children}
          </div>

          {footer && (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-slate-50/70 px-5 py-3.5 sm:px-6">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
