import { Check, ChevronDown, Minus, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useCountUp } from '../lib/useMotion';
import { useTranslation } from 'react-i18next';
import { errText } from '../lib/errors';
import type { ApiError } from '../lib/api';
import { EmptyState } from './EmptyState';
export { EmptyState };
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';

/** Circular match gauge: arc animates in and the number counts up (both skipped for reduced motion). */
export function MatchBadge({ percent, size = 52 }: { percent: number; size?: number }) {
  const { t } = useTranslation();
  const n = useCountUp(percent);
  const color = percent >= 80 ? '#22a06b' : percent >= 60 ? '#4f46e5' : percent >= 40 ? '#c27a08' : '#64748b';
  const stroke = size <= 40 ? 4 : 5;
  const r = size / 2 - stroke, c = 2 * Math.PI * r;
  const [shown, setShown] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(id); }, []);
  return (
    <span role="img" aria-label={t('app:matchAria', { n: percent })} className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e8f0" strokeWidth={stroke} />
        <circle className="gauge-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={shown ? c * (1 - percent / 100) : c} />
      </svg>
      <span className="absolute font-extrabold tabular-nums text-navy" style={{ fontSize: Math.round(size * 0.27) }}>{n}%</span>
    </span>
  );
}

export function SkillChips({ matched = [], missing = [], neutral = [], neutralTone = 'brand', compact = false, emptyText }: {
  matched?: string[]; missing?: string[]; neutral?: string[]; neutralTone?: 'brand' | 'muted'; compact?: boolean; emptyText?: string;
}) {
  const { t } = useTranslation();
  const total = matched.length + missing.length + neutral.length;
  if (total === 0 && emptyText) {
    return <p className="text-[12.5px] italic text-muted">{emptyText}</p>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {matched.map((s) => <li key={`m${s}`} className={`flex items-center gap-1 rounded-md bg-ok/15 px-2 text-ok-text ring-1 ring-ok/30 ${compact ? 'py-0.5 text-[11px] font-semibold' : 'py-0.5 text-[12px] font-bold'}`}>{!compact && <Check size={12} aria-hidden />}<span className="sr-only">{t('app:detail.have')}: </span>{s}</li>)}
      {missing.map((s) => <li key={`x${s}`} className={`flex items-center gap-1 rounded-md bg-slate-100 px-2 text-slate-700 ring-1 ring-slate-300 ${compact ? 'py-0.5 text-[11px] font-semibold' : 'py-0.5 text-[12px] font-semibold'}`}>{!compact && <Minus size={12} aria-hidden />}<span className="sr-only">{t('app:detail.missing')}: </span>{s}</li>)}
      {neutral.map((s) => <li key={`n${s}`} className={`rounded-md px-2 ring-1 ${compact ? 'py-0.5 text-[11px] font-semibold' : 'py-0.5 text-[12px]'} ${neutralTone === 'muted' ? 'bg-slate-100 font-semibold text-slate-700 ring-slate-300' : 'bg-brand-50 font-bold text-brand-dark ring-brand/20'}`}>{s}</li>)}
    </ul>
  );
}

const STATUS_COLOR: Record<string, string> = {
  applied: 'bg-brand-50 text-brand-dark ring-brand/30',
  viewed: 'bg-slate-100 text-slate-700 ring-slate-300',
  shortlisted: 'bg-orange-50 text-orange-dark ring-orange/40',
  interview: 'bg-amber-50 text-amber-900 ring-amber-300',
  accepted: 'bg-ok/15 text-ok-text ring-ok/40',
  rejected: 'bg-danger/10 text-danger-text ring-danger/30',
  withdrawn: 'bg-slate-100 text-slate-500 ring-slate-300',
  draft: 'bg-amber-50 text-amber-900 ring-amber-300',
  published: 'bg-ok/15 text-ok-text ring-ok/40',
  closed: 'bg-slate-200 text-slate-700 ring-slate-300',
  expired: 'bg-amber-50 text-amber-900 ring-amber-300',
  pending: 'bg-amber-50 text-amber-900 ring-amber-300',
  approved: 'bg-ok/15 text-ok-text ring-ok/40',
};

export function StatusBadge({ status, label, title }: { status: string; label: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ring-1 ring-inset ${STATUS_COLOR[status] ?? STATUS_COLOR.viewed}`}>
      {label}
    </span>
  );
}

/**
 * Shared page header for all authenticated screens (Student, Employer, Admin).
 * Uses the unified Inter sans-serif typography scale sized proportionally to page content.
 */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-navy sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[14px] leading-5 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-[20px] border border-line bg-white p-5 shadow-soft sm:p-6 ${className}`}>{children}</section>
);

/** Expandable / collapsible section for long details inside modals and cards. */
export function Accordion({ title, badge, defaultOpen = false, children, className = '' }: {
  title: string; badge?: ReactNode; defaultOpen?: boolean; children: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <div className={`rounded-xl border border-line bg-white ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-[13.5px] font-bold text-navy transition hover:bg-slate-50/80"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{title}</span>
          {badge}
        </span>
        <ChevronDown size={16} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={panelId} className="border-t border-line px-4 py-3 text-[13.5px] leading-6 text-ink">
          {children}
        </div>
      )}
    </div>
  );
}

/** Styled action dropdown replacing native <select> for "Set status" / "Move to…" controls. */
export function ActionSelect({ label, options, onSelect, size = 'md', disabled = false, className = '' }: {
  label: string;
  options: { value: string; label: string }[];
  onSelect: (value: string) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled || options.length === 0}
          className={`btn-press inline-flex items-center justify-between gap-1.5 rounded-xl border border-line bg-white font-semibold text-navy transition hover:border-brand/30 hover:bg-brand-50/60 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50 ${size === 'sm' ? 'h-8 px-2.5 text-[12px]' : 'h-9 px-3 text-[13px]'} ${className}`}
        >
          <span className="truncate">{label}</span>
          <ChevronDown size={14} aria-hidden className="shrink-0 text-muted" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {options.map((opt) => (
          <DropdownMenuItem key={opt.value} onSelect={() => onSelect(opt.value)}>
            {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LoadState({ loading, error, empty, emptyText, emptyTitle, emptyIcon, emptyAction }: {
  loading: boolean; error: ApiError | null; empty?: boolean; emptyText?: string;
  emptyTitle?: string; emptyIcon?: LucideIcon; emptyAction?: ReactNode;
}) {
  const { t } = useTranslation();
  if (loading) return <div role="status" aria-label={t('loading')} className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28" style={{ opacity: 1 - i * 0.2 }} />)}</div>;
  if (error) return <p role="alert" className="rounded-2xl bg-danger/10 p-4 font-semibold text-danger-text">{errText(t, error.code)}</p>;
  if (empty) return <EmptyState title={emptyTitle} icon={emptyIcon} text={emptyText ?? ''} action={emptyAction} />;
  return null;
}

/* Unified button tokens: consistent heights (h-10 standard, h-9 compact), radii, focus rings, and disabled states. */
export const btnPrimary = 'btn-lift btn-press inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-dark px-4 text-[13.5px] font-bold text-white transition hover:bg-[#9b3815] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none';
export const btnGhost = 'btn-press btn-lift inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13.5px] font-bold text-navy ring-1 ring-inset ring-line transition hover:bg-brand-50 hover:text-brand hover:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50';
export const btnDanger = 'btn-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13.5px] font-bold text-danger-text ring-1 ring-inset ring-danger/40 transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50';
export const btnDangerSolid = 'btn-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-danger-text px-4 text-[13.5px] font-bold text-white transition hover:bg-[#a82328] disabled:cursor-not-allowed disabled:opacity-50';
export const btnLink = 'inline-flex items-center gap-1 text-[13px] font-semibold text-brand transition hover:text-brand-dark hover:underline';

export const btnPrimarySm = 'btn-press inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-orange-dark px-3.5 text-[13px] font-bold text-white transition hover:bg-[#9b3815] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600';
export const btnGhostSm = 'btn-press inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-[13px] font-bold text-navy ring-1 ring-inset ring-line transition hover:bg-brand-50 hover:text-brand hover:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50';
export const btnDangerSm = 'btn-press inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-[13px] font-bold text-danger-text ring-1 ring-inset ring-danger/40 transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50';
