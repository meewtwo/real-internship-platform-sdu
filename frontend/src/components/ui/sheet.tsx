import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

/** Accessible shadcn-style drawer used for navigation and filters on small screens. */
export function Sheet({ open, onOpenChange, trigger, title, children, side = 'right', className }: {
  open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactNode; title: string; children: ReactNode;
  side?: 'left' | 'right'; className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-navy-deep/45 backdrop-blur-sm" />
        <Dialog.Content className={cn('sheet-content fixed inset-y-0 z-50 flex w-[min(92vw,390px)] flex-col overflow-y-auto bg-white p-5 shadow-2xl outline-none', side === 'right' ? 'right-0' : 'left-0', className)} data-side={side}>
          <div className="mb-6 flex items-center justify-between gap-4">
            <Dialog.Title className="text-xl font-extrabold tracking-[-0.03em] text-navy">{title}</Dialog.Title>
            <Dialog.Close aria-label={t('close')} className="grid size-10 place-items-center rounded-full bg-slate-100 text-muted transition hover:bg-slate-200 hover:text-ink"><X size={19} /></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
