import { Bell, ChevronDown, LogOut, UserRound } from 'lucide-react';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '@sdu/shared';
import { Logo } from '../components/Brand';
import { LangSwitcher } from '../components/LangSwitcher';
import { MyAvatar } from '../components/Avatar';
import { ScrollProgress } from '../components/aceternity';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../components/ui/dropdown-menu';
import { api } from '../lib/api';
import { onReviewCounts, type ReviewCounts } from '../lib/adminCounts';
import { clearAvatarState, loadAvatar } from '../lib/avatar';
import { useAuth } from '../lib/auth';
import { useRealtime } from '../lib/realtime';

interface Item { key: string; to: string; matches: string[] }
/** Short main navigation: related pages are grouped behind section tabs (SubTabs). Profile lives in the account menu. */
const NAV: Record<Role, Item[]> = {
  student: [
    { key: 'dashboard', to: '/dashboard', matches: ['/dashboard'] },
    { key: 'vacancies', to: '/vacancies', matches: ['/vacancies', '/recommendations', '/favorites'] },
    { key: 'applications', to: '/applications', matches: ['/applications'] },
    { key: 'resume', to: '/resume/builder', matches: ['/resume', '/cv'] },
    { key: 'messages', to: '/messages', matches: ['/messages'] },
    { key: 'ai', to: '/ai', matches: ['/ai'] },
  ],
  employer: [
    { key: 'dashboard', to: '/dashboard', matches: ['/dashboard'] },
    { key: 'myVacancies', to: '/vacancies/mine', matches: ['/vacancies'] },
    { key: 'candidates', to: '/candidates', matches: ['/candidates'] },
    { key: 'messages', to: '/messages', matches: ['/messages'] },
  ],
  admin: [
    { key: 'dashboard', to: '/dashboard', matches: ['/dashboard'] },
    { key: 'companies', to: '/admin/companies', matches: ['/admin/companies'] },
    { key: 'vacancies', to: '/admin/vacancies', matches: ['/admin/vacancies'] },
    { key: 'analytics', to: '/analytics', matches: ['/analytics'] },
  ],
};

function AccountMenu({ userId, initial, email, onLogout }: { userId: string; initial: string; email: string; onLogout: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={t('app:menu.account')} className="btn-press group flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white pl-1 pr-2 transition hover:bg-brand-50 data-[state=open]:border-brand/25 data-[state=open]:bg-brand-50">
          <MyAvatar userId={userId} initial={initial} />
          <ChevronDown size={14} aria-hidden className="text-muted transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <p className="truncate px-3 py-2 text-[12px] font-medium text-muted">{email}</p>
        <DropdownMenuSeparator />
        {user?.role !== 'admin' && <DropdownMenuItem asChild><Link role="menuitem" to="/profile"><UserRound aria-hidden />{t('nav.profile')}</Link></DropdownMenuItem>}
        <DropdownMenuItem onSelect={onLogout} className="text-danger-text focus:bg-danger/5 focus:text-danger-text"><LogOut aria-hidden />{t('logout')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** App shell (hh-style): white header, 3–4 main sections with an orange active marker, bell, language, account menu. */
export function AppLayout() {
  const { t } = useTranslation();
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);
  const [initial, setInitial] = useState('');
  const refreshUnread = useCallback(() => {
    api<{ unread: number }>('GET', '/api/notifications/count').then((r) => setUnread(r.unread)).catch(() => undefined);
  }, []);
  useRealtime(refreshUnread, 25_000);
  useEffect(() => { if (user) refreshUnread(); }, [user, refreshUnread, loc.pathname]);
  // admin only: pending companies badge on "Companies" (the Home widget for pending approvals was removed)
  const [pendingCompanies, setPendingCompanies] = useState(0);
  const isAdmin = user?.role === 'admin';
  const loadPending = useCallback(() => {
    if (!isAdmin) return;
    api<{ counts: ReviewCounts }>('GET', '/api/admin/employers/counts').then((r) => setPendingCompanies(r.counts.pending)).catch(() => undefined);
  }, [isAdmin]);
  useRealtime(loadPending, 30_000);
  useEffect(() => {
    if (!isAdmin) return;
    loadPending();
    return onReviewCounts((c) => setPendingCompanies(c.pending));
  }, [isAdmin, loadPending, loc.pathname]);
  useEffect(() => { if (user) void loadAvatar(); else clearAvatarState(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!user) return;
    api<{ profile: { name?: string; contactName?: string } | null }>('GET', '/api/profile').then((r) => setInitial((r.profile?.name ?? r.profile?.contactName ?? user.email).charAt(0).toUpperCase())).catch(() => setInitial(user.email.charAt(0).toUpperCase()));
  }, [user]);

  if (loading) return <div className="grid min-h-dvh place-items-center bg-page"><div className="skeleton h-10 w-48" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  const active = (i: Item) => i.matches.some((m) => loc.pathname === m || loc.pathname.startsWith(`${m}/`));
  // same look as the count on the "Pending" tab of the Companies page
  const badge = (i: Item) => i.key === 'companies' && isAdmin && pendingCompanies > 0
    ? <span aria-hidden className="pop-in ml-1.5 rounded-full bg-orange-dark px-1.5 text-[11px] font-extrabold text-white">{pendingCompanies > 99 ? '99+' : pendingCompanies}</span>
    : null;
  return (
    <div className="min-h-dvh bg-page">
      <ScrollProgress />
      <a href="#main" className="fixed left-3 top-3 z-[110] -translate-y-20 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white focus:translate-y-0">{t('skip')}</a>
      <header className="sticky top-0 z-30 border-b border-ink/[0.07] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <NavLink to="/dashboard" aria-label={t('appName')} className="py-2"><Logo /></NavLink>
          <nav aria-label={t('nav.menu')} className="ml-3 hidden flex-1 gap-1 md:flex">
            {NAV[user.role].map((i) => (
              <NavLink key={i.key} to={i.to} aria-current={active(i) ? 'page' : undefined}
                className={`relative rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition-all ${active(i) ? 'bg-brand-50 text-brand-dark' : 'text-muted hover:bg-slate-50 hover:text-navy'}`}>{t(`nav.${i.key}`)}{badge(i)}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitcher dark={false} />
            <NavLink to="/notifications" aria-label={t('app:notif.bell', { n: unread })} className="relative grid size-11 place-items-center rounded-xl border border-line bg-white text-navy transition hover:border-brand/20 hover:bg-brand-50 hover:text-brand">
              <Bell size={17} aria-hidden />
              {unread > 0 && <span className="pop-in absolute -right-1.5 -top-1.5 grid min-w-[1.15rem] place-items-center rounded-full bg-orange-dark px-1 text-[11px] font-extrabold leading-[1.15rem] text-white">{unread > 99 ? '99+' : unread}</span>}
            </NavLink>
            <AccountMenu userId={user.id} initial={initial || '·'} email={user.email} onLogout={async () => { await logout(); navigate('/'); }} />
          </div>
        </div>
        <nav aria-label={`${t('nav.menu')} (mobile)`} className="flex gap-1 overflow-x-auto border-t border-line px-3 md:hidden">
          {NAV[user.role].map((i) => (
            <NavLink key={i.key} to={i.to} className={`whitespace-nowrap border-b-[3px] px-3 py-2.5 text-[14px] font-semibold ${active(i) ? 'border-orange text-navy' : 'border-transparent text-muted'}`}>{t(`nav.${i.key}`)}{badge(i)}</NavLink>
          ))}
        </nav>
      </header>
      <main id="main" key={loc.pathname} className="page-enter mx-auto max-w-[1240px] px-4 py-7 sm:px-6 sm:py-9 lg:px-8"><Suspense fallback={<div role="status" aria-busy="true" className="flex min-h-[40vh] items-center justify-center"><span className="h-8 w-8 animate-spin rounded-full border-4 border-navy/20 border-t-navy" /></div>}><Outlet context={{ refreshUnread }} /></Suspense></main>
    </div>
  );
}
