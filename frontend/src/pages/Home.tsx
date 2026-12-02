import { ArrowRight, ArrowUpRight, BadgeCheck, BellRing, Check, ChevronRight, FileText, MapPin, Search, ShieldCheck, Sparkles, Target, Users, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BorderBeam, FloatingCard, Reveal, Spotlight } from '../components/aceternity';
import { CompanyLogo } from '../components/CompanyLogo';
import { PublicShell } from '../components/PublicShell';
import { Badge } from '../components/ui/badge';
import { buttonVariants } from '../components/ui/button';
import { MatchBadge } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/useMeta';
import { useApi } from '../lib/useApi';
import { VacancyCard, type VacancyDto } from './app/VacancyCard';

interface HomeData { vacancies: VacancyDto[]; stats: { vacancies: number; employers: number; students: number } }

const popular = ['Frontend', 'Data Analyst', 'UI/UX Design', 'Marketing'];

export function Home() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  useDocumentMeta(`${t('appName')} · SDU University`, t('app:home.sub'));
  const { data } = useApi<HomeData>(user ? null : '/api/public/home');
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/jobs?q=${encodeURIComponent(q.trim())}` : '/jobs');
  };
  const stats = data?.stats;
  const companies = [...new Map((data?.vacancies ?? []).map((v) => [v.company.id, v.company])).values()].slice(0, 5);
  const steps = [['s1t', 's1'], ['s2t', 's2'], ['s3t', 's3']];
  const feats: { key: string; icon: typeof Target }[] = [
    { key: 'f1', icon: Target }, { key: 'f2', icon: FileText }, { key: 'f3', icon: ShieldCheck }, { key: 'f4', icon: Users },
  ];
  const featured = data?.vacancies[0];

  return (
    <PublicShell>
      <section className="on-dark relative isolate overflow-hidden bg-navy-deep text-white">
        <div className="hero-grid absolute inset-0" aria-hidden />
        <Spotlight className="-left-40 -top-48 size-[550px] bg-brand/40" />
        <Spotlight className="-right-16 bottom-0 size-[420px] bg-orange/15 [animation-delay:-5s]" />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-4 pb-14 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:grid-cols-[1.12fr_.88fr] lg:px-8 lg:pb-24 lg:pt-24">
          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] py-1.5 pl-1.5 pr-3.5 text-[11px] font-bold tracking-[0.04em] text-white/85 backdrop-blur sm:text-xs">
              <span className="rounded-full bg-orange px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-navy-deep">SDU</span>{t('app:home.badge')}<Sparkles size={14} className="text-orange" />
            </div>
            <h1 className="font-display text-balance max-w-[640px] text-[48px] font-medium leading-[0.98] tracking-[-0.045em] sm:text-[68px] lg:text-[76px]">
              {t('app:home.h1a')}<br /><span className="relative text-[#ffab85]">{t('app:home.h1b')}<svg aria-hidden className="absolute -bottom-2 left-0 h-3 w-full text-orange/70" viewBox="0 0 400 12" preserveAspectRatio="none"><path d="M2 9C100 2 285 2 398 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></span>
            </h1>
            <p className="mt-7 max-w-[570px] text-[16px] leading-7 text-white/65 sm:text-[17px]">{t('app:home.sub')}</p>

            <form onSubmit={search} role="search" className="relative mt-8 flex max-w-[650px] items-center gap-2 rounded-[20px] bg-white p-2 shadow-[0_28px_70px_-24px_rgba(0,0,0,.65)]">
              <BorderBeam className="rounded-[20px] opacity-60" />
              <label className="sr-only" htmlFor="home-q">{t('app:home.search')}</label>
              <span className="grid w-10 shrink-0 place-items-center text-slate-400" aria-hidden><Search size={20} /></span>
              <input id="home-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder={t('app:home.search')}
                className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-slate-500" />
              <button type="submit" className={buttonVariants({ variant: 'accent', className: 'h-11 rounded-[14px] px-4 sm:px-6' })}><span className="hidden xs:inline">{t('app:home.find')}</span><ArrowRight className="xs:hidden" /></button>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/50"><span className="mr-1">{t('app:home.popular')}</span>{popular.map((p) => <Link key={p} to={`/jobs?q=${encodeURIComponent(p)}`} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-white/70 transition hover:border-white/25 hover:bg-white/10 hover:text-white">{p}</Link>)}</div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] font-semibold text-white/65">
              <Link to="/register?role=student" className="group inline-flex items-center gap-2 text-white transition hover:text-[#ffab85]">{t('app:home.ctaS')}<ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link>
              <Link to="/register?role=employer" className="inline-flex items-center gap-2 transition hover:text-white">{t('app:home.ctaE')}<ArrowUpRight size={15} /></Link>
              <span className="inline-flex items-center gap-1.5"><BadgeCheck size={16} className="text-emerald-400" />{t('app:home.verified')}</span>
            </div>
          </div>

          <div className="relative mx-auto hidden h-[540px] w-full max-w-[460px] sm:block lg:h-[570px]">
            <div className="absolute inset-x-6 bottom-0 top-4 rotate-3 rounded-[40px] border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02]" />
            <div className="absolute inset-x-0 bottom-5 top-0 overflow-hidden rounded-[36px] border border-white/15 bg-white/10 shadow-2xl">
              <img src="/images/mentor.jpg" alt="" className="h-full w-full object-cover object-center" fetchPriority="high" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/75 via-transparent to-transparent" />
              <div className="absolute inset-x-6 bottom-6 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-white/65">SDU Career</p><p className="mt-1 font-display text-2xl">{t('app:home.photoCaption')}</p></div><span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-navy"><ArrowUpRight size={20} /></span></div>
            </div>
            <FloatingCard delay={0.35} className="absolute -left-10 top-24 z-10 hidden xl:block">
              <div className="w-[220px] rounded-3xl border border-white/50 bg-white/95 p-4 text-ink shadow-[0_24px_60px_-18px_rgba(0,0,0,.45)] backdrop-blur">
                <div className="flex items-center gap-3"><MatchBadge percent={94} size={54} /><div><p className="text-sm font-extrabold text-navy">{t('app:home.matchPreview')}</p><p className="mt-0.5 text-[11px] text-muted">{featured?.company.name ?? 'EPAM'}</p></div></div>
                <div className="mt-3 flex gap-1.5"><Badge tone="success"><Check size={10} />React</Badge><Badge tone="success"><Check size={10} />SQL</Badge><Badge>+3</Badge></div>
              </div>
            </FloatingCard>
            <FloatingCard delay={0.55} className="absolute -right-7 bottom-24 z-10 xl:-right-14">
              <div className="flex w-[235px] items-center gap-3 rounded-2xl border border-white/50 bg-white/95 p-3.5 text-ink shadow-[0_24px_60px_-18px_rgba(0,0,0,.45)] backdrop-blur">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange"><BellRing size={19} /></span><div><p className="text-[13px] font-extrabold text-navy">{t('app:home.alertPreview')}</p><p className="mt-0.5 line-clamp-1 text-[11px] text-muted">{featured?.title ?? 'Frontend Engineer Intern'}</p></div>
              </div>
            </FloatingCard>
          </div>
        </div>
        {stats && stats.vacancies + stats.employers > 0 && <div className="relative border-t border-white/10 bg-white/[0.035]"><dl className="mx-auto grid max-w-[1240px] grid-cols-3 divide-x divide-white/10 px-4 sm:px-6 lg:px-8">{[['statV', stats.vacancies], ['statE', stats.employers], ['statS', stats.students]].map(([k, n]) => <div key={k as string} className="px-3 py-5 first:pl-0 sm:py-6"><dd className="text-2xl font-semibold tabular-nums sm:text-3xl">{n}<span className="ml-1 text-orange">+</span></dd><dt className="mt-1 text-[10px] font-semibold uppercase tracking-[.13em] text-white/45 sm:text-xs">{t(`app:home.${k}`)}</dt></div>)}</dl></div>}
      </section>

      {companies.length > 0 && <section className="border-b border-line bg-white"><div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-10 gap-y-5 px-4 py-7 sm:px-6 lg:justify-between lg:px-8"><span className="text-[11px] font-bold uppercase tracking-[.14em] text-muted">{t('app:home.trusted')}</span>{companies.map((c) => <Link key={c.id} to={`/companies/${c.id}`} className="group flex items-center gap-2.5 text-sm font-bold text-navy grayscale transition duration-300 hover:grayscale-0"><CompanyLogo name={c.name} size="sm" companyId={c.id} logoUpdatedAt={c.logoUpdatedAt} className="rounded-lg opacity-75 transition group-hover:opacity-100" />{c.name}<BadgeCheck size={14} className="text-brand opacity-0 transition group-hover:opacity-100" /></Link>)}</div></section>}

      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <Reveal><div className="mb-8 flex items-end justify-between gap-4"><div><p className="kicker mb-2 text-brand">{t('app:home.opportunities')}</p><h2 className="font-display text-[36px] font-semibold leading-tight tracking-[-0.035em] text-navy sm:text-[46px]">{t('app:home.latest')}</h2></div><Link to="/jobs" className="group mb-1 hidden items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-navy shadow-sm transition hover:border-brand/30 hover:text-brand sm:flex">{t('app:home.all')}<ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link></div></Reveal>
        {!data ? <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-56" />)}</div>
          : data.vacancies.length === 0 ? <p className="rounded-3xl border border-line bg-white p-8 text-center text-muted">{t('app:home.empty')}</p>
          : <ul className="grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">{data.vacancies.slice(0, 6).map((v, i) => <VacancyCard key={v.id} v={v} index={i} base="/jobs" companyBase="/companies" compact />)}</ul>}
        <Link to="/jobs" className={`${buttonVariants({ variant: 'outline' })} mt-6 w-full sm:hidden`}>{t('app:home.all')}<ArrowRight /></Link>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <Reveal><div className="mx-auto mb-12 max-w-2xl text-center"><p className="kicker mb-3 text-orange-dark">{t('app:home.kicker')}</p><h2 className="font-display text-[36px] font-semibold tracking-[-0.035em] text-navy sm:text-[46px]">{t('app:home.how')}</h2></div></Reveal>
          <ol className="relative grid gap-5 md:grid-cols-3">{steps.map(([a, b], i) => <li key={a} className="group relative h-full overflow-hidden rounded-[28px] border border-line bg-page transition duration-300 hover:-translate-y-1 hover:border-brand/20 hover:shadow-soft"><Reveal delay={i * 0.1} className="h-full p-6 sm:p-7"><span className="absolute right-5 top-1 font-display text-[76px] font-semibold leading-none text-navy/[0.055]">0{i + 1}</span><span className={`grid size-12 place-items-center rounded-2xl ${i === 0 ? 'bg-brand text-white' : i === 1 ? 'bg-orange text-white' : 'bg-navy text-white'} shadow-lg`}>{i === 0 ? <WandSparkles size={21} /> : i === 1 ? <Target size={21} /> : <BellRing size={21} />}</span><h3 className="mt-6 text-xl font-extrabold tracking-[-0.025em] text-navy">{t(`app:home.${a}`)}</h3><p className="mt-2 text-sm leading-6 text-muted">{t(`app:home.${b}`)}</p></Reveal></li>)}</ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <Reveal><div className="mb-10 max-w-2xl"><p className="kicker mb-3 text-brand">{t('app:home.smartChoice')}</p><h2 className="font-display text-[36px] font-semibold tracking-[-0.035em] text-navy sm:text-[46px]">{t('app:home.why')}</h2></div></Reveal>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
          {feats.map(({ key, icon: FeatureIcon }, i) => <Reveal key={key} delay={i * 0.06} className={i < 2 ? 'lg:col-span-6' : 'lg:col-span-6'}><article className="group relative h-full overflow-hidden rounded-[30px] border border-line bg-white p-6 shadow-soft sm:p-8"><div className="relative z-10 max-w-md"><span className={`grid size-11 place-items-center rounded-2xl ${i % 2 ? 'bg-orange-50 text-orange-dark' : 'bg-brand-50 text-brand'}`}><FeatureIcon size={20} /></span><h3 className="mt-5 text-xl font-extrabold tracking-[-0.025em] text-navy">{t(`app:home.${key}t`)}</h3><p className="mt-2 text-sm leading-7 text-muted">{t(`app:home.${key}`)}</p></div>{i === 0 && <div className="mt-7 flex items-center gap-4 rounded-2xl bg-page p-4"><div className="grid size-16 shrink-0 place-items-center rounded-full bg-[conic-gradient(#4f46e5_0_87%,#e7e9f2_87%)]"><span className="grid size-12 place-items-center rounded-full bg-white text-sm font-extrabold text-brand">87%</span></div><div className="min-w-0 flex-1"><div className="h-2 w-4/5 rounded-full bg-navy/10"/><div className="mt-2 h-2 w-3/5 rounded-full bg-navy/10"/><div className="mt-3 flex gap-1.5"><Badge tone="success">React</Badge><Badge tone="success">Figma</Badge></div></div></div>}{i === 1 && <div className="mt-7 flex gap-3 rounded-2xl bg-page p-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-orange shadow-sm"><FileText size={20} /></span><div className="flex-1 space-y-2 py-1"><div className="h-2.5 w-2/3 rounded-full bg-navy/15"/><div className="h-2 w-full rounded-full bg-navy/10"/><div className="h-2 w-5/6 rounded-full bg-navy/10"/></div><Badge tone="success" className="h-fit"><Check size={11} />PDF</Badge></div>}{i >= 2 && <div className="pointer-events-none absolute -bottom-16 -right-16 size-48 rounded-full bg-brand-50 transition duration-500 group-hover:scale-125"/>}</article></Reveal>)}
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <Reveal><div className="on-dark relative isolate overflow-hidden rounded-[34px] bg-navy-deep px-6 py-12 text-white sm:px-10 lg:px-16 lg:py-16"><div className="absolute inset-y-0 right-0 w-1/2 bg-[url('/images/career-team.jpg')] bg-cover bg-center opacity-25 [mask-image:linear-gradient(90deg,transparent,#000)]"/><Spotlight className="-left-24 -top-32 size-[400px] bg-brand/50"/><div className="relative z-10 max-w-2xl"><p className="kicker mb-4 text-[#ffab85]">{t('app:home.kicker')}</p><h2 className="font-display text-balance text-[38px] font-medium leading-[1.05] sm:text-[52px]">{t('app:home.ctaTitle')}</h2><p className="mt-4 text-base leading-7 text-white/65">{t('app:home.ctaText')}</p><div className="mt-8 flex flex-wrap gap-3"><Link to="/register?role=student" className={buttonVariants({ variant: 'accent', size: 'lg' })}>{t('app:home.ctaS')}<ArrowRight /></Link><Link to="/register?role=employer" className={buttonVariants({ variant: 'dark', size: 'lg' })}>{t('app:home.ctaE')}<ArrowUpRight /></Link></div></div><MapPin className="absolute bottom-8 right-8 hidden text-white/30 lg:block" size={22}/><ChevronRight className="absolute right-16 top-10 hidden text-white/10 lg:block" size={100}/></div></Reveal>
      </section>
    </PublicShell>
  );
}
