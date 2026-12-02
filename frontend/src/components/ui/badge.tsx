import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const tones = {
  neutral: 'border-slate-200 bg-slate-50 text-slate-600',
  brand: 'border-brand/10 bg-brand-50 text-brand-dark',
  accent: 'border-orange/15 bg-orange-50 text-orange-dark',
  success: 'border-ok/15 bg-ok/10 text-ok-text',
  dark: 'border-white/15 bg-white/10 text-white',
};

export function Badge({ className, tone = 'neutral', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold leading-none', tones[tone], className)} {...props} />;
}
