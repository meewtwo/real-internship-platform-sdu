import { ArrowRight, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PublicShell } from '../components/PublicShell';
import { ActiveFilters, FilterPanel } from '../components/JobFilters';
import { LoadState } from '../components/ui';
import { Button, buttonVariants } from '../components/ui/button';
import { Sheet } from '../components/ui/sheet';
import { Pager } from '../components/Pager';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/useMeta';
import { useApi } from '../lib/useApi';
import { filtersToQuery, useDebounced, useJobFilters } from '../lib/useJobFilters';
import { VacancyCard, type VacancyDto } from './app/VacancyCard';

/** Public vacancy search: account-free, URL-synced, and immediately usable on mobile. */
export function PublicJobs() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { f, set, reset, hasFilters } = useJobFilters('newest');
  const [open, setOpen] = useState(false);
  const dq = useDebounced(f.q, 300);
  const { data, error, loading } = useApi<{ total: number; page: number; pageSize: number; items: VacancyDto[] }>(`/api/public/vacancies?${filtersToQuery(f, { q: dq })}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  useDocumentMeta(`${t('app:search.title')} · ${t('appName')}`, t('app:search.publicLead'));
  const base = user?.role === 'student' ? '/vacancies' : '/jobs';
  const activeCount = [f.industry, f.kind, f.format, f.city, f.salaryFrom].filter(Boolean).length + (f.withSalary ? 1 : 0);

  return (
    <PublicShell>
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div className="dotgrid pointer-events-none absolute inset-0 opacity-45 [mask-image:linear-gradient(90deg,#000,transparent_80%)]" aria-hidden />
        <div className="pointer-events-none absolute -right-20 -top-40 size-[420px] rounded-full bg-brand-50 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-[1240px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.15em] text-brand"><Sparkles size={14} />{t('app:search.publicKicker')}</div>
          <h1 className="font-display text-balance mt-3 max-w-3xl text-[38px] font-semibold leading-[1.05] tracking-[-0.035em] text-navy sm:text-[52px]">{t('app:search.publicTitle')}</h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-6 text-muted sm:text-[15px]">{t('app:search.publicLead')}</p>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-7 flex max-w-[900px] items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-[0_18px_50px_-25px_rgba(79,70,229,.4)] focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
            <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={20} /></span>
            <label className="sr-only" htmlFor="pub-q">{t('app:search.q')}</label>
            <input id="pub-q" value={f.q} maxLength={60} onChange={(e) => set({ q: e.target.value })} placeholder={t('app:search.q')} autoComplete="off" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500" />
            <button type="submit" className={buttonVariants({ className: 'hidden h-11 rounded-[14px] sm:inline-flex' })}>{t('app:home.find')}<ArrowRight /></button>
          </form>
          {!user && <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted"><span>{t('app:search.publicCta')}</span><Link to="/register?role=student" className="inline-flex items-center gap-1 font-bold text-brand hover:underline">{t('app:home.ctaS')}<ArrowRight size={13} aria-hidden /></Link></div>}
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
          <FilterPanel f={f} set={set} reset={reset} showMatch={false} showSort={false} idPrefix="pub" className="sticky top-24 hidden lg:block" />
          <section aria-live="polite" aria-busy={loading && !data} className="min-w-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>{data && <p className="text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">{t('app:search.found', { n: data.total })}</p>}<p className="mt-0.5 text-xs text-muted">{f.sort === 'newest' ? t('app:search.sortNewest') : f.sort === 'salary' ? t('app:search.sortSalary') : t('app:search.sortMatch')}</p></div>
              <div className="flex items-center gap-2">
                <Sheet open={open} onOpenChange={setOpen} title={t('app:search.filters')} side="left" className="lg:hidden" trigger={<Button variant="outline" size="sm" className="lg:hidden"><SlidersHorizontal />{t('app:search.filters')}{activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] text-white">{activeCount}</span>}</Button>}>
                  <FilterPanel f={f} set={set} reset={reset} showMatch={false} showSort={false} idPrefix="pubm" className="border-0 p-0 shadow-none" />
                  {data && <Button className="mt-5 w-full" onClick={() => setOpen(false)}>{t('app:search.found', { n: data.total })}<ArrowRight /></Button>}
                </Sheet>
                <label htmlFor="pub-sort" className="sr-only">{t('app:search.sort')}</label>
                <select id="pub-sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as 'newest' | 'salary' })} className="h-9 cursor-pointer rounded-xl border border-line bg-white px-3 text-[12px] font-bold text-navy shadow-sm outline-none transition hover:border-brand/30 focus:border-brand">
                  <option value="newest">{t('app:search.sortNewest')}</option><option value="salary">{t('app:search.sortSalary')}</option>
                </select>
              </div>
            </div>
            <ActiveFilters f={f} set={set} reset={reset} />
            <LoadState loading={loading && !data} error={error} empty={!!data && data.items.length === 0} emptyTitle={t('app:search.emptyTitle')} emptyText={t('app:search.none')} emptyAction={hasFilters ? <button type="button" className={buttonVariants({ variant: 'outline' })} onClick={reset}>{t('app:search.reset')}</button> : undefined} />
            {data && data.items.length > 0 && <><ul className={`space-y-4 transition-opacity ${loading ? 'opacity-55' : ''}`}>{data.items.map((v, i) => <VacancyCard key={v.id} v={v} index={i} base={base} companyBase="/companies" />)}</ul><Pager page={f.page} pages={pages} label={t('app:page', { page: f.page, pages })} onChange={(p) => { set({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></>}
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
