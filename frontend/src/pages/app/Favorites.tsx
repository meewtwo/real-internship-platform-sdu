import { RotateCcw, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ActiveFilters, FilterPanel } from '../../components/JobFilters';
import { SubTabs, useVacancyTabs } from '../../components/SubTabs';
import { EmptyState, LoadState, PageHeader, btnGhost, btnGhostSm } from '../../components/ui';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { apiErrText } from '../../lib/errors';
import { FILTER_COLORS, filterVacancies } from '../../lib/filterColors';
import { useApi } from '../../lib/useApi';
import { useDebounced, useJobFilters } from '../../lib/useJobFilters';
import { usePageTitle } from '../../lib/usePageTitle';
import { VacancyCard, type VacancyDto } from './VacancyCard';

type FavSort = 'saved' | 'match' | 'salary' | 'deadline';
type AvailFilter = '' | 'active' | 'unavailable';

export function Favorites() {
  const { t } = useTranslation();
  usePageTitle('nav.favorites');
  const tabs = useVacancyTabs();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<{ items: VacancyDto[] }>('/api/favorites');
  const { f, set, reset: resetBase, hasFilters: hasBaseFilters } = useJobFilters('newest');
  const [sp, setSp] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<VacancyDto | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dq = useDebounced(f.q, 250);

  const favSort: FavSort = (['saved', 'match', 'salary', 'deadline'] as const).includes(sp.get('favSort') as FavSort)
    ? (sp.get('favSort') as FavSort)
    : 'saved';
  const avail: AvailFilter = (['', 'active', 'unavailable'] as const).includes(sp.get('avail') as AvailFilter)
    ? (sp.get('avail') as AvailFilter)
    : '';

  const setExtra = (key: string, val: string) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    if (val) next.set(key, val); else next.delete(key);
    return next;
  }, { replace: true });

  const resetAll = () => resetBase();
  const hasFilters = hasBaseFilters || !!avail;

  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);

  const all = data?.items ?? [];
  const activeCount = [f.industry, f.kind, f.format, f.city, f.salaryFrom, avail].filter(Boolean).length + (f.withSalary ? 1 : 0);

  const filtered = useMemo(() => {
    const base = filterVacancies(all, f, dq).filter((v) => {
      const isUnavail = v.status !== 'published' || !!v.expired;
      if (avail === 'active') return !isUnavail;
      if (avail === 'unavailable') return isUnavail;
      return true;
    });
    const list = [...base];
    if (favSort === 'match') {
      list.sort((a, b) => (b.match?.percent ?? 0) - (a.match?.percent ?? 0));
    } else if (favSort === 'salary') {
      list.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? -1) - (a.salaryMax ?? a.salaryMin ?? -1));
    } else if (favSort === 'deadline') {
      list.sort((a, b) => {
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline.localeCompare(b.deadline);
      });
    }
    return list;
  }, [all, f, dq, avail, favSort]);

  const handleFavoriteChange = (v: VacancyDto, on: boolean) => {
    if (!on) {
      setData((cur) => (cur ? { items: cur.items.filter((x) => x.id !== v.id) } : cur));
      setUndoItem(v);
      if (undoTimer.current) clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(() => setUndoItem(null), 8000);
    }
  };

  const handleUndo = async () => {
    if (!undoItem) return;
    const item = undoItem;
    setUndoItem(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    try {
      await api('PUT', `/api/favorites/${item.id}`);
      await reload();
    } catch (e) {
      toast(apiErrText(t, e), 'error');
    }
  };

  const extraControls = (
    <>
      <div className="min-w-0">
        <label htmlFor="fav-avail" className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.status.dot}`} aria-hidden />
          <span>{t('app:fav.availabilityLabel')}</span>
        </label>
        <select
          id="fav-avail"
          value={avail}
          onChange={(e) => setExtra('avail', e.target.value)}
          className={`h-10 w-full min-w-0 cursor-pointer rounded-xl border bg-white px-3 text-[13.5px] font-medium text-ink shadow-xs transition ${avail ? FILTER_COLORS.status.controlActive : 'border-line'}`}
        >
          <option value="">{t('app:all')}</option>
          <option value="active">{t('app:fav.availActive')}</option>
          <option value="unavailable">{t('app:fav.availUnavailable')}</option>
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor="fav-sort" className="mb-1.5 block text-[12px] font-bold text-navy">{t('app:search.sort')}</label>
        <select
          id="fav-sort"
          value={favSort}
          onChange={(e) => setExtra('favSort', e.target.value === 'saved' ? '' : e.target.value)}
          className="h-10 w-full min-w-0 cursor-pointer rounded-xl border border-line bg-white px-3 text-[13.5px] font-medium text-ink shadow-xs transition"
        >
          <option value="saved">{t('app:fav.sortSaved')}</option>
          <option value="match">{t('app:search.sortMatch')}</option>
          <option value="salary">{t('app:search.sortSalary')}</option>
          <option value="deadline">{t('app:fav.sortDeadline')}</option>
        </select>
      </div>
    </>
  );

  const extraChips = avail
    ? [{
      key: 'avail',
      colorKey: 'status' as const,
      label: `${t('app:fav.availabilityLabel')}: ${t(avail === 'active' ? 'app:fav.availActive' : 'app:fav.availUnavailable')}`,
      clear: () => setExtra('avail', ''),
    }]
    : [];

  return (
    <div>
      <SubTabs items={tabs} />
      <PageHeader title={t('app:fav.title')} />

      {undoItem && (
        <div role="status" className="pop-in mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/25 bg-brand-50/70 px-4 py-2.5 text-[13.5px] font-semibold text-navy">
          <span>{t('app:fav.removedUndo', { title: undoItem.title })}</span>
          <button type="button" onClick={() => void handleUndo()} className={btnGhostSm}>
            <RotateCcw size={14} aria-hidden />{t('app:fav.undo')}
          </button>
        </div>
      )}

      <LoadState
        loading={loading && !data}
        error={error}
        empty={!!data && all.length === 0}
        emptyText={t('app:fav.empty')}
        emptyAction={<Link to="/vacancies" className={btnGhost}>{t('app:search.title')}</Link>}
      />

      {data && all.length > 0 && (
        <>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
            <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
            <label className="sr-only" htmlFor="fav-q">{t('app:search.q')}</label>
            <input
              id="fav-q"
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
              <FilterPanel f={f} set={set} reset={resetAll} showSort={false} extraControls={extraControls} idPrefix="fm" className="border-0 p-0 shadow-none" />
              <Button className="mt-5 w-full" onClick={() => setOpen(false)}>{t('app:search.found', { n: filtered.length })}</Button>
            </Sheet>
          </form>

          <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
            <FilterPanel f={f} set={set} reset={resetAll} showSort={false} extraControls={extraControls} idPrefix="fav" className="hidden lg:sticky lg:top-28 lg:block" />

            <section aria-live="polite" className="min-w-0">
              <ActiveFilters f={f} set={set} reset={resetAll} extraChips={extraChips} />
              <p className="mb-3 text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">
                {t('app:search.found', { n: filtered.length })}
              </p>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title={t('app:fav.filteredEmptyTitle')}
                  text={t('app:listSearch.tryOther')}
                  action={hasFilters ? <Button variant="outline" onClick={resetAll}>{t('app:search.reset')}</Button> : undefined}
                />
              ) : (
                <ul className="space-y-4">
                  {filtered.map((v, i) => (
                    <VacancyCard
                      key={v.id}
                      v={v}
                      index={i}
                      activeFilters={f}
                      onFavorite={(_, on) => handleFavoriteChange(v, on)}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
