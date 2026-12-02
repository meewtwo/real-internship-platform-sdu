import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CITY_KEYS, INDUSTRY_KEYS, VACANCY_KINDS, WORK_FORMATS } from '@sdu/shared';

export type JobSort = 'match' | 'newest' | 'salary';
export interface JobFilterState {
  q: string; industry: string; kind: string; format: string; city: string;
  salaryFrom: string; withSalary: boolean; sort: JobSort; page: number;
}

const pick = (v: string | null, allowed: readonly string[]) => (v && allowed.includes(v) ? v : '');

/** Filters live in the URL, so a filtered list can be refreshed, bookmarked and shared. */
export function useJobFilters(defaultSort: JobSort = 'match') {
  const [sp, setSp] = useSearchParams();
  const f = useMemo<JobFilterState>(() => {
    const sort = sp.get('sort');
    return {
      q: sp.get('q') ?? '',
      industry: pick(sp.get('industry'), INDUSTRY_KEYS),
      kind: pick(sp.get('kind'), VACANCY_KINDS),
      format: pick(sp.get('format'), WORK_FORMATS),
      city: pick(sp.get('city'), CITY_KEYS),
      salaryFrom: (sp.get('salaryFrom') ?? '').replace(/\D/g, '').slice(0, 9),
      withSalary: sp.get('withSalary') === '1',
      sort: sort === 'newest' || sort === 'salary' || sort === 'match' ? sort : defaultSort,
      page: Math.max(1, Math.min(9999, Number(sp.get('page')) || 1)),
    };
  }, [sp, defaultSort]);

  const set = (patch: Partial<JobFilterState>) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    const merged = { ...f, ...patch };
    const write = (k: string, v: string) => { if (v) next.set(k, v); else next.delete(k); };
    if ('q' in patch) write('q', merged.q.trim());
    if ('industry' in patch) write('industry', merged.industry);
    if ('kind' in patch) write('kind', merged.kind);
    if ('format' in patch) write('format', merged.format);
    if ('city' in patch) write('city', merged.city);
    if ('salaryFrom' in patch) write('salaryFrom', merged.salaryFrom.replace(/\D/g, ''));
    if ('withSalary' in patch) write('withSalary', merged.withSalary ? '1' : '');
    if ('sort' in patch) write('sort', merged.sort === defaultSort ? '' : merged.sort);
    if ('page' in patch) write('page', merged.page > 1 ? String(merged.page) : '');
    else write('page', '');
    return next;
  }, { replace: true });

  const reset = () => setSp(new URLSearchParams(), { replace: true });

  const hasFilters = !!(f.q || f.industry || f.kind || f.format || f.city || f.salaryFrom || f.withSalary);
  return { f, set, reset, hasFilters };
}

/** Text input → API value without a request per keystroke. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}

export function filtersToQuery(f: JobFilterState, overrides: Partial<{ q: string; page: number }> = {}) {
  return new URLSearchParams({
    q: overrides.q ?? f.q,
    industry: f.industry,
    kind: f.kind,
    format: f.format,
    city: f.city,
    sort: f.sort,
    page: String(overrides.page ?? f.page),
    salaryFrom: f.salaryFrom.replace(/\D/g, ''),
    withSalary: f.withSalary ? '1' : '0',
  }).toString();
}
