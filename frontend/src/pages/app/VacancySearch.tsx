import { BookmarkPlus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SubTabs, useVacancyTabs } from '../../components/SubTabs';
import { ActiveFilters, FilterPanel } from '../../components/JobFilters';
import { LoadState } from '../../components/ui';
import { Button, buttonVariants } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Pager } from '../../components/Pager';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { apiErrText } from '../../lib/errors';
import { usePageTitle } from '../../lib/usePageTitle';
import { useApi } from '../../lib/useApi';
import { filtersToQuery, useDebounced, useJobFilters } from '../../lib/useJobFilters';
import { VacancyCard, type VacancyDto } from './VacancyCard';

interface SavedSearch { id: string; name: string; filters: { q?: string; industry?: string | null; kind?: string | null; format?: string | null; city?: string | null; salaryFrom?: number | null; withSalary?: boolean } }

export function VacancySearch() {
  const { t } = useTranslation();
  usePageTitle('nav.vacancies');
  const tabs = useVacancyTabs();
  const toast = useToast();
  const { f, set, reset, hasFilters } = useJobFilters('match');
  const [open, setOpen] = useState(false);
  const dq = useDebounced(f.q, 300);
  const { data, error, loading } = useApi<{ total: number; page: number; pageSize: number; items: VacancyDto[] }>(`/api/vacancies?${filtersToQuery(f, { q: dq })}`);
  const saved = useApi<{ searches: SavedSearch[]; max: number }>('/api/saved-searches');
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [saving, setSaving] = useState(false);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const activeCount = [f.industry, f.kind, f.format, f.city, f.salaryFrom].filter(Boolean).length + (f.withSalary ? 1 : 0);

  const defaultName = () => {
    const parts = [f.q.trim(), f.industry && t(`options:industries.${f.industry}`), f.kind && t(`options:kinds.${f.kind}`), f.city && t(`options:cities.${f.city}`)].filter(Boolean);
    return parts.join(' · ') || t('app:search.any');
  };

  const save = async () => {
    setSaving(true); setNameErr('');
    try {
      await api('POST', '/api/saved-searches', {
        name: name.trim() || defaultName(),
        filters: {
          q: f.q.trim(), industry: f.industry || null, kind: f.kind || null, format: f.format || null,
          city: f.city || null, salaryFrom: f.salaryFrom ? Number(f.salaryFrom) : null, withSalary: f.withSalary,
        },
      });
      toast(t('app:search.savedToast'));
      setSaveOpen(false); setName('');
      await saved.reload();
    } catch (e) {
      if (e && typeof e === 'object' && 'fields' in e && (e as { fields?: Record<string, string> }).fields?.name) setNameErr(t('errors:' + (e as { fields: Record<string, string> }).fields.name, { defaultValue: apiErrText(t, e) }));
      else toast(apiErrText(t, e), 'error');
    } finally { setSaving(false); }
  };

  const applySaved = (s: SavedSearch) => {
    set({
      q: s.filters.q ?? '', industry: s.filters.industry ?? '', kind: s.filters.kind ?? '', format: s.filters.format ?? '',
      city: s.filters.city ?? '', salaryFrom: s.filters.salaryFrom ? String(s.filters.salaryFrom) : '', withSalary: !!s.filters.withSalary,
    });
  };

  const dropSaved = async (s: SavedSearch) => {
    try { await api('DELETE', `/api/saved-searches/${s.id}`); await saved.reload(); } catch (e) { toast(apiErrText(t, e), 'error'); }
  };

  return (
    <div>
      <SubTabs items={tabs} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-navy sm:text-[28px]">{t('app:search.title')}</h1><p className="mt-1 max-w-2xl text-[14px] leading-5 text-muted">{t('app:search.lead')}</p></div>
        <button type="button" onClick={() => { setSaveOpen((o) => !o); setNameErr(''); }} disabled={!hasFilters}
          aria-expanded={saveOpen} className={buttonVariants({ variant: 'outline', size: 'sm' })} title={hasFilters ? undefined : t('app:search.saveNeedsFilters')}>
          <BookmarkPlus size={15} aria-hidden />{t('app:search.save')}
        </button>
      </div>

      {saveOpen && (
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="pop-in mb-4 rounded-[24px] border border-line bg-white p-4 shadow-soft">
          <label htmlFor="saved-name" className="block text-[12px] font-bold text-navy">{t('app:search.saveName')}</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input id="saved-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={defaultName()} autoFocus
              aria-invalid={!!nameErr} className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[14px] outline-none focus:border-brand" />
            <button type="submit" disabled={saving} className={buttonVariants({ size: 'sm', className: 'h-10' })}>{t('common:save')}</button>
            <Button variant="ghost" onClick={() => setSaveOpen(false)}>{t('cancel')}</Button>
          </div>
          <p className="mt-2 text-[12px] text-muted">{t('app:search.saveHint')}</p>
          {nameErr && <p role="alert" className="mt-1 text-[12px] font-semibold text-danger-text">{nameErr}</p>}
        </form>
      )}

      {saved.data && saved.data.searches.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-bold text-muted">{t('app:search.savedSearches')}</span>
          {saved.data.searches.map((s) => (
            <span key={s.id} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-white shadow-sm">
              <button type="button" onClick={() => applySaved(s)} className="px-3 py-1.5 text-[12px] font-bold text-navy hover:bg-brand-50">{s.name}</button>
              <button type="button" onClick={() => void dropSaved(s)} aria-label={t('app:search.deleteSaved', { name: s.name })} className="grid h-8 w-8 place-items-center text-muted hover:bg-danger/10 hover:text-danger-text"><X size={12} aria-hidden /></button>
            </span>
          ))}
        </div>
      )}

      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
        <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
        <label className="sr-only" htmlFor="f-q">{t('app:search.q')}</label>
        <input id="f-q" value={f.q} maxLength={60} onChange={(e) => set({ q: e.target.value })} placeholder={t('app:search.q')} autoComplete="off" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500" />
        <Sheet open={open} onOpenChange={setOpen} title={t('app:search.filters')} side="left" className="lg:hidden" trigger={<Button variant="outline" size="sm" className="lg:hidden"><SlidersHorizontal />{t('app:search.filters')}{activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] text-white">{activeCount}</span>}</Button>}>
          <FilterPanel f={f} set={set} reset={reset} idPrefix="fm" className="border-0 p-0 shadow-none" />
          {data && <Button className="mt-5 w-full" onClick={() => setOpen(false)}>{t('app:search.found', { n: data.total })}</Button>}
        </Sheet>
      </form>
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
        <FilterPanel f={f} set={set} reset={reset} className="hidden lg:sticky lg:top-28 lg:block" />
        <section aria-live="polite" aria-busy={loading && !data} className="min-w-0">
          <ActiveFilters f={f} set={set} reset={reset} />
          {data && <p className="mb-3 text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">{t('app:search.found', { n: data.total })}</p>}
          <LoadState loading={loading && !data} error={error} empty={!!data && data.items.length === 0}
            emptyTitle={t('app:search.emptyTitle')} emptyText={t('app:search.none')}
            emptyAction={hasFilters ? <Button variant="outline" onClick={reset}>{t('app:search.reset')}</Button> : undefined} />
          {data && data.items.length > 0 && (
            <>
              <ul className={`space-y-4 transition-opacity ${loading ? 'opacity-55' : ''}`}>{data.items.map((v, i) => <VacancyCard key={v.id} v={v} index={i} activeFilters={f} />)}</ul>
              <Pager page={f.page} pages={pages} label={t('app:page', { page: f.page, pages })} onChange={(p) => { set({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
