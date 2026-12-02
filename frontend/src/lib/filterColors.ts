import type { JobFilterState } from './useJobFilters';
import type { VacancyDto } from '../pages/app/VacancyCard';
import { normalizeSearch } from '../components/ListSearch';

export type FilterColorKey = 'industry' | 'kind' | 'format' | 'city' | 'salary' | 'status' | 'date' | 'size' | 'company' | 'deadline' | 'applicants';

export interface FilterColorToken {
  dot: string;
  chip: string;
  badge: string;
  controlActive: string;
  text: string;
}

/**
 * Single source of truth for color-coded filters across sidebar controls, active filter chips,
 * and matching values inside vacancy / application / company cards (WCAG AA contrast on light backgrounds).
 */
export const FILTER_COLORS: Record<FilterColorKey, FilterColorToken> = {
  industry: {
    dot: 'bg-indigo-600',
    chip: 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/80',
    badge: 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-300 font-bold',
    controlActive: 'border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-500/15',
    text: 'text-indigo-800',
  },
  kind: {
    dot: 'bg-violet-600',
    chip: 'border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100/80',
    badge: 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-300 font-bold',
    controlActive: 'border-violet-400 bg-violet-50/40 ring-2 ring-violet-500/15',
    text: 'text-violet-800',
  },
  format: {
    dot: 'bg-teal-600',
    chip: 'border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100/80',
    badge: 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-300 font-bold',
    controlActive: 'border-teal-400 bg-teal-50/40 ring-2 ring-teal-500/15',
    text: 'text-teal-800',
  },
  city: {
    dot: 'bg-sky-600',
    chip: 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100/80',
    badge: 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-300 font-bold',
    controlActive: 'border-sky-400 bg-sky-50/40 ring-2 ring-sky-500/15',
    text: 'text-sky-800',
  },
  salary: {
    dot: 'bg-amber-600',
    chip: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/80',
    badge: 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-300 font-bold',
    controlActive: 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-500/15',
    text: 'text-amber-900',
  },
  status: {
    dot: 'bg-fuchsia-600',
    chip: 'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-800 hover:bg-fuchsia-100/80',
    badge: 'bg-fuchsia-50 text-fuchsia-800 ring-1 ring-inset ring-fuchsia-300 font-bold',
    controlActive: 'border-fuchsia-400 bg-fuchsia-50/40 ring-2 ring-fuchsia-500/15',
    text: 'text-fuchsia-800',
  },
  date: {
    dot: 'bg-slate-600',
    chip: 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200/70',
    badge: 'bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-300 font-bold',
    controlActive: 'border-slate-400 bg-slate-50 ring-2 ring-slate-500/15',
    text: 'text-slate-800',
  },
  size: {
    dot: 'bg-cyan-600',
    chip: 'border-cyan-300 bg-cyan-50 text-cyan-800 hover:bg-cyan-100/80',
    badge: 'bg-cyan-50 text-cyan-800 ring-1 ring-inset ring-cyan-300 font-bold',
    controlActive: 'border-cyan-400 bg-cyan-50/40 ring-2 ring-cyan-500/15',
    text: 'text-cyan-800',
  },
  company: {
    dot: 'bg-emerald-600',
    chip: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80',
    badge: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-300 font-bold',
    controlActive: 'border-emerald-400 bg-emerald-50/40 ring-2 ring-emerald-500/15',
    text: 'text-emerald-800',
  },
  deadline: {
    dot: 'bg-rose-600',
    chip: 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100/80',
    badge: 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-300 font-bold',
    controlActive: 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-500/15',
    text: 'text-rose-800',
  },
  applicants: {
    dot: 'bg-orange-600',
    chip: 'border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100/80',
    badge: 'bg-orange-50 text-orange-900 ring-1 ring-inset ring-orange-300 font-bold',
    controlActive: 'border-orange-400 bg-orange-50/40 ring-2 ring-orange-500/15',
    text: 'text-orange-900',
  },
};

/** Checks whether a vacancy's salary meets the `salaryFrom` threshold (or `withSalary` flag). */
export function salaryMatchesFilter(v: Pick<VacancyDto, 'salaryMin' | 'salaryMax'>, f?: Partial<JobFilterState>): boolean {
  if (!f) return false;
  const hasSal = v.salaryMin !== null || v.salaryMax !== null;
  if (!hasSal) return false;
  const minThreshold = f.salaryFrom ? Number(f.salaryFrom) : 0;
  if (minThreshold > 0) {
    const effective = v.salaryMax ?? v.salaryMin ?? 0;
    return effective >= minThreshold;
  }
  return !!f.withSalary;
}

/** Client-side filtering shared by Recommendations and Favourites (keeps match % untouched). */
export function filterVacancies(items: readonly VacancyDto[], f: Partial<JobFilterState>, query?: string): VacancyDto[] {
  const words = normalizeSearch(query ?? f.q ?? '').split(' ').filter(Boolean);
  const minSal = f.salaryFrom ? Number(f.salaryFrom) : 0;
  return items.filter((v) => {
    if (f.industry && v.industry !== f.industry) return false;
    if (f.kind && v.kind !== f.kind) return false;
    if (f.format && v.workFormat !== f.format) return false;
    if (f.city && v.city !== f.city) return false;
    if (f.withSalary && v.salaryMin === null && v.salaryMax === null) return false;
    if (minSal > 0) {
      const top = v.salaryMax ?? v.salaryMin;
      if (top === null || top < minSal) return false;
    }
    if (words.length > 0) {
      const hay = normalizeSearch([v.title, v.company.name, ...v.requiredSkills].join(' '));
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}
