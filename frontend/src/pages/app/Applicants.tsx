import { Calendar, ChevronLeft, ChevronRight, Columns3, Download, GripVertical, List, Mail, MessageSquare, Phone, SearchX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ExplainPanel } from '../../components/ExplainPanel';
import { ListSearch, useListSearch } from '../../components/ListSearch';
import {
  ActionSelect, Card, EmptyState, LoadState, MatchBadge, PageHeader, SkillChips, StatusBadge,
  btnGhost, btnGhostSm, btnPrimarySm,
} from '../../components/ui';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { apiErrText } from '../../lib/errors';
import { cityLabel, fmtDate } from '../../lib/format';
import { usePageTitle } from '../../lib/usePageTitle';
import { useApi } from '../../lib/useApi';
import { EMPLOYER_SET_STATUSES } from '@sdu/shared';

export interface Applicant {
  id: string; vacancyId: string; vacancyTitle: string; status: string; matchPercent: number; coverNote: string | null; appliedAt: string;
  student: { name: string; surname: string; email: string; phone: string; major: string; year: string; gpa: string; city: string; cityOther: string | null; hasCv: boolean; experienceYears: number };
  matchedSkills: string[]; missingSkills: string[];
}

const COLUMNS = ['applied', ...EMPLOYER_SET_STATUSES] as const;

const STAGE_DOT: Record<string, string> = {
  applied: 'bg-brand',
  viewed: 'bg-slate-400',
  shortlisted: 'bg-orange',
  interview: 'bg-amber-500',
  accepted: 'bg-ok',
  rejected: 'bg-danger',
};

export function ApplicantList({ items, showVacancy, onStatusChange }: {
  items: Applicant[]; showVacancy?: boolean; onStatusChange: (id: string, status: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <ol className="space-y-3">
      {items.map((a, i) => (
        <li key={a.id}>
          <Card>
            <div className="flex flex-wrap items-start gap-4">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy text-[12px] font-extrabold text-white" aria-label={`#${i + 1}`}>{i + 1}</span>
              <MatchBadge percent={a.matchPercent} size={52} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16.5px] font-extrabold text-navy">{a.student.name} {a.student.surname}</h2>
                  <StatusBadge status={a.status} label={t(`options:appStatuses.${a.status}`)} />
                </div>
                <p className="mt-0.5 text-[13px] text-muted">
                  {t(`options:majors.${a.student.major}`)} · {t(`options:years.${a.student.year}`)} · {t('app:appl.gpa', { gpa: a.student.gpa })} · {cityLabel(t, a.student.city, a.student.cityOther)} · {t('app:appl.exp', { n: a.student.experienceYears })}
                </p>
                {showVacancy && (
                  <p className="mt-0.5 text-[13px] font-semibold text-navy">
                    <Link className="hover:text-brand hover:underline" to={`/vacancies/${a.vacancyId}/applicants`}>
                      {t('app:appl.forVacancy')}: {a.vacancyTitle}
                    </Link>
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                  <a className="inline-flex items-center gap-1 font-medium text-brand hover:underline" href={`mailto:${a.student.email}`}><Mail size={13} aria-hidden />{a.student.email}</a>
                  <a className="inline-flex items-center gap-1 font-medium text-brand hover:underline" href={`tel:${a.student.phone}`}><Phone size={13} aria-hidden />{a.student.phone}</a>
                  <span className="inline-flex items-center gap-1"><Calendar size={13} aria-hidden />{fmtDate(a.appliedAt)}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <ActionSelect
                  label={t('app:appl.setStatus')}
                  options={EMPLOYER_SET_STATUSES.filter((s) => s !== a.status).map((s) => ({ value: s, label: t(`options:appStatuses.${s}`) }))}
                  onSelect={(s) => onStatusChange(a.id, s)}
                />
                <Link className={btnGhostSm} to={`/messages/${a.id}`}>
                  <MessageSquare size={14} aria-hidden />{t('app:chat.open')}
                </Link>
                {a.student.hasCv ? (
                  <a className={btnGhostSm} href={`/api/applications/${a.id}/cv`} download>
                    <Download size={14} aria-hidden />{t('app:appl.cv')}
                  </a>
                ) : (
                  <span className="px-2 text-[12px] italic text-muted">{t('app:appl.noCv')}</span>
                )}
                <ExplainPanel url={`/api/ai/candidate-explain/${a.id}`} label={`${a.student.name} ${a.student.surname} · ${a.vacancyTitle}`} />
              </div>
            </div>

            <div className="mt-3.5 grid gap-3 border-t border-slate-100 pt-3.5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-ok-text">{t('app:appl.has')}</p>
                <SkillChips matched={a.matchedSkills} emptyText={t('app:appl.noMatchedSkills')} />
              </div>
              <div>
                <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-600">{t('app:appl.lacks')}</p>
                <SkillChips missing={a.missingSkills} emptyText={t('app:appl.noMissingSkills')} />
              </div>
            </div>

            {a.coverNote && (
              <blockquote className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13.5px] leading-6 text-ink">
                <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-muted">{t('app:appl.cover')} · {fmtDate(a.appliedAt)}</span>
                {a.coverNote}
              </blockquote>
            )}
          </Card>
        </li>
      ))}
    </ol>
  );
}

/** Structured table-style kanban board: equal-width columns, sticky headers, visible horizontal scroll controls, drag-and-drop + menu. */
function ApplicantBoard({ items, showVacancy, onStatusChange }: {
  items: Applicant[]; showVacancy?: boolean; onStatusChange: (id: string, status: string) => void;
}) {
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<string | null>(null);

  const syncScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    syncScroll();
    window.addEventListener('resize', syncScroll);
    return () => window.removeEventListener('resize', syncScroll);
  }, [syncScroll, items.length]);

  const scrollBy = (dx: number) => {
    scrollerRef.current?.scrollBy({ left: dx, behavior: 'smooth' });
  };

  const handleDrop = (col: string) => {
    const id = dragId;
    setDragId(null);
    setDropCol(null);
    if (!id) return;
    const item = items.find((x) => x.id === id);
    if (!item || item.status === col || col === 'applied') return;
    onStatusChange(id, col);
  };

  return (
    <div className="relative rounded-[20px] border border-line bg-white shadow-soft">
      {/* Horizontal scroll indicator bar when columns overflow */}
      {(canLeft || canRight) && (
        <div className="flex items-center justify-between gap-2 border-b border-line bg-slate-50/80 px-4 py-2 text-[12px] font-semibold text-muted">
          <span>{t('app:appl.boardScrollHint', { n: COLUMNS.length })}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canLeft}
              onClick={() => scrollBy(-300)}
              aria-label={t('app:appl.scrollLeft')}
              className="grid size-7 place-items-center rounded-lg border border-line bg-white text-navy transition hover:bg-brand-50 hover:text-brand disabled:opacity-35"
            >
              <ChevronLeft size={15} aria-hidden />
            </button>
            <button
              type="button"
              disabled={!canRight}
              onClick={() => scrollBy(300)}
              aria-label={t('app:appl.scrollRight')}
              className="grid size-7 place-items-center rounded-lg border border-line bg-white text-navy transition hover:bg-brand-50 hover:text-brand disabled:opacity-35"
            >
              <ChevronRight size={15} aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* Subtle edge scroll shadows */}
      {canLeft && <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 top-10 z-20 w-6 bg-gradient-to-r from-navy/10 to-transparent" />}
      {canRight && <div aria-hidden className="pointer-events-none absolute bottom-0 right-0 top-10 z-20 w-6 bg-gradient-to-l from-navy/10 to-transparent" />}

      <div
        ref={scrollerRef}
        onScroll={syncScroll}
        role="region"
        aria-label={t('app:appl.board')}
        className="overflow-x-auto"
      >
        <div className="grid min-w-[1440px] grid-cols-6 divide-x divide-line">
          {COLUMNS.map((col) => {
            const list = items.filter((a) => a.status === col);
            const canDropHere = col !== 'applied';
            const isOver = dropCol === col && canDropHere;

            return (
              <section
                key={col}
                onDragOver={(e) => {
                  if (!canDropHere) return;
                  e.preventDefault();
                  if (dropCol !== col) setDropCol(col);
                }}
                onDragLeave={() => { if (dropCol === col) setDropCol(null); }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(col);
                }}
                className={`flex min-w-[240px] flex-col transition-colors ${isOver ? 'bg-brand-50/60' : 'bg-white'}`}
              >
                <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-slate-50/95 px-3.5 py-2.5 backdrop-blur">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`size-2 shrink-0 rounded-full ${STAGE_DOT[col] ?? 'bg-slate-400'}`} aria-hidden />
                    <h3 className="truncate text-[13px] font-extrabold text-navy">{t(`options:appStatuses.${col}`)}</h3>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-navy ring-1 ring-line">
                    {list.length}
                  </span>
                </header>

                <ul className={`max-h-[calc(100vh-300px)] space-y-2.5 overflow-y-auto p-2.5 ${list.length === 0 ? 'py-4' : 'min-h-[120px]'}`}>
                  {list.length === 0 ? (
                    <li className="rounded-xl border border-dashed border-line/90 px-2 py-3 text-center text-[12px] text-muted">
                      {t('app:appl.emptyColumn')}
                    </li>
                  ) : (
                    list.map((a) => (
                      <li
                        key={a.id}
                        draggable
                        onDragStart={() => setDragId(a.id)}
                        onDragEnd={() => { setDragId(null); setDropCol(null); }}
                        className={`rounded-xl border border-line bg-white p-3 shadow-xs transition hover:border-brand/30 hover:shadow-sm ${dragId === a.id ? 'opacity-50' : ''}`}
                      >
                        {/* Row 1: Match score + Name + Drag grip */}
                        <div className="flex items-start gap-2.5">
                          <MatchBadge percent={a.matchPercent} size={40} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1">
                              <h4 className="truncate text-[13.5px] font-extrabold leading-snug text-navy">{a.student.name} {a.student.surname}</h4>
                              <GripVertical size={14} className="mt-0.5 shrink-0 cursor-grab text-slate-300" aria-hidden />
                            </div>
                            {showVacancy && (
                              <p className="truncate text-[12px] font-semibold text-brand-dark">{a.vacancyTitle}</p>
                            )}
                          </div>
                        </div>

                        {/* Row 2: Major, Year, GPA */}
                        <p className="mt-2 truncate text-[11.5px] text-muted">
                          {t(`options:majors.${a.student.major}`)} · {t(`options:years.${a.student.year}`)} · {t('app:appl.gpa', { gpa: a.student.gpa })}
                        </p>

                        {/* Row 3: Top skills + missing hint */}
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {a.matchedSkills.slice(0, 3).map((s) => (
                            <span key={s} className="rounded bg-ok/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-ok-text">{s}</span>
                          ))}
                          {a.matchedSkills.length > 3 && (
                            <span className="text-[10.5px] font-semibold text-muted">+{a.matchedSkills.length - 3}</span>
                          )}
                          {a.missingSkills.length > 0 && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600" title={a.missingSkills.join(', ')}>
                              {t('app:appl.missingCount', { n: a.missingSkills.length })}
                            </span>
                          )}
                        </div>

                        {/* Row 4: Application date */}
                        <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
                          <Calendar size={11} aria-hidden />
                          <span>{fmtDate(a.appliedAt)}</span>
                        </p>

                        {/* Row 5: Compact consistent actions */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                          <ActionSelect
                            size="sm"
                            label={t('app:appl.moveTo')}
                            options={EMPLOYER_SET_STATUSES.filter((s) => s !== a.status).map((s) => ({ value: s, label: t(`options:appStatuses.${s}`) }))}
                            onSelect={(s) => onStatusChange(a.id, s)}
                            className="flex-1"
                          />
                          <Link
                            to={`/messages/${a.id}`}
                            aria-label={t('app:chat.open')}
                            title={t('app:chat.open')}
                            className="grid size-8 shrink-0 place-items-center rounded-xl border border-line bg-white text-brand transition hover:border-brand/30 hover:bg-brand-50"
                          >
                            <MessageSquare size={14} aria-hidden />
                          </Link>
                          <ExplainPanel compact url={`/api/ai/candidate-explain/${a.id}`} label={`${a.student.name} ${a.student.surname} · ${a.vacancyTitle}`} />
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Shared Candidates / Applicants shell with persistent header-row Search + Board/List switch. */
function ApplicantsSection({ title, subtitle, items, loading, error, showVacancy, reload, footer }: {
  title: string; subtitle?: string; items: Applicant[]; loading: boolean; error: ReturnType<typeof useApi>['error'];
  showVacancy?: boolean; reload: () => void; footer?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [view, setView] = useState<'board' | 'list'>('board');
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  // Merge optimistic status updates so Board & List stay in sync immediately
  const syncedItems = items.map((a) => (overrides[a.id] ? { ...a, status: overrides[a.id] } : a));

  const search = useListSearch(syncedItems, (a) => [
    a.student.name,
    a.student.surname,
    `${a.student.name} ${a.student.surname}`,
    a.student.email,
    a.vacancyTitle,
    t(`options:majors.${a.student.major}`),
    cityLabel(t, a.student.city, a.student.cityOther),
    t(`options:appStatuses.${a.status}`),
    ...a.matchedSkills,
    ...a.missingSkills,
  ]);

  const handleStatusChange = async (id: string, status: string) => {
    setOverrides((prev) => ({ ...prev, [id]: status }));
    try {
      await api('PATCH', `/api/applications/${id}/status`, { status });
      toast(t('app:appl.statusChanged'));
      reload();
    } catch (e) {
      setOverrides((prev) => { const next = { ...prev }; delete next[id]; return next; });
      toast(apiErrText(t, e), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          items.length > 0 ? (
            <>
              <ListSearch
                inline
                value={search.query}
                onChange={search.setQuery}
                placeholder={t('app:cand.searchPh')}
              />
              <div role="group" aria-label={t('app:appl.view')} className="inline-flex h-10 items-center rounded-xl border border-line bg-white p-1">
                {([['board', t('app:appl.board'), Columns3], ['list', t('app:appl.list'), List]] as const).map(([k, label, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={view === k}
                    onClick={() => setView(k)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-bold transition ${view === k ? 'bg-navy text-white shadow-xs' : 'text-muted hover:text-navy'}`}
                  >
                    <Icon size={14} aria-hidden />{label}
                  </button>
                ))}
              </div>
            </>
          ) : undefined
        }
      />

      <LoadState loading={loading && items.length === 0} error={error} empty={!loading && !error && items.length === 0} emptyText={t('app:appl.none')} />

      {search.active && items.length > 0 && search.results.length === 0 && (
        <EmptyState
          icon={SearchX}
          title={t('app:cand.searchEmptyTitle', { q: search.debounced })}
          text={t('app:listSearch.emptyHint')}
          action={<button type="button" onClick={() => search.setQuery('')} className={btnGhost}>{t('app:listSearch.clear')}</button>}
        />
      )}

      {search.results.length > 0 && (
        <>
          {search.active && (
            <p aria-live="polite" className="mb-3 text-[12.5px] font-semibold text-muted">
              {t('app:listSearch.count', { n: search.results.length, total: items.length })}
            </p>
          )}
          {view === 'board'
            ? <ApplicantBoard items={search.results} showVacancy={showVacancy} onStatusChange={(id, s) => void handleStatusChange(id, s)} />
            : <ApplicantList items={search.results} showVacancy={showVacancy} onStatusChange={(id, s) => void handleStatusChange(id, s)} />}
        </>
      )}

      {footer}
    </div>
  );
}

interface Talent { studentId: string; name: string; surname: string; major: string; year: string; gpa: string; city: string; cityOther: string | null; matchPercent: number; matchedSkills: string[]; missingSkills: string[]; invited: boolean }

function TalentPool({ id, published }: { id: string; published: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, reload } = useApi<{ candidates: Talent[] }>(published ? `/api/vacancies/${id}/talent` : null);
  const invite = async (sid: string) => { try { await api('POST', `/api/vacancies/${id}/invite`, { studentId: sid }); toast(t('app:talent.sent')); await reload(); } catch (e) { toast(apiErrText(t, e), 'error'); } };
  return (
    <section className="mt-8" aria-label={t('app:talent.title')}>
      <h2 className="text-[19px] font-extrabold text-navy">{t('app:talent.title')}</h2>
      <p className="mb-3 text-[13px] text-muted">{t('app:talent.text')}</p>
      {!published ? <p className="rounded-xl border border-line bg-white p-4 text-muted">{t('app:talent.publishFirst')}</p>
        : !data ? <div className="skeleton h-24" /> : data.candidates.length === 0 ? <p className="rounded-xl border border-line bg-white p-4 text-muted">{t('app:talent.none')}</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.candidates.map((c, i) => (
            <li key={c.studentId} className="fade-up card-hover rounded-2xl border border-line bg-white p-4" style={{ ['--i' as string]: i }}>
              <div className="flex items-start gap-3"><MatchBadge percent={c.matchPercent} size={52} />
                <div className="min-w-0 flex-1"><h3 className="font-bold text-navy">{c.name} {c.surname}</h3><p className="text-[12.5px] text-muted">{t(`options:majors.${c.major}`)} · {t(`options:years.${c.year}`)} · {t('app:appl.gpa', { gpa: c.gpa })} · {cityLabel(t, c.city, c.cityOther)}</p></div>
                <button type="button" disabled={c.invited} onClick={() => void invite(c.studentId)} className={c.invited ? btnGhostSm : btnPrimarySm}>{c.invited ? t('app:talent.invited') : t('app:talent.invite')}</button></div>
              <div className="mt-2.5"><SkillChips matched={c.matchedSkills} missing={c.missingSkills} /></div>
            </li>
          ))}
        </ul>)}
    </section>
  );
}

export function Applicants() {
  const { t } = useTranslation();
  const { id } = useParams();
  usePageTitle('nav.candidates');
  const { data, error, loading, reload } = useApi<{ vacancy: { title: string; status: string }; applicants: Applicant[] }>(`/api/vacancies/${id}/applicants`);
  return (
    <ApplicantsSection
      title={data?.vacancy.title ? t('app:appl.titleFor', { title: data.vacancy.title }) : t('nav.candidates')}
      subtitle={data?.vacancy.title ? t('app:appl.ranked') : undefined}
      items={data?.applicants ?? []}
      loading={loading}
      error={error}
      reload={() => void reload()}
      footer={data && id ? <TalentPool id={id} published={data.vacancy.status === 'published'} /> : undefined}
    />
  );
}

export function Candidates() {
  const { t } = useTranslation();
  usePageTitle('nav.candidates');
  const { data, error, loading, reload } = useApi<{ applicants: Applicant[] }>('/api/applications/employer');
  return (
    <ApplicantsSection
      title={t('app:cand.title')}
      subtitle={t('app:cand.subtitle')}
      items={data?.applicants ?? []}
      loading={loading}
      error={error}
      showVacancy
      reload={() => void reload()}
    />
  );
}
