import { ExternalLink, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ActiveFilters, FilterPanel } from '../../components/JobFilters';
import { SubTabs, useVacancyTabs } from '../../components/SubTabs';
import { Card, EmptyState, LoadState, PageHeader, btnGhost } from '../../components/ui';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { filterVacancies } from '../../lib/filterColors';
import { useApi } from '../../lib/useApi';
import { useDebounced, useJobFilters } from '../../lib/useJobFilters';
import { usePageTitle } from '../../lib/usePageTitle';
import { VacancyCard, type VacancyDto } from './VacancyCard';

interface Gap { skill: string; count: number; courses: { title: string; provider: string; url: string; free: boolean }[] }

export function Recommendations() {
  const { t } = useTranslation();
  usePageTitle('nav.recommendations');
  const tabs = useVacancyTabs();
  const { data, error, loading } = useApi<{ recommendations: VacancyDto[]; gaps: Gap[] }>('/api/recommendations');
  const { f, set, reset, hasFilters } = useJobFilters('match');
  const [open, setOpen] = useState(false);
  const dq = useDebounced(f.q, 250);

  const all = data?.recommendations ?? [];
  const activeCount = [f.industry, f.kind, f.format, f.city, f.salaryFrom].filter(Boolean).length + (f.withSalary ? 1 : 0);

  const filtered = useMemo(() => {
    const list = filterVacancies(all, f, dq);
    const sorted = [...list];
    if (f.sort === 'salary') {
      sorted.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? -1) - (a.salaryMax ?? a.salaryMin ?? -1));
    } else if (f.sort === 'newest') {
      sorted.sort((a, b) => (b.publishedAt ?? b.createdAt ?? '').localeCompare(a.publishedAt ?? a.createdAt ?? ''));
    } else {
      sorted.sort((a, b) => (b.match?.percent ?? 0) - (a.match?.percent ?? 0));
    }
    return sorted;
  }, [all, f, dq]);

  // Recompute "Skills worth learning" from the currently displayed filtered recommendations
  const filteredGaps = useMemo(() => {
    if (!data) return [] as Gap[];
    if (!hasFilters) return data.gaps;
    const courseMap = new Map(data.gaps.map((g) => [g.skill.toLocaleLowerCase(), g.courses]));
    const counts = new Map<string, { skill: string; count: number }>();
    for (const v of filtered) {
      for (const sk of v.match?.missingSkills ?? []) {
        const key = sk.toLocaleLowerCase();
        const cur = counts.get(key);
        if (cur) cur.count += 1;
        else counts.set(key, { skill: sk, count: 1 });
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
      .slice(0, 6)
      .map((item) => ({ ...item, courses: courseMap.get(item.skill.toLocaleLowerCase()) ?? [] }));
  }, [data, filtered, hasFilters]);

  return (
    <div>
      <SubTabs items={tabs} />
      <PageHeader title={t('app:rec.title')} subtitle={t('app:rec.subtitle')} />

      <LoadState
        loading={loading && !data}
        error={error}
        empty={!!data && all.length === 0}
        emptyText={t('app:rec.none')}
        emptyAction={<Link to="/profile" className={btnGhost}>{t('nav.profile')}</Link>}
      />

      {data && all.length > 0 && (
        <>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
            <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
            <label className="sr-only" htmlFor="rec-q">{t('app:search.q')}</label>
            <input
              id="rec-q"
              value={f.q}
              maxLength={60}
              onChange={(e) => set({ q: e.target.value })}
              placeholder={t('app:search.q')}
              autoComplete="off"
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500"
            />
            {f.q && (
              <button type="button" onClick={() => set({ q: '' })} aria-label={t('app:listSearch.clear')} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
                <X size={16} aria-hidden />
              </button>
            )}
            <Sheet
              open={open}
              onOpenChange={setOpen}
              title={t('app:search.filters')}
              side="left"
              className="lg:hidden"
              trigger={
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal />{t('app:search.filters')}
                  {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] text-white">{activeCount}</span>}
                </Button>
              }
            >
              <FilterPanel f={f} set={set} reset={reset} idPrefix="rm" className="border-0 p-0 shadow-none" />
              <Button className="mt-5 w-full" onClick={() => setOpen(false)}>{t('app:search.found', { n: filtered.length })}</Button>
            </Sheet>
          </form>

          <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_300px]">
            <FilterPanel f={f} set={set} reset={reset} idPrefix="rec" className="hidden lg:sticky lg:top-28 lg:block" />

            <section aria-live="polite" className="min-w-0">
              <ActiveFilters f={f} set={set} reset={reset} />
              <p className="mb-3 text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">
                {t('app:search.found', { n: filtered.length })}
              </p>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title={t('app:rec.filteredEmptyTitle')}
                  text={t('app:listSearch.tryOther')}
                  action={<Button variant="outline" onClick={reset}>{t('app:search.reset')}</Button>}
                />
              ) : (
                <ul className="space-y-4">
                  {filtered.map((v, i) => <VacancyCard key={v.id} v={v} index={i} activeFilters={f} />)}
                </ul>
              )}
            </section>

            <aside aria-label={t('app:rec.gaps')} className="lg:col-span-2 xl:sticky xl:top-28 xl:col-span-1">
              <Card>
                <h2 className="text-[16.5px] font-extrabold text-navy">{t('app:rec.gaps')}</h2>
                <p className="mb-3 mt-0.5 text-[12.5px] text-muted">{t('app:rec.gapsText')}</p>
                {filteredGaps.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-3 text-[13px] text-muted">
                    {filtered.length === 0 ? t('app:rec.gapsEmptyFiltered') : t('app:rec.gapsNone')}
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {filteredGaps.map((g) => (
                      <li key={g.skill} className="rounded-xl bg-slate-50 p-3">
                        <p className="flex items-baseline justify-between gap-2">
                          <strong className="text-[13.5px] text-navy">{g.skill}</strong>
                          <span className="shrink-0 text-[11px] font-semibold text-muted">{t('app:rec.needed', { count: g.count })}</span>
                        </p>
                        {g.courses.length > 0 && (
                          <ul className="mt-1.5 space-y-1">
                            {g.courses.map((c) => (
                              <li key={c.url}>
                                <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 text-[12.5px] font-bold text-brand hover:underline">
                                  <ExternalLink size={12} aria-hidden />
                                  <span className="min-w-0 truncate">{c.title} <span className="font-normal text-muted">· {c.provider}</span></span>
                                  {c.free && <span className="ml-auto shrink-0 rounded-full bg-ok/15 px-1.5 text-[10px] font-extrabold text-ok-text ring-1 ring-ok/30">{t('app:rec.free')}</span>}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
