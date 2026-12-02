import {
  Building2, CalendarClock, Check, ChevronDown, Clock, ExternalLink, Eye, Globe,
  MapPin, RotateCcw, Search, SearchX, SlidersHorizontal, Users, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { CITY_KEYS, INDUSTRY_KEYS, VACANCY_KINDS, WORK_FORMATS } from '@sdu/shared';
import { CompanyLogo } from '../../components/CompanyLogo';
import { normalizeSearch } from '../../components/ListSearch';
import { Modal } from '../../components/Modal';
import { Card, EmptyState, LoadState, PageHeader, SkillChips, StatusBadge, btnGhost, btnGhostSm } from '../../components/ui';
import { Button, buttonVariants } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FILTER_COLORS, type FilterColorKey } from '../../lib/filterColors';
import { cityLabel, fmtDate, optionLabel } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useDebounced } from '../../lib/useJobFilters';
import { usePageTitle } from '../../lib/usePageTitle';
import { useSalary } from '../../lib/useSalary';
import { cn } from '../../lib/utils';
import type { VacancyDto } from './VacancyCard';

type ReviewStatus = 'pending' | 'approved' | 'rejected';
type VacTab = 'all' | 'published' | 'draft' | 'closed' | 'expired';
type SortKey = 'newest' | 'oldest' | 'deadline' | 'applicants' | 'company';

const TABS: VacTab[] = ['all', 'published', 'draft', 'closed', 'expired'];
const SORTS: SortKey[] = ['newest', 'oldest', 'deadline', 'applicants', 'company'];
const REVIEW_STATUSES: ReviewStatus[] = ['pending', 'approved', 'rejected'];
const REVIEW_BADGE: Record<ReviewStatus, string> = { pending: 'interview', approved: 'accepted', rejected: 'rejected' };

interface AdminVacancy extends VacancyDto {
  company: VacancyDto['company'] & { reviewStatus: ReviewStatus };
}
interface CompanyOption {
  id: string;
  name: string;
  reviewStatus: ReviewStatus;
}
interface AdminVacanciesResponse {
  vacancies: AdminVacancy[];
  counts: Record<VacTab, number>;
  total: number;
  page: number;
  pageSize: number;
  companies: CompanyOption[];
}

const selBase = 'h-10 w-full min-w-0 cursor-pointer rounded-xl border bg-white px-3 text-[13px] font-medium text-ink shadow-xs transition hover:border-slate-300 focus:border-brand';
const inpBase = 'h-9 w-full min-w-0 rounded-xl border bg-white px-2.5 text-[12.5px] font-medium text-ink shadow-xs transition hover:border-slate-300 focus:border-brand';

/** Searchable company picker styled consistently with the filter panel controls. */
function CompanySearchSelect({
  id, value, companies, active, onChange,
}: {
  id: string; value: string; companies: CompanyOption[]; active: boolean; onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDocClick); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const selected = companies.find((c) => c.id === value);
  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return companies;
    return companies.filter((c) => normalizeSearch(c.name).includes(q));
  }, [companies, query]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${selBase} flex items-center justify-between gap-2 text-left ${active ? FILTER_COLORS.company.controlActive : 'border-line'}`}
      >
        <span className={`truncate ${selected ? 'text-ink' : 'text-muted'}`}>
          {selected ? selected.name : t('app:all')}
        </span>
        <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-float">
          <div className="flex items-center gap-1.5 border-b border-line px-2.5 py-1.5">
            <Search size={14} className="shrink-0 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('app:adminVacancies.companySearchPh')}
              autoFocus
              className="h-7 min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-slate-400"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={t('app:listSearch.clear')} className="text-muted hover:text-navy">
                <X size={13} aria-hidden />
              </button>
            )}
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto p-1 text-[13px]">
            <li>
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => { onChange(''); setOpen(false); setQuery(''); }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition hover:bg-slate-50 ${!value ? 'bg-brand-50/70 font-bold text-brand-dark' : 'text-ink'}`}
              >
                <span>{t('app:all')}</span>
                {!value && <Check size={13} aria-hidden />}
              </button>
            </li>
            {filtered.length === 0 ? (
              <li className="px-2.5 py-2 text-center text-[12px] text-muted">{t('app:adminVacancies.companyNoMatch')}</li>
            ) : (
              filtered.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === c.id}
                    onClick={() => { onChange(c.id); setOpen(false); setQuery(''); }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-slate-50 ${value === c.id ? 'bg-emerald-50 font-bold text-emerald-800' : 'text-ink'}`}
                  >
                    <span className="truncate">{c.name}</span>
                    {value === c.id && <Check size={13} className="shrink-0" aria-hidden />}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Read-only vacancy detail modal reusing the shared Modal + design system components. */
function VacancyReadOnlyModal({ vacancy, onClose }: { vacancy: AdminVacancy | null; onClose: () => void }) {
  const { t } = useTranslation();
  const salary = useSalary();
  const effectiveStatus = vacancy ? (vacancy.status === 'published' && vacancy.expired ? 'expired' : vacancy.status) : 'draft';
  const sl = vacancy ? salary(vacancy.salaryMin, vacancy.salaryMax) : null;

  return (
    <Modal
      open={!!vacancy}
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={vacancy?.title ?? ''}
      subtitle={vacancy?.company.name}
      size="lg"
      footer={
        vacancy && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/admin/companies/${vacancy.company.id}`} className={btnGhostSm}>
                <Building2 size={14} aria-hidden />{t('app:adminVacancies.viewCompany')}
              </Link>
              <Link to={`/admin/vacancies/${vacancy.id}`} className={btnGhostSm}>
                <ExternalLink size={14} aria-hidden />{t('app:mine.openFullPage')}
              </Link>
            </div>
            <button type="button" onClick={onClose} className={btnGhost}>{t('close')}</button>
          </div>
        )
      }
    >
      {vacancy && sl && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start gap-3 rounded-xl bg-slate-50 p-3.5">
            <CompanyLogo name={vacancy.company.name} companyId={vacancy.company.id} logoUpdatedAt={vacancy.company.logoUpdatedAt} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={effectiveStatus} label={t(`app:company.vacancyStatus.${effectiveStatus}`)} />
                <StatusBadge status={REVIEW_BADGE[vacancy.company.reviewStatus]} label={`${t('app:adminVacancies.companyStatusShort')}: ${t(`app:approvals.status.${vacancy.company.reviewStatus}`)}`} />
              </div>
              <p className={sl.has ? 'text-[18px] font-extrabold text-navy' : 'text-[13px] font-medium text-muted'}>
                {sl.text}{sl.has && <span className="ml-1.5 text-[12px] font-medium text-muted">{t('app:salary.perMonth')}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                <span>{t(`options:kinds.${vacancy.kind}`)}</span>
                <span>·</span>
                <span>{t(`options:formats.${vacancy.workFormat}`)}</span>
                <span>·</span>
                <span>{cityLabel(t, vacancy.city, vacancy.cityOther)}</span>
                <span>·</span>
                <span>{optionLabel(t, 'industries', vacancy.industry, vacancy.industryOther)}</span>
                {vacancy.minGpa && <><span>·</span><span>{t('app:minGpa', { gpa: vacancy.minGpa })}</span></>}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                <span>{t('app:company.created')}: {vacancy.createdAt ? fmtDate(vacancy.createdAt) : '—'}</span>
                <span>·</span>
                <span>{vacancy.deadline ? t('app:deadline', { date: fmtDate(vacancy.deadline) }) : t('app:mine.noDeadline')}</span>
                <span>·</span>
                <span>{t('app:adminVacancies.applicantsCount', { n: vacancy.applicants ?? 0 })}</span>
                {vacancy.company.website && (
                  <>
                    <span>·</span>
                    <a href={vacancy.company.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-brand hover:underline">
                      <Globe size={12} aria-hidden />{vacancy.company.website.replace(/^https?:\/\//, '')}
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-1 text-[12px] font-extrabold uppercase tracking-wide text-muted">{t('app:detail.description')}</h3>
            <p className="whitespace-pre-wrap break-words text-[14px] leading-6 text-ink">{vacancy.description}</p>
          </div>

          <div>
            <h3 className="mb-1.5 text-[12px] font-extrabold uppercase tracking-wide text-muted">{t('app:detail.required')}</h3>
            <SkillChips neutral={vacancy.requiredSkills} emptyText={t('app:adminVacancies.noSkills')} />
          </div>

          <p className="rounded-xl bg-brand-50 px-3 py-2 text-[12px] font-semibold text-navy">
            {t('app:detail.adminView')}
          </p>
        </div>
      )}
    </Modal>
  );
}

/** Admin → Vacancies: platform-wide vacancies across all companies with URL-persisted search, color-coded filters, sort, and pagination. */
export function AdminVacancies() {
  const { t } = useTranslation();
  usePageTitle('nav.vacancies');
  const salary = useSalary();
  const [sp, setSp] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedVacancy, setSelectedVacancy] = useState<AdminVacancy | null>(null);

  const tab: VacTab = (TABS as string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as VacTab) : 'all';
  const q = sp.get('q') ?? '';
  const company = sp.get('company') ?? '';
  const companyStatus: '' | ReviewStatus = (REVIEW_STATUSES as string[]).includes(sp.get('companyStatus') ?? '') ? (sp.get('companyStatus') as ReviewStatus) : '';
  const industry = (INDUSTRY_KEYS as readonly string[]).includes(sp.get('industry') ?? '') ? sp.get('industry')! : '';
  const kind = (VACANCY_KINDS as readonly string[]).includes(sp.get('kind') ?? '') ? sp.get('kind')! : '';
  const format = (WORK_FORMATS as readonly string[]).includes(sp.get('format') ?? '') ? sp.get('format')! : '';
  const city = (CITY_KEYS as readonly string[]).includes(sp.get('city') ?? '') ? sp.get('city')! : '';
  const salaryFrom = /^\d+$/.test(sp.get('salaryFrom') ?? '') ? sp.get('salaryFrom')! : '';
  const salaryTo = /^\d+$/.test(sp.get('salaryTo') ?? '') ? sp.get('salaryTo')! : '';
  const createdFrom = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('createdFrom') ?? '') ? sp.get('createdFrom')! : '';
  const createdTo = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('createdTo') ?? '') ? sp.get('createdTo')! : '';
  const deadlineFrom = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('deadlineFrom') ?? '') ? sp.get('deadlineFrom')! : '';
  const deadlineTo = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('deadlineTo') ?? '') ? sp.get('deadlineTo')! : '';
  const applicants: '' | 'with' | 'without' = sp.get('applicants') === 'with' || sp.get('applicants') === 'without' ? (sp.get('applicants') as 'with' | 'without') : '';
  const sort: SortKey = (SORTS as string[]).includes(sp.get('sort') ?? '') ? (sp.get('sort') as SortKey) : 'newest';
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1);

  const dq = useDebounced(q, 250);
  const dSalaryFrom = useDebounced(salaryFrom, 300);
  const dSalaryTo = useDebounced(salaryTo, 300);

  const setParam = (patch: Record<string, string>, resetPage = true) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    if (resetPage) next.delete('page');
    return next;
  }, { replace: true });

  const setTab = (nextTab: VacTab) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    if (nextTab === 'all') next.delete('tab'); else next.set('tab', nextTab);
    next.delete('page');
    return next;
  }, { replace: true });

  const resetFilters = () => setSp((prev) => {
    const next = new URLSearchParams();
    const curTab = prev.get('tab');
    if (curTab && (TABS as string[]).includes(curTab) && curTab !== 'all') next.set('tab', curTab);
    const curSort = prev.get('sort');
    if (curSort && (SORTS as string[]).includes(curSort) && curSort !== 'newest') next.set('sort', curSort);
    return next;
  }, { replace: true });

  const apiUrl = useMemo(() => {
    const p = new URLSearchParams();
    if (tab !== 'all') p.set('status', tab);
    if (dq.trim()) p.set('q', dq.trim());
    if (company) p.set('company', company);
    if (companyStatus) p.set('companyStatus', companyStatus);
    if (industry) p.set('industry', industry);
    if (kind) p.set('kind', kind);
    if (format) p.set('format', format);
    if (city) p.set('city', city);
    if (dSalaryFrom) p.set('salaryFrom', dSalaryFrom);
    if (dSalaryTo) p.set('salaryTo', dSalaryTo);
    if (createdFrom) p.set('createdFrom', createdFrom);
    if (createdTo) p.set('createdTo', createdTo);
    if (deadlineFrom) p.set('deadlineFrom', deadlineFrom);
    if (deadlineTo) p.set('deadlineTo', deadlineTo);
    if (applicants) p.set('applicants', applicants);
    if (sort !== 'newest') p.set('sort', sort);
    if (page > 1) p.set('page', String(page));
    return `/api/admin/vacancies?${p.toString()}`;
  }, [tab, dq, company, companyStatus, industry, kind, format, city, dSalaryFrom, dSalaryTo, createdFrom, createdTo, deadlineFrom, deadlineTo, applicants, sort, page]);

  const { data, error, loading } = useApi<AdminVacanciesResponse>(apiUrl);
  const companies = data?.companies ?? [];
  const vacancies = data?.vacancies ?? [];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const hasFilters = !!(q || company || companyStatus || industry || kind || format || city || salaryFrom || salaryTo || createdFrom || createdTo || deadlineFrom || deadlineTo || applicants);
  const activeFilterCount = [
    company, companyStatus, industry, kind, format, city,
    salaryFrom || salaryTo, createdFrom || createdTo, deadlineFrom || deadlineTo, applicants,
  ].filter(Boolean).length;

  const opt = (group: string, keys: readonly string[]) => keys.map((k) => <option key={k} value={k}>{t(`options:${group}.${k}`)}</option>);
  const ctrlCls = (k: FilterColorKey, active: boolean) => `${selBase} ${active ? FILTER_COLORS[k].controlActive : 'border-line'}`;
  const inpCls = (k: FilterColorKey, active: boolean) => `${inpBase} ${active ? FILTER_COLORS[k].controlActive : 'border-line'}`;

  const filterLabel = (htmlFor: string, k: FilterColorKey, label: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-navy">
      <span className={`size-2 shrink-0 rounded-full ${FILTER_COLORS[k].dot}`} aria-hidden />
      <span>{label}</span>
    </label>
  );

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

      {/* Company (searchable select) */}
      <div>
        {filterLabel(`${prefix}-co`, 'company', t('app:adminVacancies.filterCompany'))}
        <CompanySearchSelect id={`${prefix}-co`} value={company} companies={companies} active={!!company} onChange={(v) => setParam({ company: v })} />
      </div>

      {/* Company approval status */}
      <div>
        {filterLabel(`${prefix}-cs`, 'status', t('app:adminVacancies.filterCompanyStatus'))}
        <select id={`${prefix}-cs`} value={companyStatus} onChange={(e) => setParam({ companyStatus: e.target.value })} className={ctrlCls('status', !!companyStatus)}>
          <option value="">{t('app:all')}</option>
          {REVIEW_STATUSES.map((s) => <option key={s} value={s}>{t(`app:approvals.status.${s}`)}</option>)}
        </select>
      </div>

      {/* Industry */}
      <div>
        {filterLabel(`${prefix}-ind`, 'industry', t('app:search.industry'))}
        <select id={`${prefix}-ind`} value={industry} onChange={(e) => setParam({ industry: e.target.value })} className={ctrlCls('industry', !!industry)}>
          <option value="">{t('app:all')}</option>{opt('industries', INDUSTRY_KEYS)}
        </select>
      </div>

      {/* Type */}
      <div>
        {filterLabel(`${prefix}-kind`, 'kind', t('app:search.kind'))}
        <select id={`${prefix}-kind`} value={kind} onChange={(e) => setParam({ kind: e.target.value })} className={ctrlCls('kind', !!kind)}>
          <option value="">{t('app:all')}</option>{opt('kinds', VACANCY_KINDS)}
        </select>
      </div>

      {/* Format */}
      <div>
        {filterLabel(`${prefix}-fmt`, 'format', t('app:search.format'))}
        <select id={`${prefix}-fmt`} value={format} onChange={(e) => setParam({ format: e.target.value })} className={ctrlCls('format', !!format)}>
          <option value="">{t('app:all')}</option>{opt('formats', WORK_FORMATS)}
        </select>
      </div>

      {/* City */}
      <div>
        {filterLabel(`${prefix}-city`, 'city', t('app:search.city'))}
        <select id={`${prefix}-city`} value={city} onChange={(e) => setParam({ city: e.target.value })} className={ctrlCls('city', !!city)}>
          <option value="">{t('app:all')}</option>{opt('cities', CITY_KEYS.filter((c) => c !== 'other'))}
        </select>
      </div>

      {/* Salary from / to */}
      <div>
        {filterLabel(`${prefix}-sf`, 'salary', t('app:adminVacancies.filterSalary'))}
        <div className="grid grid-cols-2 gap-2">
          <input
            id={`${prefix}-sf`}
            type="text"
            inputMode="numeric"
            value={salaryFrom}
            onChange={(e) => setParam({ salaryFrom: e.target.value.replace(/\D/g, '').slice(0, 9) })}
            placeholder={t('app:adminVacancies.from')}
            aria-label={`${t('app:adminVacancies.filterSalary')} ${t('app:adminVacancies.from')}`}
            className={inpCls('salary', !!salaryFrom)}
          />
          <input
            id={`${prefix}-st`}
            type="text"
            inputMode="numeric"
            value={salaryTo}
            onChange={(e) => setParam({ salaryTo: e.target.value.replace(/\D/g, '').slice(0, 9) })}
            placeholder={t('app:adminVacancies.to')}
            aria-label={`${t('app:adminVacancies.filterSalary')} ${t('app:adminVacancies.to')}`}
            className={inpCls('salary', !!salaryTo)}
          />
        </div>
      </div>

      {/* Created date (range) */}
      <div>
        {filterLabel(`${prefix}-cf`, 'date', t('app:adminVacancies.filterCreated'))}
        <div className="grid grid-cols-2 gap-2">
          <input
            id={`${prefix}-cf`}
            type="date"
            value={createdFrom}
            onChange={(e) => setParam({ createdFrom: e.target.value })}
            aria-label={`${t('app:adminVacancies.filterCreated')} ${t('app:adminVacancies.from')}`}
            className={inpCls('date', !!createdFrom)}
          />
          <input
            id={`${prefix}-ct`}
            type="date"
            value={createdTo}
            onChange={(e) => setParam({ createdTo: e.target.value })}
            aria-label={`${t('app:adminVacancies.filterCreated')} ${t('app:adminVacancies.to')}`}
            className={inpCls('date', !!createdTo)}
          />
        </div>
      </div>

      {/* Application deadline (range) */}
      <div>
        {filterLabel(`${prefix}-df`, 'deadline', t('app:adminVacancies.filterDeadline'))}
        <div className="grid grid-cols-2 gap-2">
          <input
            id={`${prefix}-df`}
            type="date"
            value={deadlineFrom}
            onChange={(e) => setParam({ deadlineFrom: e.target.value })}
            aria-label={`${t('app:adminVacancies.filterDeadline')} ${t('app:adminVacancies.from')}`}
            className={inpCls('deadline', !!deadlineFrom)}
          />
          <input
            id={`${prefix}-dt`}
            type="date"
            value={deadlineTo}
            onChange={(e) => setParam({ deadlineTo: e.target.value })}
            aria-label={`${t('app:adminVacancies.filterDeadline')} ${t('app:adminVacancies.to')}`}
            className={inpCls('deadline', !!deadlineTo)}
          />
        </div>
      </div>

      {/* Applicants */}
      <div>
        {filterLabel(`${prefix}-app`, 'applicants', t('app:adminVacancies.filterApplicants'))}
        <select id={`${prefix}-app`} value={applicants} onChange={(e) => setParam({ applicants: e.target.value })} className={ctrlCls('applicants', !!applicants)}>
          <option value="">{t('app:all')}</option>
          <option value="with">{t('app:adminVacancies.withApplicants')}</option>
          <option value="without">{t('app:adminVacancies.withoutApplicants')}</option>
        </select>
      </div>

      <button type="button" className={`${buttonVariants({ variant: 'outline', size: 'sm' })} w-full`} onClick={resetFilters}>
        {t('app:search.reset')}
      </button>
    </aside>
  );

  // Active filter chips (each in its assigned filter color)
  const chips: { key: string; label: string; colorKey?: FilterColorKey; clear: () => void }[] = [];
  if (q) chips.push({ key: 'q', label: `“${q}”`, clear: () => setParam({ q: '' }) });
  if (company) {
    const coName = companies.find((c) => c.id === company)?.name ?? company;
    chips.push({ key: 'company', colorKey: 'company', label: `${t('app:adminVacancies.filterCompany')}: ${coName}`, clear: () => setParam({ company: '' }) });
  }
  if (companyStatus) chips.push({ key: 'companyStatus', colorKey: 'status', label: `${t('app:adminVacancies.filterCompanyStatus')}: ${t(`app:approvals.status.${companyStatus}`)}`, clear: () => setParam({ companyStatus: '' }) });
  if (industry) chips.push({ key: 'industry', colorKey: 'industry', label: `${t('app:search.industry')}: ${t(`options:industries.${industry}`)}`, clear: () => setParam({ industry: '' }) });
  if (kind) chips.push({ key: 'kind', colorKey: 'kind', label: `${t('app:search.kind')}: ${t(`options:kinds.${kind}`)}`, clear: () => setParam({ kind: '' }) });
  if (format) chips.push({ key: 'format', colorKey: 'format', label: `${t('app:search.format')}: ${t(`options:formats.${format}`)}`, clear: () => setParam({ format: '' }) });
  if (city) chips.push({ key: 'city', colorKey: 'city', label: `${t('app:search.city')}: ${t(`options:cities.${city}`)}`, clear: () => setParam({ city: '' }) });
  if (salaryFrom || salaryTo) {
    const range = salaryFrom && salaryTo ? `${salaryFrom}–${salaryTo}` : salaryFrom ? `≥ ${salaryFrom}` : `≤ ${salaryTo}`;
    chips.push({ key: 'salary', colorKey: 'salary', label: `${t('app:adminVacancies.filterSalary')}: ${range}`, clear: () => setParam({ salaryFrom: '', salaryTo: '' }) });
  }
  if (createdFrom || createdTo) {
    const range = createdFrom && createdTo ? `${createdFrom} – ${createdTo}` : createdFrom ? `≥ ${createdFrom}` : `≤ ${createdTo}`;
    chips.push({ key: 'created', colorKey: 'date', label: `${t('app:adminVacancies.filterCreated')}: ${range}`, clear: () => setParam({ createdFrom: '', createdTo: '' }) });
  }
  if (deadlineFrom || deadlineTo) {
    const range = deadlineFrom && deadlineTo ? `${deadlineFrom} – ${deadlineTo}` : deadlineFrom ? `≥ ${deadlineFrom}` : `≤ ${deadlineTo}`;
    chips.push({ key: 'deadline', colorKey: 'deadline', label: `${t('app:adminVacancies.filterDeadline')}: ${range}`, clear: () => setParam({ deadlineFrom: '', deadlineTo: '' }) });
  }
  if (applicants) {
    chips.push({ key: 'applicants', colorKey: 'applicants', label: `${t('app:adminVacancies.filterApplicants')}: ${t(applicants === 'with' ? 'app:adminVacancies.withApplicants' : 'app:adminVacancies.withoutApplicants')}`, clear: () => setParam({ applicants: '' }) });
  }

  return (
    <div>
      <PageHeader title={t('app:adminVacancies.title')} subtitle={t('app:adminVacancies.subtitle')} />

      {/* Sub-section tabs with live counters */}
      <div role="tablist" aria-label={t('app:adminVacancies.tabsLabel')} className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={tab === s}
            onClick={() => setTab(s)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3.5 py-2 text-[14px] font-bold transition-colors ${tab === s ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-navy'}`}
          >
            {s === 'all' ? t('app:all') : t(`app:company.vacancyStatus.${s}`)}
            {data?.counts && (
              <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-extrabold tabular-nums text-muted">
                {data.counts[s]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Full-width search bar + Mobile filter drawer */}
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 shadow-soft focus-within:border-brand/40 focus-within:ring-4 focus-within:ring-brand/5">
        <span className="grid w-10 shrink-0 place-items-center text-brand" aria-hidden><Search size={19} /></span>
        <label className="sr-only" htmlFor="adm-vac-q">{t('app:adminVacancies.searchPh')}</label>
        <input
          id="adm-vac-q"
          value={q}
          maxLength={120}
          onChange={(e) => setParam({ q: e.target.value })}
          placeholder={t('app:adminVacancies.searchPh')}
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
              {activeFilterCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] text-white">{activeFilterCount}</span>}
            </Button>
          }
        >
          {filterPanel('admvacm', true)}
          <Button className="mt-5 w-full" onClick={() => setDrawerOpen(false)}>{t('app:search.found', { n: data?.total ?? 0 })}</Button>
        </Sheet>
      </form>

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden lg:sticky lg:top-28 lg:block">{filterPanel('admvacd')}</div>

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
              <li>
                <button type="button" onClick={resetFilters} className="min-h-8 px-2 text-[12px] font-bold text-brand hover:underline">
                  {t('app:search.clearAll')}
                </button>
              </li>
            </ul>
          )}

          {data && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xl font-extrabold tracking-[-0.025em] text-navy" role="status">
                {t('app:search.found', { n: data.total })}
              </p>
              <label className="flex items-center gap-2 text-[12.5px] font-bold text-navy">
                <span>{t('app:company.sort')}</span>
                <select
                  value={sort}
                  onChange={(e) => setParam({ sort: e.target.value === 'newest' ? '' : e.target.value })}
                  className="h-9 rounded-xl border border-line bg-white px-2.5 text-[13px] font-semibold text-ink"
                >
                  {SORTS.map((s) => (
                    <option key={s} value={s}>{t(`app:adminVacancies.sort.${s}`)}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <LoadState loading={loading && !data} error={error} />

          {data && vacancies.length === 0 && (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title={t('app:adminVacancies.emptyFilteredTitle')}
                text={t('app:listSearch.tryOther')}
                action={<Button variant="outline" onClick={resetFilters}>{t('app:adminVacancies.clearFilters')}</Button>}
              />
            ) : (
              <EmptyState
                title={t(`app:adminVacancies.empty.${tab}`)}
                text=""
              />
            )
          )}

          {vacancies.length > 0 && (
            <ul className="space-y-3">
              {vacancies.map((v) => {
                const effStatus = v.status === 'published' && v.expired ? 'expired' : v.status;
                const sl = salary(v.salaryMin, v.salaryMax);
                const appCount = v.applicants ?? 0;

                const matchCompany = !!company && v.company.id === company;
                const matchCompanyStatus = !!companyStatus && v.company.reviewStatus === companyStatus;
                const matchIndustry = !!industry && v.industry === industry;
                const matchKind = !!kind && v.kind === kind;
                const matchFormat = !!format && v.workFormat === format;
                const matchCity = !!city && v.city === city;
                const matchSalary = !!(salaryFrom || salaryTo) && sl.has;
                const matchCreated = !!(createdFrom || createdTo);
                const matchDeadline = !!(deadlineFrom || deadlineTo) && !!v.deadline;
                const matchApplicants = !!applicants;

                return (
                  <li key={v.id}>
                    <Card>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <CompanyLogo name={v.company.name} companyId={v.company.id} logoUpdatedAt={v.company.logoUpdatedAt} className="mt-0.5 rounded-[14px] shadow-sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-[17px] font-extrabold leading-snug text-navy">
                                <button type="button" onClick={() => setSelectedVacancy(v)} className="text-left hover:text-brand hover:underline">
                                  {v.title}
                                </button>
                              </h2>
                              <StatusBadge status={effStatus} label={t(`app:company.vacancyStatus.${effStatus}`)} />
                            </div>

                            {/* Company + Approval status */}
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px]">
                              <Link
                                to={`/admin/companies/${v.company.id}`}
                                className={cn(
                                  'inline-flex items-center gap-1 font-bold transition hover:underline',
                                  matchCompany ? `rounded-md px-2 py-0.5 ${FILTER_COLORS.company.badge}` : 'text-brand',
                                )}
                              >
                                {matchCompany ? <Check size={12} aria-hidden /> : <Building2 size={13} aria-hidden />}
                                <span>{v.company.name}</span>
                              </Link>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
                                  matchCompanyStatus
                                    ? FILTER_COLORS.status.badge
                                    : v.company.reviewStatus === 'approved'
                                      ? 'bg-ok/15 text-ok-text ring-1 ring-inset ring-ok/30'
                                      : v.company.reviewStatus === 'rejected'
                                        ? 'bg-danger/10 text-danger-text ring-1 ring-inset ring-danger/30'
                                        : 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-300',
                                )}
                              >
                                {matchCompanyStatus && <Check size={11} aria-hidden />}
                                {t(`app:approvals.status.${v.company.reviewStatus}`)}
                              </span>
                            </div>

                            {/* Salary */}
                            <p className={cn('mt-2 inline-flex flex-wrap items-baseline gap-1.5', matchSalary ? `rounded-lg px-2 py-0.5 ${FILTER_COLORS.salary.badge}` : sl.has ? 'text-[15px] font-extrabold text-navy' : 'text-[12.5px] font-medium text-muted')}>
                              {matchSalary && <Check size={12} className="self-center" aria-hidden />}
                              <span>{sl.text}</span>
                              {sl.has && <span className={cn('text-[11px] font-medium', matchSalary ? 'opacity-80' : 'text-muted')}>{t('app:salary.perMonth')}</span>}
                            </p>
                          </div>
                        </div>

                        {/* Actions: View (read-only popup) + View company */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => setSelectedVacancy(v)} className={btnGhostSm}>
                            <Eye size={14} aria-hidden />{t('app:adminVacancies.view')}
                          </button>
                          <Link to={`/admin/companies/${v.company.id}`} className={btnGhostSm}>
                            <Building2 size={14} aria-hidden />{t('app:adminVacancies.viewCompany')}
                          </Link>
                        </div>
                      </div>

                      {/* Metadata chips (color-coded when matching an active filter) */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', matchKind ? FILTER_COLORS.kind.badge : 'bg-slate-100 font-semibold text-slate-700')}>
                          {matchKind && <Check size={11} aria-hidden />}{t(`options:kinds.${v.kind}`)}
                        </span>
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', matchIndustry ? FILTER_COLORS.industry.badge : 'bg-slate-100 font-semibold text-slate-700')}>
                          {matchIndustry && <Check size={11} aria-hidden />}{optionLabel(t, 'industries', v.industry, v.industryOther)}
                        </span>
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', matchFormat ? FILTER_COLORS.format.badge : 'bg-slate-100 font-semibold text-slate-700')}>
                          {matchFormat && <Check size={11} aria-hidden />}{t(`options:formats.${v.workFormat}`)}
                        </span>
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5', matchCity ? FILTER_COLORS.city.badge : 'bg-slate-100 font-semibold text-slate-700')}>
                          {matchCity ? <Check size={11} aria-hidden /> : <MapPin size={11} aria-hidden />}
                          {cityLabel(t, v.city, v.cityOther)}
                        </span>
                      </div>

                      {/* Footer row: Created, Deadline, Applicants */}
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-[12px] text-muted">
                        <span className={cn('inline-flex items-center gap-1', matchCreated && `rounded-md px-2 py-0.5 ${FILTER_COLORS.date.badge}`)}>
                          {matchCreated ? <Check size={11} aria-hidden /> : <Clock size={12} aria-hidden />}
                          {t('app:company.created')}: {v.createdAt ? fmtDate(v.createdAt) : '—'}
                        </span>
                        <span className={cn('inline-flex items-center gap-1', matchDeadline && `rounded-md px-2 py-0.5 ${FILTER_COLORS.deadline.badge}`)}>
                          {matchDeadline ? <Check size={11} aria-hidden /> : <CalendarClock size={12} aria-hidden />}
                          {v.deadline ? t('app:deadline', { date: fmtDate(v.deadline) }) : t('app:mine.noDeadline')}
                        </span>
                        <span className={cn('inline-flex items-center gap-1 tabular-nums', matchApplicants && `rounded-md px-2 py-0.5 ${FILTER_COLORS.applicants.badge}`)}>
                          {matchApplicants ? <Check size={11} aria-hidden /> : <Users size={12} aria-hidden />}
                          {t('app:adminVacancies.applicantsCount', { n: appCount })}
                        </span>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <nav className="mt-5 flex items-center justify-center gap-3" aria-label={t('app:page', { page, pages })}>
              <button type="button" className={btnGhost} disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) }, false)}>
                {t('app:prev')}
              </button>
              <span className="text-[13px] font-bold text-navy">{t('app:page', { page, pages })}</span>
              <button type="button" className={btnGhost} disabled={page >= pages} onClick={() => setParam({ page: String(page + 1) }, false)}>
                {t('app:next')}
              </button>
            </nav>
          )}
        </section>
      </div>

      <VacancyReadOnlyModal vacancy={selectedVacancy} onClose={() => setSelectedVacancy(null)} />
    </div>
  );
}
