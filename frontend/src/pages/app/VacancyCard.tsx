import { ArrowUpRight, BadgeCheck, CalendarClock, Check, MapPin, Star } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { MatchResult } from '@sdu/shared';
import { MatchBadge, SkillChips, StatusBadge } from '../../components/ui';
import { CompanyLogo } from '../../components/CompanyLogo';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { FILTER_COLORS, salaryMatchesFilter } from '../../lib/filterColors';
import { cityLabel, fmtDate, optionLabel } from '../../lib/format';
import type { JobFilterState } from '../../lib/useJobFilters';
import { useSalary } from '../../lib/useSalary';
import { cn } from '../../lib/utils';

export interface VacancyDto {
  id: string; title: string; description: string; kind: string; industry: string; industryOther?: string | null; city: string; cityOther: string | null; workFormat: string; minGpa: string | null;
  deadline: string | null; status: string; publishedAt: string | null; createdAt?: string; expired?: boolean; publishRequested?: boolean; requiredSkills: string[]; company: { id: string; name: string; website: string | null; logoUpdatedAt?: string | null }; applicants?: number;
  salaryMin: number | null; salaryMax: number | null; match?: MatchResult | null; applied?: boolean; favorite?: boolean;
}

/** Fields the search looks in: title, company and required skills. */
export const vacancySearchFields = (v: VacancyDto) => [v.title, v.company.name, ...v.requiredSkills];

export function FavoriteStar({ id, initial, onChange }: { id: string; initial: boolean; onChange?: (v: boolean) => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [on, setOn] = useState(initial);
  const [pop, setPop] = useState(0);
  if (user?.role !== 'student') return null;
  const toggle = async () => {
    const next = !on; setOn(next); setPop((n) => n + 1);
    try { await (next ? api('PUT', `/api/favorites/${id}`) : api('DELETE', `/api/favorites/${id}`)); onChange?.(next); } catch { setOn(!next); }
  };
  const label = t(on ? 'app:fav.remove' : 'app:fav.add');
  return (
    <button type="button" onClick={() => void toggle()} aria-pressed={on} aria-label={label} title={label} className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-orange-50 hover:text-orange">
      <Star key={pop} size={19} className={`${pop > 0 ? 'star-pop' : ''} ${on ? 'fill-orange text-orange' : ''}`} aria-hidden />
    </button>
  );
}

/** A consistent, scan-friendly vacancy card with color-coded filter-match highlights. */
export function VacancyCard({ v, index = 0, onFavorite, base = '/vacancies', companyBase, compact = false, activeFilters }: {
  v: VacancyDto; index?: number; onFavorite?: (id: string, on: boolean) => void;
  base?: string; companyBase?: string; compact?: boolean; activeFilters?: Partial<JobFilterState>;
}) {
  const { t } = useTranslation();
  const salary = useSalary()(v.salaryMin, v.salaryMax);
  const m = v.match;
  const unavailable = v.status !== 'published' || !!v.expired;
  const unavailStatus = v.status === 'closed' ? 'closed' : v.expired ? 'expired' : v.status;

  const matchIndustry = !!activeFilters?.industry && v.industry === activeFilters.industry;
  const matchKind = !!activeFilters?.kind && v.kind === activeFilters.kind;
  const matchFormat = !!activeFilters?.format && v.workFormat === activeFilters.format;
  const matchCity = !!activeFilters?.city && v.city === activeFilters.city;
  const matchSalary = salaryMatchesFilter(v, activeFilters);

  return (
    <li className={cn('fade-up card-hover group relative flex rounded-[20px] border border-line bg-white p-4 shadow-soft sm:p-5', compact ? 'h-full flex-col p-5' : 'flex-col', unavailable && 'opacity-80')} style={{ ['--i' as string]: Math.min(index, 8) }}>
      <div className="flex w-full items-start gap-3.5">
        <CompanyLogo name={v.company.name} companyId={v.company.id} logoUpdatedAt={v.company.logoUpdatedAt} className="mt-0.5 rounded-[14px] shadow-sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1.5">
            <div className="min-w-0 flex-1">
              <p className="mb-1 flex flex-wrap items-center gap-1.5 truncate text-[12px] font-semibold text-muted">
                {companyBase ? <Link to={`${companyBase}/${v.company.id}`} className="truncate transition hover:text-brand">{v.company.name}</Link> : <span className="truncate">{v.company.name}</span>}
                <BadgeCheck size={13} className="shrink-0 text-brand" aria-label={t('app:home.verified')} />
                {unavailable && <StatusBadge status={unavailStatus} label={t(`app:mine.status.${unavailStatus}`)} />}
              </p>
              <h2 className="min-w-0 text-[17px] font-extrabold leading-[1.3] tracking-[-0.02em]">
                <Link to={`${base}/${v.id}`} className="text-navy decoration-brand/30 decoration-2 underline-offset-4 transition group-hover:text-brand group-hover:underline">{v.title}</Link>
              </h2>
            </div>
            {m && <MatchBadge percent={m.percent} size={compact ? 46 : 52} />}
            <FavoriteStar id={v.id} initial={!!v.favorite} onChange={(on) => onFavorite?.(v.id, on)} />
          </div>

          {/* Salary (highlighted in Salary color when salaryFrom / withSalary filter matches) */}
          <p className={cn('mt-2 inline-flex flex-wrap items-baseline gap-1.5 tracking-[-0.02em]', matchSalary ? `rounded-lg px-2 py-0.5 ${FILTER_COLORS.salary.badge}` : salary.has ? 'text-[16px] font-extrabold text-navy' : 'text-[13px] font-medium text-muted')}>
            {matchSalary && <Check size={13} className="shrink-0 self-center" aria-hidden />}
            <span className={matchSalary ? 'text-[15px] font-extrabold' : ''}>{salary.text}</span>
            {salary.has && <span className={cn('text-[11px] font-medium tracking-normal', matchSalary ? 'opacity-80' : 'text-muted')}>{t('app:salary.perMonth')}</span>}
          </p>

          {/* City & Deadline (City highlighted in City color when city filter matches) */}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-muted">
            <span className={cn('inline-flex items-center gap-1', matchCity && `rounded-md px-2 py-0.5 ${FILTER_COLORS.city.badge}`)}>
              {matchCity ? <Check size={12} aria-hidden /> : <MapPin size={13} aria-hidden />}
              {v.workFormat === 'remote' && !matchCity ? t('options:formats.remote') : cityLabel(t, v.city, v.cityOther)}
            </span>
            {v.deadline && <span className="flex items-center gap-1"><CalendarClock size={13} aria-hidden />{fmtDate(v.deadline)}</span>}
          </p>
        </div>
      </div>

      <p className={cn('mt-3 line-clamp-2 text-[13px] leading-5 text-muted', compact && 'mb-4')}>{v.description}</p>

      {/* Tags: Neutral by default; matching active filters pop in their assigned filter color + Check icon */}
      <div className={cn('mt-3 flex flex-wrap items-center gap-1.5', compact && 'mt-auto')}>
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px]', matchKind ? FILTER_COLORS.kind.badge : 'bg-slate-100 font-semibold text-slate-700')}>
          {matchKind && <Check size={11} aria-hidden />}{t(`options:kinds.${v.kind}`)}
        </span>
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px]', matchFormat ? FILTER_COLORS.format.badge : 'bg-slate-100 font-semibold text-slate-700')}>
          {matchFormat && <Check size={11} aria-hidden />}{t(`options:formats.${v.workFormat}`)}
        </span>
        {!compact && (
          <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px]', matchIndustry ? FILTER_COLORS.industry.badge : 'bg-slate-100 font-semibold text-slate-700')}>
            {matchIndustry && <Check size={11} aria-hidden />}{optionLabel(t, 'industries', v.industry, v.industryOther)}
          </span>
        )}
        {v.minGpa && <Badge>{t('app:minGpa', { gpa: v.minGpa })}</Badge>}
        {v.applied && !unavailable && <Badge tone="success">{t('app:search.applied')}</Badge>}
        {compact && <Link to={`${base}/${v.id}`} aria-label={t('app:search.open')} className="ml-auto grid size-8 place-items-center rounded-full bg-slate-50 text-muted transition group-hover:bg-brand group-hover:text-white"><ArrowUpRight size={15} /></Link>}
      </div>

      {!compact && <div className="mt-3"><SkillChips matched={m?.matchedSkills} missing={m?.missingSkills} neutral={m ? [] : v.requiredSkills} neutralTone="muted" compact /></div>}
    </li>
  );
}
