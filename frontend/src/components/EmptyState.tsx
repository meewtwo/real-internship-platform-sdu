import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Shared empty state: icon, short title, one sentence and (optionally) the action that fixes it. */
export function EmptyState({ icon: Icon = Inbox, title, text, action, className = '' }: { icon?: LucideIcon; title?: string; text: string; action?: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-dashed border-line bg-white px-6 py-10 text-center ${className}`}>
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand" aria-hidden><Icon size={20} /></span>
      {title && <p className="mt-3 text-[15px] font-bold text-navy">{title}</p>}
      <p className={`text-[14px] text-muted ${title ? 'mt-0.5' : 'mt-3'}`}>{text}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
