import { ArrowLeft, ArrowRight, BadgeCheck, Building2, CalendarClock, Check, Copy, Globe, MapPin, ShieldCheck, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { MatchResult } from '@sdu/shared';
import { PublicShell } from '../components/PublicShell';
import { CompanyLogo } from '../components/CompanyLogo';
import { Card, LoadState, SkillChips, btnPrimary } from '../components/ui';
import { Badge } from '../components/ui/badge';
import { buttonVariants } from '../components/ui/button';
import { useAuth } from '../lib/auth';
import { cityLabel, fmtDate, optionLabel } from '../lib/format';
import { useDocumentMeta } from '../lib/useMeta';
import { useApi } from '../lib/useApi';
import { useSalary } from '../lib/useSalary';
import type { VacancyDto } from './app/VacancyCard';

interface Detail { vacancy: VacancyDto; similar: (VacancyDto & { match?: MatchResult | null })[] }

export function PublicVacancy() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const salaryOf = useSalary();
  const [copied, setCopied] = useState(false);
  const { data, error, loading } = useApi<Detail>(`/api/public/vacancies/${id}`);
  const v = data?.vacancy;
  useDocumentMeta(v ? `${v.title} — ${v.company.name} · ${t('appName')}` : t('nav.vacancies'), v ? v.description.slice(0, 180) : t('app:search.publicLead'));
  const salary = v ? salaryOf(v.salaryMin, v.salaryMax) : null;
  const isStudent = user?.role === 'student';
  const applyTo = isStudent ? `/vacancies/${v?.id}` : '/register?role=student';
  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-3"><Link to="/jobs" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted transition hover:text-brand"><ArrowLeft size={15} aria-hidden />{t('app:public.back')}</Link>{v && <button type="button" onClick={() => void copyLink()} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>{copied ? <Check className="text-ok" /> : <Copy />}<span className="hidden xs:inline">{t(copied ? 'app:detail.shareCopied' : 'app:detail.share')}</span></button>}</div>
        <LoadState loading={loading && !data} error={error} />
        {v && <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-5">
            <Card className="overflow-hidden p-0">
              <div className="relative overflow-hidden border-b border-line bg-gradient-to-br from-brand-50/80 via-white to-orange-50/50 p-5 sm:p-7">
                <div className="dotgrid pointer-events-none absolute inset-0 opacity-25" aria-hidden />
                <div className="relative flex items-start gap-4"><CompanyLogo name={v.company.name} size="lg" companyId={v.company.id} logoUpdatedAt={v.company.logoUpdatedAt} className="size-16 rounded-2xl bg-white shadow-soft sm:size-[72px]" /><div className="min-w-0 flex-1"><Badge tone="brand" className="mb-3"><BadgeCheck size={12} />{t('app:home.verified')}</Badge><h1 className="text-balance text-[28px] font-extrabold leading-[1.13] tracking-[-0.035em] text-navy sm:text-[36px]">{v.title}</h1><Link to={`/companies/${v.company.id}`} className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-bold text-navy transition hover:text-brand"><Building2 size={16} aria-hidden />{v.company.name}</Link></div></div>
                {salary && <p className={`relative mt-6 ${salary.has ? 'text-[23px] font-extrabold tracking-[-0.025em] text-navy' : 'text-[14px] text-muted'}`}>{salary.text}{salary.has && <span className="ml-2 text-[12px] font-medium text-muted">{t('app:salary.perMonth')}</span>}</p>}
                <ul className="relative mt-4 flex flex-wrap gap-2 text-[12px] font-semibold"><li><Badge tone="accent">{t(`options:kinds.${v.kind}`)}</Badge></li><li><Badge>{t(`options:formats.${v.workFormat}`)}</Badge></li><li><Badge><MapPin size={12} aria-hidden />{v.workFormat === 'remote' ? t('app:remoteOnly') : cityLabel(t, v.city, v.cityOther)}</Badge></li><li><Badge>{optionLabel(t, 'industries', v.industry, v.industryOther)}</Badge></li>{v.minGpa && <li><Badge>{t('app:minGpa', { gpa: v.minGpa })}</Badge></li>}{v.deadline && <li><Badge><CalendarClock size={12} aria-hidden />{t('app:deadline', { date: fmtDate(v.deadline) })}</Badge></li>}</ul>
              </div>
              <div className="p-5 sm:p-7"><h2 className="text-xl font-extrabold tracking-[-0.025em] text-navy">{t('app:detail.description')}</h2><p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-8 text-ink/85">{v.description}</p><div className="my-7 h-px bg-line"/><h2 className="text-xl font-extrabold tracking-[-0.025em] text-navy">{t('app:detail.required')}</h2><div className="mt-4"><SkillChips neutral={v.requiredSkills} neutralTone="muted" /></div></div>
            </Card>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <Card className="relative overflow-hidden border-brand/15">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand to-orange" aria-hidden />
              {isStudent ? <><p className="text-[14px] leading-6 text-muted">{t('app:public.studentHint')}</p><Link to={applyTo} className={`${btnPrimary} mt-4 w-full`}>{t('app:public.apply')}<ArrowRight size={15} aria-hidden /></Link></>
                : user ? <p className="text-[14px] font-semibold leading-6 text-navy">{t('app:detail.employerView')}</p>
                : <><span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand"><ShieldCheck size={21} /></span><h2 className="mt-4 text-xl font-extrabold tracking-[-0.025em] text-navy">{t('app:public.applyTitle')}</h2><p className="mt-2 text-[13.5px] leading-6 text-muted">{t('app:public.applyText')}</p><Link to={applyTo} className={`${btnPrimary} mt-4 w-full`}>{t('app:public.register')}<ArrowRight size={15} aria-hidden /></Link><Link to="/login" className={`${buttonVariants({ variant: 'outline' })} mt-2 w-full`}>{t('app:home.signin')}</Link></>}
              <p className="mt-4 flex items-start gap-1.5 border-t border-line pt-4 text-[12px] leading-5 text-muted"><Timer size={14} className="mt-0.5 shrink-0" aria-hidden />{t('app:public.freeText')}</p>
            </Card>
            <Card><h2 className="mb-4 text-[15px] font-extrabold text-navy">{t('app:public.company')}</h2><div className="flex items-center gap-3"><CompanyLogo name={v.company.name} companyId={v.company.id} logoUpdatedAt={v.company.logoUpdatedAt} /><div className="min-w-0"><Link to={`/companies/${v.company.id}`} className="block truncate text-[15px] font-bold text-navy transition hover:text-brand">{v.company.name}</Link><p className="text-[12.5px] text-muted">{optionLabel(t, 'industries', v.industry, v.industryOther)}</p></div></div>{v.company.website && <a href={v.company.website} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"><Globe size={14} aria-hidden />{v.company.website.replace(/^https?:\/\//, '')}</a>}<Link to={`/companies/${v.company.id}`} className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[12px] font-bold text-navy transition hover:bg-brand-50 hover:text-brand">{t('app:public.allVacancies')}<ArrowRight size={14} /></Link></Card>
            {data.similar.length > 0 && <Card><h2 className="mb-2 text-[15px] font-extrabold text-navy">{t('app:public.similar')}</h2><ul className="divide-y divide-line">{data.similar.map((s) => <li key={s.id} className="group py-3 first:pt-1 last:pb-0"><Link to={`/jobs/${s.id}`} className="flex items-start justify-between gap-3 text-[14px] font-bold leading-5 text-navy transition group-hover:text-brand">{s.title}<ArrowRight size={14} className="mt-1 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-brand" /></Link><p className="mt-1 text-[12.5px] text-muted">{s.company.name}</p></li>)}</ul></Card>}
          </aside>
        </div>}
      </div>
      {v && (!user || isStudent) && <div className="fixed inset-x-3 bottom-3 z-30 flex items-center gap-3 rounded-2xl border border-line bg-white/95 p-2.5 pl-4 shadow-[0_20px_60px_-18px_rgba(12,18,36,.45)] backdrop-blur-xl lg:hidden"><p className="min-w-0 flex-1 truncate text-[13px] font-bold text-navy">{salary?.text}</p><Link to={applyTo} className={buttonVariants({ variant: 'accent', size: 'sm', className: 'rounded-xl' })}>{t(isStudent ? 'app:public.apply' : 'app:public.register')}<ArrowRight /></Link></div>}
      {v && (!user || isStudent) && <div className="h-20 lg:hidden" aria-hidden />}
    </PublicShell>
  );
}
