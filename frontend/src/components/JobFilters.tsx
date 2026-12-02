import { RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CITY_KEYS, INDUSTRY_KEYS, VACANCY_KINDS, WORK_FORMATS } from '@sdu/shared';
import { FILTER_COLORS, type FilterColorKey } from '../lib/filterColors';
import type { JobFilterState } from '../lib/useJobFilters';
import { buttonVariants } from './ui/button';

const selBase = 'h-10 w-full min-w-0 cursor-pointer rounded-xl border bg-white px-3 text-[13.5px] font-medium text-ink shadow-xs transition hover:border-slate-300 focus:border-brand';

function Field({ id, label, colorKey, active, children }: {
  id: string; label: string; colorKey?: FilterColorKey; active?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
        {colorKey && <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS[colorKey].dot}`} aria-hidden />}
        <span>{label}</span>
        {active && <span className="ml-auto text-[10.5px] font-bold uppercase tracking-wide text-brand">●</span>}
      </label>
      {children}
    </div>
  );
}

/** Shared color-coded filter sidebar used on Vacancies, Recommendations, and Favourites. */
export function FilterPanel({ f, set, reset, showMatch = true, showSort = true, extraSortOptions, extraControls, idPrefix = 'f', className = '' }: {
  f: JobFilterState;
  set: (patch: Partial<JobFilterState>) => void;
  reset: () => void;
  showMatch?: boolean;
  showSort?: boolean;
  extraSortOptions?: { value: string; label: string }[];
  extraControls?: React.ReactNode;
  idPrefix?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const opt = (group: string, keys: readonly string[]) => keys.map((k) => <option key={k} value={k}>{t(`options:${group}.${k}`)}</option>);
  const id = (k: string) => `${idPrefix}-${k}`;
  const cls = (k: FilterColorKey, active: boolean) => `${selBase} ${active ? FILTER_COLORS[k].controlActive : 'border-line'}`;
  return (
    <aside aria-label={t('app:search.filters')} className={`h-fit space-y-3.5 rounded-[20px] border border-line bg-white p-5 shadow-soft ${className}`}>
      <div className="mb-1 flex items-center justify-between border-b border-line pb-3.5">
        <p className="flex items-center gap-2 text-[14.5px] font-extrabold text-navy">
          <SlidersHorizontal size={16} className="text-brand" aria-hidden />{t('app:search.filters')}
        </p>
        <button type="button" onClick={reset} title={t('app:search.reset')} aria-label={t('app:search.reset')} className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
          <RotateCcw size={15} aria-hidden />
        </button>
      </div>

      <Field id={id('ind')} label={t('app:search.industry')} colorKey="industry" active={!!f.industry}>
        <select id={id('ind')} value={f.industry} onChange={(e) => set({ industry: e.target.value })} className={cls('industry', !!f.industry)}>
          <option value="">{t('app:all')}</option>{opt('industries', INDUSTRY_KEYS)}
        </select>
      </Field>

      <Field id={id('kind')} label={t('app:search.kind')} colorKey="kind" active={!!f.kind}>
        <select id={id('kind')} value={f.kind} onChange={(e) => set({ kind: e.target.value })} className={cls('kind', !!f.kind)}>
          <option value="">{t('app:all')}</option>{opt('kinds', VACANCY_KINDS)}
        </select>
      </Field>

      <Field id={id('fmt')} label={t('app:search.format')} colorKey="format" active={!!f.format}>
        <select id={id('fmt')} value={f.format} onChange={(e) => set({ format: e.target.value })} className={cls('format', !!f.format)}>
          <option value="">{t('app:all')}</option>{opt('formats', WORK_FORMATS)}
        </select>
      </Field>

      <Field id={id('city')} label={t('app:search.city')} colorKey="city" active={!!f.city}>
        <select id={id('city')} value={f.city} onChange={(e) => set({ city: e.target.value })} className={cls('city', !!f.city)}>
          <option value="">{t('app:all')}</option>{opt('cities', CITY_KEYS.filter((c) => c !== 'other'))}
        </select>
      </Field>

      <Field id={id('sal')} label={t('app:search.salaryFrom')} colorKey="salary" active={!!f.salaryFrom}>
        <input id={id('sal')} inputMode="numeric" maxLength={9} value={f.salaryFrom} onChange={(e) => set({ salaryFrom: e.target.value.replace(/\D/g, '') })} placeholder="200 000 ₸" className={cls('salary', !!f.salaryFrom)} />
      </Field>

      <label className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-[13px] font-semibold leading-5 text-ink transition ${f.withSalary ? FILTER_COLORS.salary.controlActive : 'border-transparent bg-slate-50 hover:bg-brand-50/50'}`}>
        <input type="checkbox" checked={f.withSalary} onChange={(e) => set({ withSalary: e.target.checked })} className="mt-0.5 size-4 shrink-0 rounded accent-brand" />
        <span>{t('app:search.withSalary')}</span>
      </label>

      {extraControls}

      {showSort && (
        <Field id={id('sort')} label={t('app:search.sort')}>
          <select id={id('sort')} value={f.sort} onChange={(e) => set({ sort: e.target.value as JobFilterState['sort'] })} className={`${selBase} border-line`}>
            {extraSortOptions ? (
              extraSortOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
            ) : (
              <>
                {showMatch && <option value="match">{t('app:search.sortMatch')}</option>}
                <option value="newest">{t('app:search.sortNewest')}</option>
                <option value="salary">{t('app:search.sortSalary')}</option>
              </>
            )}
          </select>
        </Field>
      )}

      <button type="button" className={`${buttonVariants({ variant: 'outline', size: 'sm' })} w-full`} onClick={reset}>{t('app:search.reset')}</button>
    </aside>
  );
}

/** Color-coded active filter chips with filter-name prefix (accessible without color alone) + match highlight legend. */
export function ActiveFilters({ f, set, reset, extraChips }: {
  f: JobFilterState;
  set: (patch: Partial<JobFilterState>) => void;
  reset: () => void;
  extraChips?: { key: string; label: string; colorKey: FilterColorKey; clear: () => void }[];
}) {
  const { t } = useTranslation();
  const chips: { key: string; label: string; colorKey?: FilterColorKey; clear: () => void }[] = [];
  if (f.q) chips.push({ key: 'q', label: `“${f.q}”`, clear: () => set({ q: '' }) });
  if (f.industry) chips.push({ key: 'industry', colorKey: 'industry', label: `${t('app:search.industry')}: ${t(`options:industries.${f.industry}`)}`, clear: () => set({ industry: '' }) });
  if (f.kind) chips.push({ key: 'kind', colorKey: 'kind', label: `${t('app:search.kind')}: ${t(`options:kinds.${f.kind}`)}`, clear: () => set({ kind: '' }) });
  if (f.format) chips.push({ key: 'format', colorKey: 'format', label: `${t('app:search.format')}: ${t(`options:formats.${f.format}`)}`, clear: () => set({ format: '' }) });
  if (f.city) chips.push({ key: 'city', colorKey: 'city', label: `${t('app:search.city')}: ${t(`options:cities.${f.city}`)}`, clear: () => set({ city: '' }) });
  if (f.salaryFrom) chips.push({ key: 'salary', colorKey: 'salary', label: `${t('app:search.salaryFrom')}: ${t('app:search.salaryFromChip', { n: Number(f.salaryFrom).toLocaleString('ru-RU').replace(/,/g, ' ') })}`, clear: () => set({ salaryFrom: '' }) });
  if (f.withSalary) chips.push({ key: 'withSalary', colorKey: 'salary', label: t('app:search.withSalary'), clear: () => set({ withSalary: false }) });
  if (extraChips) chips.push(...extraChips);
  if (chips.length === 0) return null;

  const hasColorChip = chips.some((c) => !!c.colorKey);
  return (
    <div className="mb-4 space-y-2">
      <ul className="flex flex-wrap items-center gap-2" aria-label={t('app:search.active')}>
        {chips.map((c) => (
          <li key={c.key}>
            <button
              type="button"
              onClick={c.clear}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold transition ${c.colorKey ? FILTER_COLORS[c.colorKey].chip : 'border-brand/20 bg-brand-50 text-brand-dark hover:bg-white'}`}
            >
              {c.colorKey && <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS[c.colorKey].dot}`} aria-hidden />}
              <span>{c.label}</span>
              <X size={12} aria-hidden />
              <span className="sr-only">{t('app:search.remove')}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={reset} className="min-h-8 px-2 text-[12px] font-bold text-brand hover:underline">
            {t('app:search.clearAll')}
          </button>
        </li>
      </ul>
      {hasColorChip && (
        <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
          <Sparkles size={12} className="shrink-0 text-brand" aria-hidden />
          <span>{t('app:search.highlightLegend')}</span>
        </p>
      )}
    </div>
  );
}
