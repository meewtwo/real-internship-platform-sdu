import { ArrowLeft, Briefcase, Building2, Check, ChevronRight, Globe, Mail, MapPin, Phone, RotateCcw, Search, SearchX, SlidersHorizontal, User, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CITY_KEYS, COMPANY_SIZE_KEYS, INDUSTRY_KEYS } from '@sdu/shared';
import { TextAreaField } from '../../components/Field';
import { normalizeSearch } from '../../components/ListSearch';
import { Card, EmptyState, LoadState, PageHeader, StatusBadge, btnDanger, btnGhost, btnPrimary } from '../../components/ui';
import { Button, buttonVariants } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { useToast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { publishReviewCounts, type ReviewCounts } from '../../lib/adminCounts';
import { useAuth } from '../../lib/auth';
import { apiErrText } from '../../lib/errors';
import { FILTER_COLORS, type FilterColorKey } from '../../lib/filterColors';
import { cityLabel, fmtDate, optionLabel } from '../../lib/format';
import { useDebounced } from '../../lib/useJobFilters';
import { usePageTitle } from '../../lib/usePageTitle';
import { useApi } from '../../lib/useApi';
import type { VacancyDto } from './VacancyCard';

type ReviewStatus = 'pending' | 'approved' | 'rejected';
type Tab = 'all' | ReviewStatus;
/** "All" first and selected by default; the other tabs keep their old behaviour (a decided company moves to its new tab). */
const TABS: Tab[] = ['all', 'pending', 'approved', 'rejected'];
const REASON_MAX = 500;
/** Review status → existing StatusBadge colour: pending = amber, approved = green, rejected = red. */
const REVIEW_BADGE: Record<ReviewStatus, string> = { pending: 'interview', approved: 'accepted', rejected: 'rejected' };

interface Company {
  id: string; email: string; phone: string | null; createdAt: string; companyName: string; bin: string; industry: string; industryOther: string | null;
  size: string; city: string; cityOther: string | null; contactName: string; contactSurname: string; position: string; website: string | null; description: string | null;
  reviewStatus: ReviewStatus; rejectionReason: string | null; reviewedAt: string | null; reviewedBy: string | null; vacancyCount: number; publishedCount: number;
}
/** What changed on a card after approve / reject (applied locally at once, then re-synced from the server). */
type Decision = Pick<Company, 'reviewStatus' | 'rejectionReason' | 'reviewedAt' | 'reviewedBy'>;

type CompanyDateRange = '' | '7d' | '30d';
const REVIEW_STATUSES: ReviewStatus[] = ['pending', 'approved', 'rejected'];
const adminSelBase = 'h-10 w-full min-w-0 cursor-pointer rounded-xl border bg-white px-3 text-[13.5px] font-medium text-ink shadow-xs transition hover:border-slate-300 focus:border-brand disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-muted';

/** Admin: all companies or companies by review status (pending / approved / rejected) with shared URL-persisted search & filters. */
export function Companies() {
  const { t } = useTranslation();
  usePageTitle('nav.companies');
  const [sp, setSp] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const tab: Tab = (TABS as string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as Tab) : 'all';
  const q = sp.get('q') ?? '';
  const statusFilter: '' | ReviewStatus = tab === 'all' && (REVIEW_STATUSES as string[]).includes(sp.get('status') ?? '')
    ? (sp.get('status') as ReviewStatus)
    : '';
  const industry = (INDUSTRY_KEYS as readonly string[]).includes(sp.get('industry') ?? '') ? sp.get('industry')! : '';
  const city = (CITY_KEYS as readonly string[]).includes(sp.get('city') ?? '') ? sp.get('city')! : '';
  const size = (COMPANY_SIZE_KEYS as readonly string[]).includes(sp.get('size') ?? '') ? sp.get('size')! : '';
  const dateRange: CompanyDateRange = (['', '7d', '30d'] as const).includes(sp.get('date') as CompanyDateRange) ? (sp.get('date') as CompanyDateRange) : '';

  const dq = useDebounced(q, 250);

  // Switching subsection preserves q, industry, city, size, date; clears status param so it never conflicts with the new tab
  const setTab = (s: Tab) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    if (s === 'all') next.delete('tab'); else next.set('tab', s);
    next.delete('status');
    return next;
  }, { replace: true });

  const setParam = (patch: Record<string, string>) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    return next;
  }, { replace: true });

  const resetFilters = () => setSp((prev) => {
    const next = new URLSearchParams();
    const curTab = prev.get('tab');
    if (curTab && (TABS as string[]).includes(curTab) && curTab !== 'all') next.set('tab', curTab);
    return next;
  }, { replace: true });

  const { data, error, loading, reload, setData } = useApi<{ employers: Company[]; counts: ReviewCounts }>(`/api/admin/employers?status=${tab}`);
  useEffect(() => { if (data?.counts) publishReviewCounts(data.counts); }, [data?.counts]);

  const onDecided = (id: string, d: Decision) => {
    setData((cur) => {
      const old = cur?.employers.find((e) => e.id === id);
      if (!cur || !old) return cur;
      const from = old.reviewStatus, to = d.reviewStatus;
      const counts = from === to ? cur.counts : { ...cur.counts, [from]: Math.max(0, cur.counts[from] - 1), [to]: cur.counts[to] + 1 };
      const employers = tab === 'all' ? cur.employers.map((e) => (e.id === id ? { ...e, ...d } : e)) : cur.employers.filter((e) => e.id !== id);
      return { employers, counts };
    });
    void reload();
  };

  const all = data?.employers ?? [];
  const hasFilters = !!(q || statusFilter || industry || city || size || dateRange);
  const activeCount = [statusFilter, industry, city, size, dateRange].filter(Boolean).length;

  const filtered = useMemo(() => {
    const words = normalizeSearch(dq).split(' ').filter(Boolean);
    const cutoff = dateRange === '7d' ? Date.now() - 7 * 86400_000 : dateRange === '30d' ? Date.now() - 30 * 86400_000 : 0;

    return all.filter((c) => {
      if (tab === 'all' && statusFilter && c.reviewStatus !== statusFilter) return false;
      if (industry && c.industry !== industry) return false;
      if (city && c.city !== city) return false;
      if (size && c.size !== size) return false;
      if (cutoff > 0 && new Date(c.createdAt).getTime() < cutoff) return false;
      if (words.length > 0) {
        const hay = normalizeSearch([
          c.companyName,
          c.bin,
          optionLabel(t, 'industries', c.industry, c.industryOther),
          cityLabel(t, c.city, c.cityOther),
          c.contactName,
          c.contactSurname,
          `${c.contactName} ${c.contactSurname}`,
          c.email,
          c.phone ?? '',
          c.position,
        ].join(' '));
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }, [all, dq, tab, statusFilter, industry, city, size, dateRange, t]);

  const opt = (group: string, keys: readonly string[]) => keys.map((k) => <option key={k} value={k}>{t(`options:${group}.${k}`)}</option>);
  const ctrlCls = (k: FilterColorKey, active: boolean) => `${adminSelBase} ${active ? FILTER_COLORS[k].controlActive : 'border-line'}`;

  const filterPanel = (prefix: string, borderless = false) => (
    <aside aria-label={t('app:search.filters')} className={borderless ? 'space-y-3.5' : 'h-fit space-y-3.5 rounded-[20px] border border-line bg-white p-5 shadow-soft'}>
      <div className="mb-1 flex items-center justify-between border-b border-line pb-3.5">
        <p className="flex items-center gap-2 text-[14.5px] font-extrabold text-navy">
          <SlidersHorizontal size={16} className="text-brand" aria-hidden />{t('app:search.filters')}
        </p>
        <button type="button" onClick={resetFilters} title={t('app:search.reset')} aria-label={t('app:search.reset')} className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
          <RotateCcw size={15} aria-hidden />
        </button>
      </div>

      <div>
        <label htmlFor={`${prefix}-st`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.status.dot}`} aria-hidden />{t('app:approvals.filterStatus')}
        </label>
        <select
          id={`${prefix}-st`}
          value={tab === 'all' ? statusFilter : tab}
          disabled={tab !== 'all'}
          onChange={(e) => setParam({ status: e.target.value })}
          className={ctrlCls('status', tab === 'all' && !!statusFilter)}
        >
          {tab === 'all' && <option value="">{t('app:all')}</option>}
          {REVIEW_STATUSES.map((s) => <option key={s} value={s}>{t(`app:approvals.status.${s}`)}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-ind`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.industry.dot}`} aria-hidden />{t('app:search.industry')}
        </label>
        <select id={`${prefix}-ind`} value={industry} onChange={(e) => setParam({ industry: e.target.value })} className={ctrlCls('industry', !!industry)}>
          <option value="">{t('app:all')}</option>{opt('industries', INDUSTRY_KEYS)}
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
        <label htmlFor={`${prefix}-size`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.size.dot}`} aria-hidden />{t('app:approvals.filterSize')}
        </label>
        <select id={`${prefix}-size`} value={size} onChange={(e) => setParam({ size: e.target.value })} className={ctrlCls('size', !!size)}>
          <option value="">{t('app:all')}</option>{opt('sizes', COMPANY_SIZE_KEYS)}
        </select>
      </div>

      <div>
        <label htmlFor={`${prefix}-date`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
          <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS.date.dot}`} aria-hidden />{t('app:approvals.filterDate')}
        </label>
        <select id={`${prefix}-date`} value={dateRange} onChange={(e) => setParam({ date: e.target.value })} className={ctrlCls('date', !!dateRange)}>
          <option value="">{t('app:apps.dateAll')}</option>
          <option value="7d">{t('app:apps.date7d')}</option>
          <option value="30d">{t('app:apps.date30d')}</option>
        </select>
      </div>

      <button type="button" className={`${buttonVariants({ variant: 'outline', size: 'sm' })} w-full`} onClick={resetFilters}>{t('app:search.reset')}</button>
    </aside>
  );

  const chips: { key: string; label: string; colorKey?: FilterColorKey; clear: () => void }[] = [];
  if (q) chips.push({ key: 'q', label: `“${q}”`, clear: () => setParam({ q: '' }) });
  if (tab === 'all' && statusFilter) chips.push({ key: 'status', colorKey: 'status', label: `${t('app:approvals.filterStatus')}: ${t(`app:approvals.status.${statusFilter}`)}`, clear: () => setParam({ status: '' }) });
  if (industry) chips.push({ key: 'industry', colorKey: 'industry', label: `${t('app:search.industry')}: ${t(`options:industries.${industry}`)}`, clear: () => setParam({ industry: '' }) });
  if (city) chips.push({ key: 'city', colorKey: 'city', label: `${t('app:search.city')}: ${t(`options:cities.${city}`)}`, clear: () => setParam({ city: '' }) });
  if (size) chips.push({ key: 'size', colorKey: 'size', label: `${t('app:approvals.filterSize')}: ${t(`options:sizes.${size}`)}`, clear: () => setParam({ size: '' }) });
  if (dateRange) chips.push({ key: 'date', colorKey: 'date', label: `${t('app:approvals.filterDate')}: ${t(dateRange === '7d' ? 'app:apps.date7d' : 'app:apps.date30d')}`, clear: () => setParam({ date: '' }) });

  return (
    <div>
      <PageHeader title={t('app:approvals.title')} subtitle={t('app:approvals.subtitle')} />
      <div role="tablist" aria-label={t('app:approvals.filter')} className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={tab === s} onClick={() => setTab(s)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3.5 py-2 text-[14px] font-bold transition-colors ${tab === s ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-navy'}`}>
            {t(`app:approvals.tabs.${s}`)}
            {data?.counts && <span className={`rounded-full px-1.5 text-[11px] font-extrabold ${s === 'pending' && data.counts.pending > 0 ? 'bg-orange-dark text-white' : 'bg-slate-100 text-muted'}`}>{data.counts[s]}</span>}
          </button>
        ))}
      </div>

      {/* Search bar + Mobile filter drawer (available in all 4 subsections) */}
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
        <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
        <label className="sr-only" htmlFor="adm-q">{t('app:approvals.searchPh')}</label>
        <input
          id="adm-q"
          value={q}
          maxLength={80}
          onChange={(e) => setParam({ q: e.target.value })}
          placeholder={t('app:approvals.searchPh')}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-slate-500"
        />
        {q && (
          <button type="button" onClick={() => setParam({ q: '' })} aria-label={t('app:listSearch.clear')} className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-slate-100 hover:text-brand">
            <X size={16} aria-hidden />
          </button>
        )}
        <Sheet
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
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
          {filterPanel('admm', true)}
          <Button className="mt-5 w-full" onClick={() => setDrawerOpen(false)}>{t('app:search.found', { n: filtered.length })}</Button>
        </Sheet>
      </form>

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden lg:sticky lg:top-28 lg:block">{filterPanel('admd')}</div>

        <section aria-live="polite" className="min-w-0">
          {chips.length > 0 && (
            <ul className="mb-4 flex flex-wrap items-center gap-2" aria-label={t('app:search.active')}>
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
              <li><button type="button" onClick={resetFilters} className="min-h-8 px-2 text-[12px] font-bold text-brand hover:underline">{t('app:search.clearAll')}</button></li>
            </ul>
          )}

          {data && (
            <p className="mb-3 text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">
              {t('app:search.found', { n: filtered.length })}
            </p>
          )}

          <LoadState loading={loading && !data} error={error} empty={!!data && all.length === 0} emptyText={t(`app:approvals.empty.${tab}`)} />

          {data && all.length > 0 && filtered.length === 0 && (
            <EmptyState
              icon={SearchX}
              title={t('app:approvals.searchEmptyTitle')}
              text={t('app:listSearch.tryOther')}
              action={hasFilters ? <Button variant="outline" onClick={resetFilters}>{t('app:search.reset')}</Button> : undefined}
            />
          )}

          <ul className="space-y-3">
            {filtered.map((e) => (
              <li key={e.id}><CompanyCard c={e} fromTab={tab} showStatus={tab === 'all'} allowRejectApproved={tab === 'all'} onDone={(d) => onDecided(e.id, d)} /></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function CompanyCard({ c, onDone, detail = false, fromTab, showStatus = false, allowRejectApproved = false }: {
  c: Company; onDone: (d: Decision) => void; detail?: boolean; fromTab?: Tab; showStatus?: boolean; allowRejectApproved?: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const closeReject = () => { setRejecting(false); setReason(''); setReasonErr(undefined); };
  const decide = async (kind: 'approve' | 'reject') => {
    if (busy) return;
    if (kind === 'reject' && Array.from(reason.trim()).length > REASON_MAX) { setReasonErr('REJECTION_REASON_TOO_LONG'); return; }
    setBusy(true);
    try {
      const r = await api<{ reviewStatus: ReviewStatus; rejectionReason: string | null }>('POST', `/api/admin/employers/${c.id}/${kind}`, kind === 'reject' ? { reason: reason.trim() || null } : undefined);
      toast(t(kind === 'approve' ? 'app:approvals.approved' : 'app:approvals.rejected'));
      closeReject(); // the card may stay on screen ("All" tab, company page)
      onDone({ reviewStatus: r.reviewStatus, rejectionReason: r.rejectionReason, reviewedAt: new Date().toISOString(), reviewedBy: user?.email ?? null });
    } catch (e) {
      if (e instanceof ApiError && e.fields.reason) setReasonErr(e.fields.reason); else toast(apiErrText(t, e), 'error');
    } finally { setBusy(false); }
  };
  const canReject = c.reviewStatus === 'pending' || (allowRejectApproved && c.reviewStatus === 'approved');
  const row = (icon: React.ReactNode, text: React.ReactNode) => <li className="flex min-w-0 items-center gap-2"><span aria-hidden className="shrink-0 text-muted">{icon}</span><span className="min-w-0 break-words">{text}</span></li>;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {detail ? <h1 className="text-[24px] font-extrabold text-navy">{c.companyName}</h1>
            : <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-extrabold text-navy"><Link to={`/admin/companies/${c.id}`} state={{ fromTab }} className="hover:text-brand hover:underline">{c.companyName}</Link>
              {showStatus && <StatusBadge status={REVIEW_BADGE[c.reviewStatus]} label={t(`app:approvals.status.${c.reviewStatus}`)} />}</h2>}
          <p className="text-[13px] text-muted">{t('app:approvals.bin', { bin: c.bin })} · {t('app:approvals.registered', { date: fmtDate(c.createdAt) })}</p>
        </div>
        {!rejecting && (
          <div className="flex flex-wrap gap-2">
            {c.reviewStatus !== 'approved' && <button type="button" disabled={busy} aria-busy={busy} className={btnPrimary} onClick={() => void decide('approve')}><Check size={16} aria-hidden />{t('app:approvals.approve')}</button>}
            {canReject && <button type="button" disabled={busy} className={btnDanger} onClick={() => setRejecting(true)}><X size={15} aria-hidden />{t('app:approvals.reject')}</button>}
          </div>
        )}
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-[13.5px] text-ink sm:grid-cols-2">
        {row(<Building2 size={14} />, `${optionLabel(t, 'industries', c.industry, c.industryOther)} · ${t(`options:sizes.${c.size}`)}`)}
        {row(<MapPin size={14} />, cityLabel(t, c.city, c.cityOther))}
        {row(<User size={14} />, `${c.contactName} ${c.contactSurname} · ${c.position}`)}
        {row(<Mail size={14} />, <a href={`mailto:${c.email}`} className="text-brand hover:underline">{c.email}</a>)}
        {c.phone && row(<Phone size={14} />, c.phone)}
        {c.website && row(<Globe size={14} />, <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="text-brand hover:underline">{c.website}</a>)}
        {row(<Briefcase size={14} />, <Link to={`/admin/vacancies?company=${c.id}`} className="font-semibold text-brand hover:underline">{t('app:company.vacancyCount', { count: c.vacancyCount, published: c.publishedCount })}</Link>)}
      </ul>
      {c.description && <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-page px-3 py-2 text-[13.5px] text-ink">{c.description}</p>}
      {c.reviewStatus !== 'pending' && (
        <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted"><Users size={13} aria-hidden />
          {t(`app:approvals.reviewed.${c.reviewStatus}`, { date: c.reviewedAt ? fmtDate(c.reviewedAt) : '—', by: c.reviewedBy ?? '—' })}
        </p>
      )}
      {c.reviewStatus === 'rejected' && c.rejectionReason && <p className="mt-1 rounded-lg bg-danger/5 px-3 py-2 text-[13px] text-danger-text"><b>{t('app:approvals.reason')}:</b> {c.rejectionReason}</p>}
      {!detail && !rejecting && (
        <div className="mt-3 flex justify-end">
          <Link to={`/admin/companies/${c.id}`} state={{ fromTab }} className={btnGhost} aria-label={t('app:company.viewAria', { name: c.companyName })}>{t('app:company.view')}<ChevronRight size={15} aria-hidden /></Link>
        </div>
      )}
      {rejecting && (
        <div className="mt-3 border-t border-line pt-3">
          {c.reviewStatus === 'approved' && <p role="note" className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900 ring-1 ring-amber-300">{t('app:approvals.rejectApprovedWarn', { count: c.publishedCount })}</p>}
          <TextAreaField name="reason" label={t('app:approvals.reasonLabel')} value={reason} onChange={(x) => { setReason(x); setReasonErr(undefined); }} max={REASON_MAX} rows={3} placeholder={t('app:approvals.reasonPh')} error={reasonErr} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} aria-busy={busy} className={btnDanger} onClick={() => void decide('reject')}>{t('app:approvals.confirmReject')}</button>
            <button type="button" disabled={busy} className={btnGhost} onClick={closeReject}>{t('cancel')}</button>
          </div>
        </div>
      )}
    </Card>
  );
}

const VAC_FILTERS = ['', 'published', 'draft', 'closed', 'expired'] as const;
type VacFilter = (typeof VAC_FILTERS)[number];
const th = 'px-3 py-2 text-left text-[11.5px] font-extrabold uppercase tracking-wide text-muted';
const td = 'px-3 py-2 align-top';
/** Expired = still "published" in the database but the application deadline has passed (students no longer see it). */
const vacStatus = (v: VacancyDto) => (v.status === 'published' && v.expired ? 'expired' : v.status);

/** After a decision on the company page: refresh the pending badge on "Companies". */
const refreshNavCounts = () => { api<{ counts: ReviewCounts }>('GET', '/api/admin/employers/counts').then((r) => publishReviewCounts(r.counts)).catch(() => undefined); };

/** "Back to companies": the tab the admin came from, else the company's own status tab. */
const backTo = (c: Company | undefined, fromTab: Tab | undefined) => {
  const tab = fromTab ?? c?.reviewStatus ?? 'all';
  return tab === 'all' ? '/admin/companies' : `/admin/companies?tab=${tab}`;
};

/** Admin: one company (details + review actions) and every vacancy it created, drafts included, filterable by status. */
export function CompanyDetail() {
  const { t } = useTranslation();
  usePageTitle('nav.companies');
  const { id } = useParams();
  const loc = useLocation();
  const [status, setStatus] = useState<VacFilter>('');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<{ company: Company; vacancies: VacancyDto[]; counts: Record<'all' | Exclude<VacFilter, ''>, number>; total: number; page: number; pageSize: number }>(
    `/api/admin/employers/${id}?${new URLSearchParams({ status, sort, page: String(page) })}`);
  const c = data?.company;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const pick = (s: VacFilter) => { setStatus(s); setPage(1); };
  const emptyText = !data ? '' : data.counts.all > 0 ? t('app:company.noneWithStatus')
    : c?.reviewStatus === 'approved' ? t('app:company.noVacancies') : t('app:company.noVacanciesUnapproved');
  return (
    <div>
      <Link to={backTo(c, (loc.state as { fromTab?: Tab } | null)?.fromTab)} className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-brand hover:underline"><ArrowLeft size={14} aria-hidden />{t('app:company.back')}</Link>
      <LoadState loading={loading && !data} error={error} />
      {c && <CompanyCard c={c} onDone={() => { void reload(); refreshNavCounts(); }} detail />}
      {data && (
        <Card className="mt-4">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-[18px] font-extrabold text-navy">{t('app:company.vacancies')}</h2>
            <label className="text-[12px] font-bold text-navy">{t('app:company.sort')}
              <select value={sort} onChange={(e) => { setSort(e.target.value as 'newest' | 'oldest'); setPage(1); }} className="ml-2 h-9 rounded-lg border border-line bg-white px-2 text-[13px] font-normal">
                <option value="newest">{t('app:company.sortNewest')}</option><option value="oldest">{t('app:company.sortOldest')}</option>
              </select>
            </label>
          </div>
          <div role="tablist" aria-label={t('app:company.filter')} className="mb-3 flex flex-wrap gap-1 border-b border-line">
            {VAC_FILTERS.map((s) => (
              <button key={s || 'all'} type="button" role="tab" aria-selected={status === s} onClick={() => pick(s)}
                className={`-mb-px flex items-center gap-1.5 border-b-[3px] px-3 py-1.5 text-[13px] font-bold transition-colors ${status === s ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-navy'}`}>
                {s ? t(`app:company.vacancyStatus.${s}`) : t('app:all')}
                <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-extrabold text-muted">{data.counts[s || 'all']}</span>
              </button>
            ))}
          </div>
          <LoadState loading={false} error={null} empty={data.vacancies.length === 0} emptyText={emptyText} />
          {data.vacancies.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[13.5px] text-ink">
                <thead className="border-b border-line"><tr>
                  <th className={th}>{t('app:form.title')}</th><th className={th}>{t('app:form.kind')}</th><th className={th}>{t('app:detail.status')}</th>
                  <th className={th}>{t('app:form.industry')}</th><th className={th}>{t('app:form.city')}</th><th className={th}>{t('app:form.format')}</th>
                  <th className={th}>{t('app:company.created')}</th><th className={th}>{t('app:company.deadline')}</th><th className={`${th} text-right`}>{t('app:company.applicants')}</th>
                </tr></thead>
                <tbody>
                  {data.vacancies.map((v) => (
                    <tr key={v.id} className="border-b border-line/60 last:border-0">
                      <td className={`${td} font-bold`}><Link to={`/admin/vacancies/${v.id}`} className="text-navy hover:text-brand hover:underline">{v.title}</Link></td>
                      <td className={td}>{t(`options:kinds.${v.kind}`)}</td>
                      <td className={td}><StatusBadge status={vacStatus(v)} label={t(`app:company.vacancyStatus.${vacStatus(v)}`)} /></td>
                      <td className={td}>{optionLabel(t, 'industries', v.industry, v.industryOther)}</td>
                      <td className={td}>{cityLabel(t, v.city, v.cityOther)}</td>
                      <td className={td}>{t(`options:formats.${v.workFormat}`)}</td>
                      <td className={`${td} whitespace-nowrap`}>{fmtDate(v.createdAt)}</td>
                      <td className={`${td} whitespace-nowrap`}>{v.deadline ? fmtDate(v.deadline) : '—'}</td>
                      <td className={`${td} text-right tabular-nums`}>{v.applicants ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-center gap-3" aria-label={t('app:page', { page, pages })}>
              <button type="button" className={btnGhost} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('app:prev')}</button>
              <span className="text-[13px] font-bold text-navy">{t('app:page', { page, pages })}</span>
              <button type="button" className={btnGhost} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>{t('app:next')}</button>
            </nav>
          )}
        </Card>
      )}
    </div>
  );
}
