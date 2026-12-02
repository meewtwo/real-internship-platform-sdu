import { ArrowUpRight, BriefcaseBusiness, Menu, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './Brand';
import { LangSwitcher } from './LangSwitcher';
import { ScrollProgress } from './aceternity';
import { Button, buttonVariants } from './ui/button';
import { Sheet } from './ui/sheet';
import { useAuth } from '../lib/auth';
import { cn } from '../lib/utils';

const navLink = ({ isActive }: { isActive: boolean }) => cn('rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition', isActive ? 'bg-brand-50 text-brand-dark' : 'text-muted hover:bg-slate-50 hover:text-ink');

/** Shared chrome for the public career experience. */
export function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);
  return (
    <div className="min-h-dvh bg-page">
      <ScrollProgress />
      <a href="#main" className="fixed left-3 top-3 z-[110] -translate-y-20 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white focus:translate-y-0">{t('skip')}</a>
      <header className="sticky top-0 z-40 border-b border-ink/[0.07] bg-white/85 backdrop-blur-xl supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label={t('appName')} className="shrink-0 rounded-xl">
            <span className="xs:hidden"><Logo compact /></span><span className="hidden xs:inline-flex"><Logo /></span>
          </Link>
          <nav aria-label={t('nav.menu')} className="ml-6 hidden items-center gap-1 md:flex">
            <NavLink to="/jobs" className={navLink}>{t('nav.vacancies')}</NavLink>
            <Link to="/register?role=employer" className="rounded-xl px-3.5 py-2.5 text-[14px] font-semibold text-muted transition hover:bg-slate-50 hover:text-ink">{t('app:home.ctaE')}</Link>
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            <div className="hidden sm:block"><LangSwitcher dark={false} /></div>
            {user ? (
              <Link to="/dashboard" className={buttonVariants({ size: 'sm', className: 'rounded-xl' })}>{t('nav.dashboard')}<ArrowUpRight /></Link>
            ) : (
              <>
                <Link to="/login" className="hidden h-10 items-center rounded-xl px-4 text-sm font-bold text-navy transition hover:bg-slate-100 sm:inline-flex">{t('app:home.signin')}</Link>
                <Link to="/register?role=student" className={buttonVariants({ variant: 'accent', size: 'sm', className: 'hidden rounded-xl sm:inline-flex' })}>{t('app:home.ctaS')}</Link>
              </>
            )}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen} title={t('nav.menu')} trigger={<Button variant="ghost" size="icon" aria-label={t('nav.menu')} className="md:hidden"><Menu size={21} /></Button>}>
              <nav aria-label={`${t('nav.menu')} (mobile)`} className="flex flex-col gap-2">
                <Link to="/jobs" onClick={close} className="flex items-center gap-3 rounded-2xl bg-brand-50 p-4 font-bold text-brand-dark"><Search size={19} />{t('nav.vacancies')}</Link>
                <Link to="/register?role=employer" onClick={close} className="flex items-center gap-3 rounded-2xl border border-line p-4 font-bold text-navy"><BriefcaseBusiness size={19} />{t('app:home.ctaE')}</Link>
              </nav>
              <div className="mt-6 border-t border-line pt-6"><LangSwitcher dark={false} /></div>
              {!user && <div className="mt-auto grid gap-2 pt-8"><Link onClick={close} to="/login" className={buttonVariants({ variant: 'outline' })}>{t('app:home.signin')}</Link><Link onClick={close} to="/register?role=student" className={buttonVariants({ variant: 'accent' })}>{t('app:home.ctaS')}</Link></div>}
            </Sheet>
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="border-t border-white/10 bg-navy-deep text-white">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr] lg:px-8 lg:py-16">
          <div><div className="inline-flex rounded-xl bg-white p-2.5"><Logo /></div><p className="mt-5 max-w-sm text-sm leading-7 text-white/60">{t('app:home.sub')}</p><p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-white/60">{t('app:home.anniv')}</p></div>
          <div><p className="mb-4 text-sm font-bold">{t('app:home.ctaS')}</p><div className="flex flex-col items-start gap-3 text-sm text-white/60"><Link to="/jobs" className="transition hover:text-white">{t('nav.vacancies')}</Link><Link to="/register?role=student" className="transition hover:text-white">{t('auth:tabs.signUp')}</Link><Link to="/login" className="transition hover:text-white">{t('app:home.signin')}</Link></div></div>
          <div><p className="mb-4 text-sm font-bold">{t('app:home.ctaE')}</p><div className="flex flex-col items-start gap-3 text-sm text-white/60"><Link to="/register?role=employer" className="transition hover:text-white">{t('auth:tabs.signUp')}</Link><a href="https://sdu.edu.kz" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 transition hover:text-white">SDU University<ArrowUpRight size={14} /></a></div></div>
        </div>
        <div className="border-t border-white/10"><div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-white/60 sm:px-6 lg:px-8"><span>© {new Date().getFullYear()} SDU Career</span><span>{t('app:home.footerTag')}</span></div></div>
      </footer>
    </div>
  );
}
