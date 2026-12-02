import { ArrowLeft, ArrowUpRight, BadgeCheck, BriefcaseBusiness, Globe, MapPin, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { PublicShell } from '../components/PublicShell';
import { CompanyLogo } from '../components/CompanyLogo';
import { LoadState } from '../components/ui';
import { Badge } from '../components/ui/badge';
import { cityLabel, optionLabel } from '../lib/format';
import { useDocumentMeta } from '../lib/useMeta';
import { useApi } from '../lib/useApi';
import { VacancyCard, type VacancyDto } from './app/VacancyCard';

interface CompanyDto { id: string; name: string; website: string | null; industry: string; industryOther: string | null; size: string; city: string; cityOther: string | null; logoUpdatedAt?: string | null }

export function PublicCompany() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { data, error, loading } = useApi<{ company: CompanyDto; vacancies: VacancyDto[] }>(`/api/public/companies/${id}`);
  const c = data?.company;
  useDocumentMeta(c ? `${c.name} · ${t('appName')}` : t('app:public.company'), c ? t('app:public.companyMeta', { name: c.name }) : undefined);
  return (
    <PublicShell>
      <div className="mx-auto max-w-[1080px] px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        <Link to="/jobs" className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-muted transition hover:text-brand"><ArrowLeft size={15} aria-hidden />{t('app:public.back')}</Link>
        <LoadState loading={loading && !data} error={error} />
        {c && <>
          <section className="relative mb-8 overflow-hidden rounded-[30px] border border-line bg-white shadow-soft">
            <div className="h-28 bg-navy-deep sm:h-36"><div className="hero-grid size-full opacity-70"/><div className="absolute -right-16 -top-20 size-64 rounded-full bg-brand/40 blur-3xl"/></div>
            <div className="relative px-5 pb-6 sm:px-8 sm:pb-8"><div className="-mt-12 flex flex-wrap items-end gap-4 sm:-mt-10"><CompanyLogo name={c.name} size="lg" companyId={c.id} logoUpdatedAt={c.logoUpdatedAt} className="size-24 rounded-[24px] border-4 border-white bg-white shadow-float sm:size-28" /><div className="min-w-0 flex-1 pb-1 pt-16 sm:pt-0"><Badge tone="success" className="mb-2"><BadgeCheck size={12} />{t('app:home.verified')}</Badge><h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.035em] text-navy sm:text-[44px]">{c.name}</h1></div>{c.website && <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="mb-1 inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-[13px] font-bold text-navy shadow-sm transition hover:border-brand/30 hover:text-brand"><Globe size={15} aria-hidden /><span className="hidden xs:inline">{c.website.replace(/^https?:\/\//, '')}</span><ArrowUpRight size={14} /></a>}</div>
              <ul className="mt-5 flex flex-wrap gap-2 text-[13px] text-muted"><li><Badge>{optionLabel(t, 'industries', c.industry, c.industryOther)}</Badge></li><li><Badge><Users size={13} aria-hidden />{t(`options:sizes.${c.size}`)}</Badge></li><li><Badge><MapPin size={13} aria-hidden />{cityLabel(t, c.city, c.cityOther)}</Badge></li></ul>
            </div>
          </section>
          <div className="mb-5 flex items-end justify-between gap-4"><div><p className="kicker mb-2 text-brand">{c.name}</p><h2 className="font-display text-[32px] font-semibold tracking-[-0.03em] text-navy">{t('app:company.vacancies')}</h2></div><span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-dark"><BriefcaseBusiness size={14} />{data.vacancies.length}</span></div>
          {data.vacancies.length === 0 ? <p className="rounded-[24px] border border-dashed border-line bg-white px-6 py-12 text-center text-[14px] text-muted">{t('app:company.noVacancies')}</p> : <ul className="space-y-4">{data.vacancies.map((v, i) => <VacancyCard key={v.id} v={v} index={i} base="/jobs" />)}</ul>}
        </>}
      </div>
    </PublicShell>
  );
}
