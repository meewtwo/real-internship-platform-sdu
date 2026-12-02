import { AlertTriangle, Check, MapPin, MessageSquare, RotateCcw, Search, SearchX, SlidersHorizontal, Sparkles, X, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { CITY_KEYS, INDUSTRY_KEYS, VACANCY_KINDS, WORK_FORMATS } from '@sdu/shared';
import { normalizeSearch } from '../../components/ListSearch';
import { Modal } from '../../components/Modal';
import {
  Card, EmptyState, LoadState, MatchBadge, PageHeader, StatusBadge,
  btnDangerSm, btnDangerSolid, btnGhost, btnGhostSm,
} from '../../components/ui';
import { Button, buttonVariants } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { apiErrText } from '../../lib/errors';
import { FILTER_COLORS, type FilterColorKey } from '../../lib/filterColors';
import { cityLabel, fmtDate, optionLabel } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useDebounced } from '../../lib/useJobFilters';
import { usePageTitle } from '../../lib/usePageTitle';

interface App {
  id: string;
  status: string;
  matchPercent: number;
  createdAt: string;
  updatedAt?: string;
  vacancy: {
    id: string;
    title: string;
    company: string;
    kind: string;
    industry?: string;
    industryOther?: string | null;
    workFormat?: string;
    city?: string;
    cityOther?: string | null;
    deadline?: string | null;
    expired?: boolean;
    status: string;
    requiredSkills?: string[];
  };
  events: { status: string; at: string }[];
}

const FLOW = ['applied', 'viewed', 'shortlisted', 'interview', 'accepted'] as const;
const ALL_STATUSES = ['applied', 'viewed', 'shortlisted', 'interview', 'accepted', 'rejected', 'withdrawn'] as const;
type DateRange = '' | '7d' | '30d';
type AppSort = 'newest' | 'oldest' | 'match' | 'company' | 'updated';

/** Visual application pipeline including explicit Rejected / Withdrawn terminal states. */
function Progress({ status, events }: { status: string; events: { status: string; at: string }[] }) {
  const { t } = useTranslation();
  const terminal = status === 'rejected' || status === 'withdrawn';
  const reached = terminal
    ? Math.max(0, ...events.map((e) => FLOW.indexOf(e.status as (typeof FLOW)[number])))
    : Math.max(0, FLOW.indexOf(status as (typeof FLOW)[number]));
  const terminalAt = events.find((e) => e.status === status)?.at;

  return (
    <div className="mt-3.5 flex flex-wrap items-center gap-2.5 overflow-x-auto border-t border-line pt-3 text-[12px]">
      <ol className="flex min-w-max items-center gap-1.5" aria-label={t('app:apps.history')}>
        {FLOW.map((s, i) => {
          const done = i <= reached;
          const at = events.find((e) => e.status === s)?.at;
          if (terminal && !done) return null;
          return (
            <li key={s} className="flex items-center gap-1.5">
              <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${done ? 'bg-navy text-white' : 'bg-slate-100 text-muted ring-1 ring-line'}`}>
                {done ? <Check size={11} strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span className={done ? 'font-bold text-navy' : 'text-muted'}>{t(`options:appStatuses.${s}`)}</span>
              {at && <span className="hidden text-muted sm:inline">{fmtDate(at)}</span>}
              {(i < FLOW.length - 1 && (!terminal || i < reached)) && <span className={`h-px w-4 ${i < reached ? 'bg-navy' : 'bg-line'}`} aria-hidden />}
            </li>
          );
        })}
        {terminal && (
          <li className="flex items-center gap-1.5">
            <span className="h-px w-4 bg-danger/40" aria-hidden />
            <span className={`grid size-5 shrink-0 place-items-center rounded-full text-white ${status === 'rejected' ? 'bg-danger-text' : 'bg-slate-500'}`}>
              <XCircle size={12} aria-hidden />
            </span>
            <span className={`font-bold ${status === 'rejected' ? 'text-danger-text' : 'text-slate-600'}`}>
              {t(`options:appStatuses.${status}`)}
            </span>
            {terminalAt && <span className="hidden text-muted sm:inline">{fmtDate(terminalAt)}</span>}
          </li>
        )}
      </ol>
    </div>
  );
}

const selBase = 'h-10 w-full min-w-0 cursor-pointer rounded-xl border bg-white px-3 text-[13.5px] font-medium text-ink shadow-xs transition hover:border-slate-300 focus:border-brand';

export function MyApplications() {
  const { t } = useTranslation();
  usePageTitle('nav.applications');
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ applications: App[] }>('/api/applications');
  const [sp, setSp] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<App | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const q = sp.get('q') ?? '';
  const statuses = useMemo(
    () => (sp.get('status') ?? '').split(',').filter((s) => (ALL_STATUSES as readonly string[]).includes(s)),
    [sp],
  );
  const industry = (INDUSTRY_KEYS as readonly string[]).includes(sp.get('industry') ?? '') ? sp.get('industry')! : '';
  const kind = (VACANCY_KINDS as readonly string[]).includes(sp.get('kind') ?? '') ? sp.get('kind')! : '';
  const format = (WORK_FORMATS as readonly string[]).includes(sp.get('format') ?? '') ? sp.get('format')! : '';
  const city = (CITY_KEYS as readonly string[]).includes(sp.get('city') ?? '') ? sp.get('city')! : '';
  const dateRange: DateRange = (['', '7d', '30d'] as const).includes(sp.get('date') as DateRange) ? (sp.get('date') as DateRange) : '';
  const minMatch = (sp.get('minMatch') ?? '').replace(/\D/g, '').slice(0, 3);
  const sort: AppSort = (['newest', 'oldest', 'match', 'company', 'updated'] as const).includes(sp.get('sort') as AppSort)
    ? (sp.get('sort') as AppSort)
    : 'newest';

  const dq = useDebounced(q, 250);

  const setParam = (patch: Record<string, string>) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    return next;
  }, { replace: true });

  const toggleStatus = (st: string) => {
    const next = statuses.includes(st) ? statuses.filter((x) => x !== st) : [...statuses, st];
    setParam({ status: next.join(',') });
  };

  const resetAll = () => setSp(new URLSearchParams(), { replace: true });

  const hasFilters = !!(q || statuses.length || industry || kind || format || city || dateRange || minMatch);
  const activeCount = (statuses.length > 0 ? 1 : 0) + [industry, kind, format, city, dateRange, minMatch].filter(Boolean).length;

  const all = data?.applications ?? [];

  const filtered = useMemo(() => {
    const words = normalizeSearch(dq).split(' ').filter(Boolean);
    const minM = minMatch ? Math.min(100, Number(minMatch)) : 0;
    const cutoff = dateRange === '7d' ? Date.now() - 7 * 86400_000 : dateRange === '30d' ? Date.now() - 30 * 86400_000 : 0;

    const list = all.filter((a) => {
      if (statuses.length > 0 && !statuses.includes(a.status)) return false;
      if (industry && a.vacancy.industry !== industry) return false;
      if (kind && a.vacancy.kind !== kind) return false;
      if (format && a.vacancy.workFormat !== format) return false;
      if (city && a.vacancy.city !== city) return false;
      if (minM > 0 && a.matchPercent < minM) return false;
      if (cutoff > 0 && new Date(a.createdAt).getTime() < cutoff) return false;
      if (words.length > 0) {
        const hay = normalizeSearch([
          a.vacancy.title,
          a.vacancy.company,
          a.status,
          t(`options:appStatuses.${a.status}`),
          ...(a.vacancy.requiredSkills ?? []),
        ].join(' '));
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === 'oldest') sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    else if (sort === 'match') sorted.sort((a, b) => b.matchPercent - a.matchPercent);
    else if (sort === 'company') sorted.sort((a, b) => a.vacancy.company.localeCompare(b.vacancy.company));
    else if (sort === 'updated') sorted.sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt));
    else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted;
  }, [all, dq, statuses, industry, kind, format, city, minMatch, dateRange, sort, t]);

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await api('POST', `/api/applications/${withdrawTarget.id}/withdraw`);
      toast(t('app:apps.withdrawn'));
      setWithdrawTarget(null);
      await reload();
    } catch (e) {
      toast(apiErrText(t, e), 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  const opt = (group: string, keys: readonly string[]) => keys.map((k) => <option key={k} value={k}>{t(`options:${group}.${k}`)}</option>);
  const ctrlCls = (k: FilterColorKey, active: boolean) => `${selBase} ${active ? FILTER_COLORS[k].controlActive : 'border-line'}`;

  const filterPanel = (prefix: string, borderless = false) => (
    <aside aria-label={t('app:search.filters')} className={borderless ? 'space-y-3.5' : 'h-fit space-y-3.5 rounded-[20px] border border-line bg-white p-5 shadow-soft'}>
      <div className="mb-1 flex items-center justify-between border-b border-line pb-3.5">
        <p className="flex items-center gap-2 text-[14.5px] font-extrabold text-navy">
          <SlidersHorizontal size={16} className="text-brand" aria-hidden />{t('app:search.filters')}
        </p>
        <button type="button" onClick={resetAll} title={t('app:search.reset')} aria-label={t('app:search.reset')} className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
          <RotateCcw size={15} aria-hidden />
        </button>
      </div>

      {/* Multi-select Status checkboxes */}
      <fieldset>
        <legend className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.status.dot}`} aria-hidden />
          <span>{t('app:detail.status')}</span>
        </legend>
        <div className="grid grid-cols-2 gap-1.5">
          {ALL_STATUSES.map((st) => {
            const checked = statuses.includes(st);
            return (
              <label key={st} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[12px] font-semibold transition ${checked ? FILTER_COLORS.status.controlActive : 'border-line bg-slate-50/70 text-ink hover:bg-slate-100/70'}`}>
                <input type="checkbox" checked={checked} onChange={() => toggleStatus(st)} className="size-3.5 shrink-0 rounded accent-fuchsia-700" />
                <span className="truncate">{t(`options:appStatuses.${st}`)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${prefix}-ind`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.industry.dot}`} aria-hidden />{t('app:search.industry')}
        </label>
        <select id={`${prefix}-ind`} value={industry} onChange={(e) => setParam({ industry: e.target.value })} className={ctrlCls('industry', !!industry)}>
          <option value="">{t('app:all')}</option>{opt('industries', INDUSTRY_KEYS)}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-kind`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.kind.dot}`} aria-hidden />{t('app:search.kind')}
        </label>
        <select id={`${prefix}-kind`} value={kind} onChange={(e) => setParam({ kind: e.target.value })} className={ctrlCls('kind', !!kind)}>
          <option value="">{t('app:all')}</option>{opt('kinds', VACANCY_KINDS)}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-fmt`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.format.dot}`} aria-hidden />{t('app:search.format')}
        </label>
        <select id={`${prefix}-fmt`} value={format} onChange={(e) => setParam({ format: e.target.value })} className={ctrlCls('format', !!format)}>
          <option value="">{t('app:all')}</option>{opt('formats', WORK_FORMATS)}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-city`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.city.dot}`} aria-hidden />{t('app:search.city')}
        </label>
        <select id={`${prefix}-city`} value={city} onChange={(e) => setParam({ city: e.target.value })} className={ctrlCls('city', !!city)}>
          <option value="">{t('app:all')}</option>{opt('cities', CITY_KEYS.filter((c) => c !== 'other'))}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-date`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.date.dot}`} aria-hidden />{t('app:apps.filterDate')}
        </label>
        <select id={`${prefix}-date`} value={dateRange} onChange={(e) => setParam({ date: e.target.value })} className={ctrlCls('date', !!dateRange)}>
          <option value="">{t('app:apps.dateAll')}</option>
          <option value="7d">{t('app:apps.date7d')}</option>
          <option value="30d">{t('app:apps.date30d')}</option>
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-match`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.salary.dot}`} aria-hidden />{t('app:apps.filterMinMatch')}
        </label>
        <input
          id={`${prefix}-match`}
          inputMode="numeric"
          maxLength={3}
          value={minMatch}
          onChange={(e) => setParam({ minMatch: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          placeholder="0–100%"
          className={ctrlCls('salary', !!minMatch)}
        />
      </div>

      <div>
        <label htmlFor={`${prefix}-sort`} className="mb-1.5 block text-[12px] font-bold text-navy">{t('app:search.sort')}</label>
        <select id={`${prefix}-sort`} value={sort} onChange={(e) => setParam({ sort: e.target.value === 'newest' ? '' : e.target.value })} className={`${selBase} border-line`}>
          <option value="newest">{t('app:apps.sortNewest')}</option>
          <option value="oldest">{t('app:apps.sortOldest')}</option>
          <option value="match">{t('app:search.sortMatch')}</option>
          <option value="company">{t('app:apps.sortCompany')}</option>
          <option value="updated">{t('app:apps.sortUpdated')}</option>
        </select>
      </div>

      <button type="button" className={`${buttonVariants({ variant: 'outline', size: 'sm' })} w-full`} onClick={resetAll}>{t('app:search.reset')}</button>
    </aside>
  );

  const chips: { key: string; label: string; colorKey?: FilterColorKey; clear: () => void }[] = [];
  if (q) chips.push({ key: 'q', label: `“${q}”`, clear: () => setParam({ q: '' }) });
  for (const st of statuses) {
    chips.push({ key: `st-${st}`, colorKey: 'status', label: `${t('app:detail.status')}: ${t(`options:appStatuses.${st}`)}`, clear: () => toggleStatus(st) });
  }
  if (industry) chips.push({ key: 'industry', colorKey: 'industry', label: `${t('app:search.industry')}: ${t(`options:industries.${industry}`)}`, clear: () => setParam({ industry: '' }) });
  if (kind) chips.push({ key: 'kind', colorKey: 'kind', label: `${t('app:search.kind')}: ${t(`options:kinds.${kind}`)}`, clear: () => setParam({ kind: '' }) });
  if (format) chips.push({ key: 'format', colorKey: 'format', label: `${t('app:search.format')}: ${t(`options:formats.${format}`)}`, clear: () => setParam({ format: '' }) });
  if (city) chips.push({ key: 'city', colorKey: 'city', label: `${t('app:search.city')}: ${t(`options:cities.${city}`)}`, clear: () => setParam({ city: '' }) });
  if (dateRange) chips.push({ key: 'date', colorKey: 'date', label: `${t('app:apps.filterDate')}: ${t(dateRange === '7d' ? 'app:apps.date7d' : 'app:apps.date30d')}`, clear: () => setParam({ date: '' }) });
  if (minMatch) chips.push({ key: 'minMatch', colorKey: 'salary', label: `${t('app:apps.filterMinMatch')}: ≥${minMatch}%`, clear: () => setParam({ minMatch: '' }) });

  return (
    <div>
      <PageHeader title={t('app:apps.title')} />

      <LoadState
        loading={loading && !data}
        error={error}
        empty={!!data && all.length === 0}
        emptyText={t('app:apps.empty')}
        emptyAction={<Link to="/vacancies" className={btnGhost}>{t('app:search.title')}</Link>}
      />

      {data && all.length > 0 && (
        <>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
            <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
            <label className="sr-only" htmlFor="app-q">{t('app:listSearch.appsPh')}</label>
            <input
              id="app-q"
              value={q}
              maxLength={80}
              onChange={(e) => setParam({ q: e.target.value })}
              placeholder={t('app:listSearch.appsPh')}
              autoComplete="off"
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500"
            />
            {q && (
              <button type="button" onClick={() => setParam({ q: '' })} aria-label={t('app:listSearch.clear')} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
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
              {filterPanel('am', true)}
              <Button className="mt-5 w-full" onClick={() => setOpen(false)}>{t('app:search.found', { n: filtered.length })}</Button>
            </Sheet>
          </form>

          <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
            <div className="hidden lg:sticky lg:top-28 lg:block">{filterPanel('ad')}</div>

            <section aria-live="polite" className="min-w-0">
              {chips.length > 0 && (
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
                    <li><button type="button" onClick={resetAll} className="min-h-8 px-2 text-[12px] font-bold text-brand hover:underline">{t('app:search.clearAll')}</button></li>
                  </ul>
                  <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
                    <Sparkles size={12} className="shrink-0 text-brand" aria-hidden />
                    <span>{t('app:search.highlightLegend')}</span>
                  </p>
                </div>
              )}

              <p className="mb-3 text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">
                {t('app:search.found', { n: filtered.length })}
              </p>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title={t('app:listSearch.appsEmpty')}
                  text={t('app:listSearch.tryOther')}
                  action={hasFilters ? <Button variant="outline" onClick={resetAll}>{t('app:search.reset')}</Button> : undefined}
                />
              ) : (
                <ul className="space-y-3">
                  {filtered.map((a) => {
                    const vacClosed = a.vacancy.status !== 'published';
                    const vacExpired = !vacClosed && !!a.vacancy.expired;
                    const mInd = !!industry && a.vacancy.industry === industry;
                    const mKind = !!kind && a.vacancy.kind === kind;
                    const mFmt = !!format && a.vacancy.workFormat === format;
                    const mCity = !!city && a.vacancy.city === city;

                    return (
                      <li key={a.id}>
                        <Card>
                          <div className="flex flex-wrap items-start gap-4">
                            <MatchBadge percent={a.matchPercent} size={50} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-[16.5px] font-extrabold text-navy">
                                  <Link to={`/vacancies/${a.vacancy.id}`} className="hover:text-brand hover:underline">{a.vacancy.title}</Link>
                                </h2>
                                <StatusBadge status={a.status} label={t(`options:appStatuses.${a.status}`)} />
                                {vacClosed && <StatusBadge status="closed" label={t('app:mine.status.closed')} />}
                                {vacExpired && <StatusBadge status="expired" label={t('app:mine.status.expired')} />}
                              </div>
                              <p className="mt-0.5 text-[13px] text-muted">
                                {a.vacancy.company} · {t('app:apps.appliedOn', { date: fmtDate(a.createdAt) })}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                {a.vacancy.kind && (
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] ${mKind ? FILTER_COLORS.kind.badge : 'bg-slate-100 font-semibold text-slate-700'}`}>
                                    {mKind && <Check size={11} aria-hidden />}{t(`options:kinds.${a.vacancy.kind}`)}
                                  </span>
                                )}
                                {a.vacancy.workFormat && (
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] ${mFmt ? FILTER_COLORS.format.badge : 'bg-slate-100 font-semibold text-slate-700'}`}>
                                    {mFmt && <Check size={11} aria-hidden />}{t(`options:formats.${a.vacancy.workFormat}`)}
                                  </span>
                                )}
                                {a.vacancy.industry && (
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] ${mInd ? FILTER_COLORS.industry.badge : 'bg-slate-100 font-semibold text-slate-700'}`}>
                                    {mInd && <Check size={11} aria-hidden />}{optionLabel(t, 'industries', a.vacancy.industry, a.vacancy.industryOther ?? null)}
                                  </span>
                                )}
                                {a.vacancy.city && (
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] ${mCity ? FILTER_COLORS.city.badge : 'bg-slate-100 font-semibold text-slate-700'}`}>
                                    {mCity ? <Check size={11} aria-hidden /> : <MapPin size={11} aria-hidden />}
                                    {cityLabel(t, a.vacancy.city, a.vacancy.cityOther ?? null)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {!['withdrawn', 'rejected'].includes(a.status) && (
                                <Link to={`/messages/${a.id}`} className={btnGhostSm}>
                                  <MessageSquare size={14} aria-hidden />{t('app:chat.open')}
                                </Link>
                              )}
                              {!['withdrawn', 'accepted', 'rejected'].includes(a.status) && (
                                <button type="button" onClick={() => setWithdrawTarget(a)} className={btnDangerSm}>
                                  {t('app:apps.withdraw')}
                                </button>
                              )}
                            </div>
                          </div>
                          <Progress status={a.status} events={a.events} />
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {/* Shared Withdraw Confirmation Modal */}
      <Modal
        open={!!withdrawTarget}
        onOpenChange={(o) => { if (!o) setWithdrawTarget(null); }}
        title={t('app:apps.withdrawModalTitle')}
        subtitle={withdrawTarget ? `${withdrawTarget.vacancy.title} · ${withdrawTarget.vacancy.company}` : undefined}
        size="sm"
        busy={withdrawing}
        footer={
          <>
            <button type="button" disabled={withdrawing} onClick={() => setWithdrawTarget(null)} className={btnGhost}>{t('cancel')}</button>
            <button type="button" disabled={withdrawing} onClick={() => void confirmWithdraw()} className={btnDangerSolid}>{t('app:apps.withdraw')}</button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger/10 text-danger-text" aria-hidden>
            <AlertTriangle size={20} />
          </span>
          <p className="text-[14px] leading-6 text-ink">{t('app:apps.withdrawModalBody')}</p>
        </div>
      </Modal>
    </div>
  );
}
