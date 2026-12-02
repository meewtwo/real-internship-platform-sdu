import { Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Lower-cases and strips diacritics so "Қаз" / "қаз" and "Résumé" / "resume" match alike. */
export const normalizeSearch = (s: string) => s.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();

/**
 * Client-side search over an already loaded list. `query` is what the input shows; `debounced` follows it after `delay` ms
 * (≈250 ms) and is what filters. Every word of the query must appear in one of the item's fields (case-insensitive).
 */
export function useListSearch<T>(items: readonly T[] | undefined, fields: (item: T) => (string | null | undefined)[], delay = 250) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    if (query.trim() === '') { setDebounced(''); return; } // clearing is instant
    const id = setTimeout(() => setDebounced(query), delay);
    return () => clearTimeout(id);
  }, [query, delay]);
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const results = useMemo(() => {
    const words = normalizeSearch(debounced).split(' ').filter(Boolean);
    if (!items) return [] as T[];
    if (words.length === 0) return items as T[];
    return items.filter((it) => {
      const hay = normalizeSearch(fieldsRef.current(it).filter(Boolean).join(' \u0001 '));
      return words.every((w) => hay.includes(w));
    });
  }, [items, debounced]);
  return { query, setQuery, debounced: debounced.trim(), active: debounced.trim() !== '', results };
}

/**
 * Shared search bar used across My vacancies, Candidates (Board & List), My applications, Recommendations, and Favorites.
 * `inline`: compact header-row variant (h-10) placed right next to primary controls (e.g., "New vacancy" or Board/List switch).
 */
export function ListSearch({ value, onChange, placeholder, shown, total, active, inline = false, className = '' }: {
  value: string; onChange: (v: string) => void; placeholder: string;
  shown?: number; total?: number; active?: boolean; inline?: boolean; className?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  if (inline) {
    return (
      <form role="search" onSubmit={(e) => e.preventDefault()}
        className={`flex h-10 w-full items-center gap-1 rounded-xl border border-line bg-white pl-2.5 pr-1.5 transition focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5 sm:w-64 md:w-72 ${className}`}>
        <Search size={16} className="shrink-0 text-muted" aria-hidden />
        <label className="sr-only" htmlFor={id}>{placeholder}</label>
        <input ref={input} id={id} type="search" value={value} maxLength={80} placeholder={placeholder} autoComplete="off" enterKeyHint="search"
          onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
          className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-slate-500 focus-visible:!outline-none [&::-webkit-search-cancel-button]:hidden" />
        {value && (
          <button type="button" onClick={() => { onChange(''); input.current?.focus(); }} aria-label={t('app:listSearch.clear')} title={t('app:listSearch.clear')}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-slate-100 hover:text-brand"><X size={14} aria-hidden /></button>
        )}
      </form>
    );
  }

  return (
    <div className={`mb-4 ${className}`}>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="flex items-center gap-1 rounded-2xl border border-line bg-white p-1.5 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
        <span className="grid w-9 shrink-0 place-items-center text-brand" aria-hidden><Search size={18} /></span>
        <label className="sr-only" htmlFor={id}>{placeholder}</label>
        <input ref={input} id={id} type="search" value={value} maxLength={80} placeholder={placeholder} autoComplete="off" enterKeyHint="search"
          onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
          className="h-10 min-w-0 flex-1 bg-transparent text-[14.5px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500 focus-visible:!outline-none [&::-webkit-search-cancel-button]:hidden" />
        {value && (
          <button type="button" onClick={() => { onChange(''); input.current?.focus(); }} aria-label={t('app:listSearch.clear')} title={t('app:listSearch.clear')}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand"><X size={16} aria-hidden /></button>
        )}
      </form>
      {shown !== undefined && total !== undefined && (
        <p aria-live="polite" className="mt-1.5 min-h-[16px] px-2 text-[12px] font-semibold text-muted">{active ? t('app:listSearch.count', { n: shown, total }) : ''}</p>
      )}
    </div>
  );
}
