import { ChevronLeft, ChevronRight } from 'lucide-react';

function windowPages(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(pages - 1, page + 1);
  if (from > 2) out.push('…');
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 1) out.push('…');
  out.push(pages);
  return out;
}

const base = 'grid h-9 min-w-9 place-items-center rounded-lg px-2 text-[13px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40';

/** Numbered pagination; keeps first/last visible and collapses the middle. */
export function Pager({ page, pages, onChange, label }: { page: number; pages: number; onChange: (p: number) => void; label: string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" aria-label="previous" disabled={page <= 1} onClick={() => onChange(page - 1)}
        className={`${base} bg-white text-navy ring-1 ring-inset ring-line hover:bg-brand-50`}><ChevronLeft size={15} aria-hidden /></button>
      {windowPages(page, pages).map((p, i) => p === '…'
        ? <span key={`e${i}`} className="px-1 text-muted" aria-hidden>…</span>
        : <button key={p} type="button" aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}
            className={`${base} ${p === page ? 'bg-navy text-white' : 'bg-white text-navy ring-1 ring-inset ring-line hover:bg-brand-50'}`}>{p}</button>)}
      <button type="button" aria-label="next" disabled={page >= pages} onClick={() => onChange(page + 1)}
        className={`${base} bg-white text-navy ring-1 ring-inset ring-line hover:bg-brand-50`}><ChevronRight size={15} aria-hidden /></button>
    </nav>
  );
}
