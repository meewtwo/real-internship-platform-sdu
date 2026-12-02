import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'btn-press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold tracking-[-0.01em] transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-brand text-white shadow-[0_8px_24px_-10px_rgba(63,81,181,.8)] hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-[0_12px_28px_-10px_rgba(63,81,181,.65)]',
        accent: 'bg-[#bd461d] text-white shadow-[0_8px_24px_-10px_rgba(189,70,29,.85)] hover:-translate-y-0.5 hover:bg-[#9f3714] hover:shadow-[0_12px_28px_-8px_rgba(189,70,29,.55)]',
        outline: 'border border-line bg-white text-ink shadow-sm hover:-translate-y-0.5 hover:border-brand/30 hover:bg-brand-50 hover:text-brand-dark',
        ghost: 'text-muted hover:bg-slate-100 hover:text-ink',
        soft: 'bg-brand-50 text-brand-dark hover:bg-[#e2e7ff]',
        dark: 'bg-white/10 text-white ring-1 ring-inset ring-white/20 hover:bg-white/15 hover:ring-white/35',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 rounded-lg px-3.5 text-[13px]',
        lg: 'h-13 rounded-2xl px-6 text-[15px]',
        icon: 'size-10 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export function Button({ className, variant, size, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
