import { Calendar, ChevronLeft, ChevronRight, Columns3, Download, Eye, Info, Lightbulb, List, Mail, MessageSquare, MoreHorizontal, Phone, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ExplainPanel } from '../../components/ExplainPanel';
import { ListSearch, useListSearch } from '../../components/ListSearch';
import { Modal } from '../../components/Modal';
import {
  ActionSelect, Card, EmptyState, LoadState, MatchBadge, PageHeader, SkillChips, StatusBadge,
  btnGhost, btnGhostSm, btnPrimarySm,
} from '../../components/ui';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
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

const MAJOR_SHORT: Record<string, string> = {
  computer_science: 'CS',
  information_systems: 'IS',
  software_engineering: 'SE',
  cybersecurity: 'Sec',
  data_science_ai: 'DS/AI',
  mathematics: 'Math',
  physics: 'Phys',
  economics: 'Econ',
  finance: 'Fin',
  management: 'Mgmt',
  marketing: 'Mkt',
  tourism: 'Tour',
  international_relations: 'IR',
  law: 'Law',
  philology: 'Phil',
  translation_studies: 'Trans',
  pedagogy: 'Ped',
  journalism: 'Journ',
  engineering: 'Eng',
};

const YEAR_SHORT: Record<string, string> = {
  '1': 'Y1',
  '2': 'Y2',
  '3': 'Y3',
  '4': 'Y4',
  m1: 'M1',
  m2: 'M2',
};

const BOARD_HINT_KEY = 'sdu.boardHintDismissed';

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

/** Candidate details modal opened when clicking a compact card on the Candidates Board. */
function CandidateDetailModal({ applicant, showVacancy, onClose, onStatusChange }: {
  applicant: Applicant | null; showVacancy?: boolean; onClose: () => void; onStatusChange: (id: string, status: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal
      open={!!applicant}
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={applicant ? `${applicant.student.name} ${applicant.student.surname}` : ''}
      subtitle={applicant && showVacancy ? `${t('app:appl.forVacancy')}: ${applicant.vacancyTitle}` : undefined}
      size="lg"
      footer={
        applicant && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ActionSelect
                label={t('app:appl.moveTo')}
                options={EMPLOYER_SET_STATUSES.filter((s) => s !== applicant.status).map((s) => ({ value: s, label: t(`options:appStatuses.${s}`) }))}
                onSelect={(s) => onStatusChange(applicant.id, s)}
              />
              <Link className={btnGhostSm} to={`/messages/${applicant.id}`}>
                <MessageSquare size={14} aria-hidden />{t('app:chat.open')}
              </Link>
              {applicant.student.hasCv && (
                <a className={btnGhostSm} href={`/api/applications/${applicant.id}/cv`} download>
                  <Download size={14} aria-hidden />{t('app:appl.cv')}
                </a>
              )}
              <ExplainPanel url={`/api/ai/candidate-explain/${applicant.id}`} label={`${applicant.student.name} ${applicant.student.surname} · ${applicant.vacancyTitle}`} />
            </div>
            <button type="button" onClick={onClose} className={btnGhost}>{t('close')}</button>
          </div>
        )
      }
    >
      {applicant && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start gap-3.5 rounded-xl bg-slate-50 p-3.5">
            <MatchBadge percent={applicant.matchPercent} size={52} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={applicant.status} label={t(`options:appStatuses.${applicant.status}`)} />
                <span className="inline-flex items-center gap-1 text-[12.5px] text-muted">
                  <Calendar size={12} aria-hidden />{fmtDate(applicant.appliedAt)}
                </span>
              </div>
              <p className="text-[13px] text-ink">
                {t(`options:majors.${applicant.student.major}`)} · {t(`options:years.${applicant.student.year}`)} · {t('app:appl.gpa', { gpa: applicant.student.gpa })} · {cityLabel(t, applicant.student.city, applicant.student.cityOther)} · {t('app:appl.exp', { n: applicant.student.experienceYears })}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
                <a className="inline-flex items-center gap-1 font-semibold text-brand hover:underline" href={`mailto:${applicant.student.email}`}><Mail size={13} aria-hidden />{applicant.student.email}</a>
                <a className="inline-flex items-center gap-1 font-semibold text-brand hover:underline" href={`tel:${applicant.student.phone}`}><Phone size={13} aria-hidden />{applicant.student.phone}</a>
                {showVacancy && (
                  <Link className="font-semibold text-brand hover:underline" to={`/vacancies/${applicant.vacancyId}/applicants`}>
                    {applicant.vacancyTitle}
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-ok-text">{t('app:appl.has')}</p>
              <SkillChips matched={applicant.matchedSkills} emptyText={t('app:appl.noMatchedSkills')} />
            </div>
            <div>
              <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-600">{t('app:appl.lacks')}</p>
              <SkillChips missing={applicant.missingSkills} emptyText={t('app:appl.noMissingSkills')} />
            </div>
          </div>

          {applicant.coverNote && (
            <blockquote className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13.5px] leading-6 text-ink">
              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-muted">{t('app:appl.cover')} · {fmtDate(applicant.appliedAt)}</span>
              {applicant.coverNote}
            </blockquote>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Compact, scan-friendly 6-stage kanban board: fits desktop widths without horizontal scrolling, snaps on tablet, tabs on mobile. */
function ApplicantBoard({ items, allItems, searchActive, showVacancy, onStatusChange }: {
  items: Applicant[]; allItems: Applicant[]; searchActive: boolean; showVacancy?: boolean; onStatusChange: (id: string, status: string) => void;
}) {
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<string | null>(null);
  const [mobileCol, setMobileCol] = useState<(typeof COLUMNS)[number]>('applied');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [explainTarget, setExplainTarget] = useState<Applicant | null>(null);
  const [hintDismissed, setHintDismissed] = useState(() => {
    try { return localStorage.getItem(BOARD_HINT_KEY) === '1'; } catch { return false; }
  });

  const dismissHint = () => {
    setHintDismissed(true);
    try { localStorage.setItem(BOARD_HINT_KEY, '1'); } catch { /* ignore */ }
  };

  // Hide vacancy title when all candidates share the same vacancy to reduce visual noise
  const multipleVacancies = useMemo(
    () => !!showVacancy && new Set(allItems.map((x) => x.vacancyId)).size > 1,
    [showVacancy, allItems],
  );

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

  const activeDetail = useMemo(() => (detailId ? allItems.find((x) => x.id === detailId) ?? null : null), [detailId, allItems]);

  const renderCard = (a: Applicant) => {
    const fullMajor = t(`options:majors.${a.student.major}`);
    const fullYear = t(`options:years.${a.student.year}`);
    const shortMajor = MAJOR_SHORT[a.student.major] ?? fullMajor.slice(0, 6);
    const shortYear = YEAR_SHORT[a.student.year] ?? a.student.year;
    const detailsTooltip = `${fullMajor} · ${fullYear}${a.student.gpa ? ` · ${t('app:appl.gpa', { gpa: a.student.gpa })}` : ''}`;

    return (
      <li
        key={a.id}
        draggable
        onDragStart={() => setDragId(a.id)}
        onDragEnd={() => { setDragId(null); setDropCol(null); }}
        onClick={() => setDetailId(a.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetailId(a.id); } }}
        tabIndex={0}
        role="button"
        aria-label={`${a.student.name} ${a.student.surname}, ${a.matchPercent}%`}
        className={`group cursor-pointer rounded-xl border border-line bg-white p-2.5 shadow-xs transition hover:border-brand/35 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${dragId === a.id ? 'opacity-50' : ''}`}
      >
        {/* Row 1: Match score + Candidate name (strongest element) + "⋯" menu */}
        <div className="flex items-center gap-2">
          <MatchBadge percent={a.matchPercent} size={32} />
          <h4 className="min-w-0 flex-1 truncate text-[13px] font-extrabold leading-tight text-navy" title={`${a.student.name} ${a.student.surname}`}>
            {a.student.name} {a.student.surname}
          </h4>
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t('app:appl.cardActions', { name: `${a.student.name} ${a.student.surname}` })}
                  title={t('app:appl.cardActions', { name: `${a.student.name} ${a.student.surname}` })}
                  className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-slate-100 hover:text-navy"
                >
                  <MoreHorizontal size={15} aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuItem onSelect={() => setDetailId(a.id)}>
                  <Eye aria-hidden />{t('app:appl.viewDetails')}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to={`/messages/${a.id}`}>
                    <MessageSquare aria-hidden />{t('app:chat.open')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setExplainTarget(a)}>
                  <Lightbulb aria-hidden />{t('app:ai.explain.button')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <p className="px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">{t('app:appl.moveTo')}</p>
                {EMPLOYER_SET_STATUSES.filter((s) => s !== a.status).map((s) => (
                  <DropdownMenuItem key={s} onSelect={() => onStatusChange(a.id, s)}>
                    <span className={`size-2 shrink-0 rounded-full ${STAGE_DOT[s] ?? 'bg-slate-400'}`} aria-hidden />
                    <span>{t(`options:appStatuses.${s}`)}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Row 2: Major · Year · GPA (compact so GPA is always visible) + optional muted vacancy title */}
        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium leading-4 text-muted" title={detailsTooltip}>
          <span className="shrink-0">{shortMajor}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{shortYear}</span>
          {a.student.gpa && (
            <>
              <span aria-hidden>·</span>
              <span className="shrink-0 tabular-nums text-ink/80">{t('app:appl.gpa', { gpa: a.student.gpa })}</span>
            </>
          )}
        </p>
        {multipleVacancies && (
          <p className="mt-0.5 truncate text-[11px] text-muted" title={a.vacancyTitle}>{a.vacancyTitle}</p>
        )}

        {/* Row 3: Up to 3 skills + "+N" overflow + "−N missing" + muted date */}
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {a.matchedSkills.slice(0, 3).map((s) => (
            <span key={s} title={s} className="max-w-[78px] truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-navy">
              {s}
            </span>
          ))}
          {a.matchedSkills.length > 3 && (
            <span className="text-[10px] font-semibold text-muted" title={a.matchedSkills.slice(3).join(', ')}>
              +{a.matchedSkills.length - 3}
            </span>
          )}
          {a.missingSkills.length > 0 && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-200/80" title={a.missingSkills.join(', ')}>
              {t('app:appl.missingCount', { n: a.missingSkills.length })}
            </span>
          )}
          <span className="ml-auto shrink-0 text-[10px] tabular-nums text-muted" title={fmtDate(a.appliedAt)}>
            {fmtDate(a.appliedAt)}
          </span>
        </div>
      </li>
    );
  };

  const renderColumn = (col: (typeof COLUMNS)[number], extraClass = '') => {
    const list = items.filter((a) => a.status === col);
    const totalInCol = allItems.filter((a) => a.status === col).length;
    const canDropHere = col !== 'applied';
    const isOver = dropCol === col && canDropHere;
    const countLabel = searchActive && list.length !== totalInCol ? `${list.length}/${totalInCol}` : String(list.length);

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
        className={`flex min-w-0 flex-col transition-colors ${isOver ? 'bg-brand-50/70 ring-2 ring-inset ring-brand/40' : 'bg-white'} ${extraClass}`}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-1 border-b border-line bg-slate-50/95 px-2.5 py-2 backdrop-blur">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`size-2 shrink-0 rounded-full ${STAGE_DOT[col] ?? 'bg-slate-400'}`} aria-hidden />
            <h3 className="truncate text-[12px] font-extrabold text-navy" title={t(`options:appStatuses.${col}`)}>
              {t(`options:appStatuses.${col}`)}
            </h3>
          </div>
          <span
            title={searchActive ? t('app:listSearch.count', { n: list.length, total: totalInCol }) : undefined}
            className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums text-navy ring-1 ring-line"
          >
            {countLabel}
          </span>
        </header>

        <ul className={`max-h-[calc(100vh-270px)] min-h-[84px] space-y-2 overflow-y-auto p-2`}>
          {list.length === 0 ? (
            <li className={`flex min-h-[60px] items-center justify-center rounded-lg border border-dashed px-2 py-2 text-center text-[11px] text-muted transition ${isOver ? 'border-brand/50 bg-brand-50/50 text-brand-dark' : 'border-line/80'}`}>
              {t('app:appl.emptyColumn')}
            </li>
          ) : (
            list.map(renderCard)
          )}
        </ul>
      </section>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Small dismissible hint instead of a permanent full-width helper bar */}
      {!hintDismissed && (
        <div role="note" className="flex items-center justify-between gap-2 rounded-xl border border-line bg-slate-50/80 px-3 py-1.5 text-[12px] text-muted">
          <span className="flex items-center gap-1.5">
            <Info size={13} className="shrink-0 text-brand" aria-hidden />
            <span>{t('app:appl.boardHint')}</span>
          </span>
          <button
            type="button"
            onClick={dismissHint}
            aria-label={t('close')}
            title={t('close')}
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-white hover:text-navy"
          >
            <X size={13} aria-hidden />
          </button>
        </div>
      )}

      {/* Mobile (< sm): single-stage selector + active column */}
      <div className="sm:hidden">
        <div role="tablist" aria-label={t('app:appl.board')} className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
          {COLUMNS.map((col) => {
            const count = items.filter((a) => a.status === col).length;
            const active = mobileCol === col;
            return (
              <button
                key={col}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileCol(col)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition ${active ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy'}`}
              >
                <span className={`size-2 rounded-full ${STAGE_DOT[col] ?? 'bg-slate-400'}`} aria-hidden />
                <span>{t(`options:appStatuses.${col}`)}</span>
                <span className={`rounded-full px-1.5 text-[10.5px] tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-muted'}`}>{count}</span>
              </button>
            );
          })}
        </div>
        <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-soft">
          {renderColumn(mobileCol)}
        </div>
      </div>

      {/* Tablet (sm..lg: 3 columns with horizontal scroll + snap) & Desktop (lg+: all 6 equal columns fit with no scroll) */}
      <div className="relative hidden overflow-hidden rounded-[20px] border border-line bg-white shadow-soft sm:block">
        {(canLeft || canRight) && (
          <div className="flex items-center justify-end gap-1 border-b border-line bg-slate-50/80 px-3 py-1.5 lg:hidden">
            <button
              type="button"
              disabled={!canLeft}
              onClick={() => scrollBy(-260)}
              aria-label={t('app:appl.scrollLeft')}
              className="grid size-7 place-items-center rounded-lg border border-line bg-white text-navy transition hover:bg-brand-50 hover:text-brand disabled:opacity-35"
            >
              <ChevronLeft size={15} aria-hidden />
            </button>
            <button
              type="button"
              disabled={!canRight}
              onClick={() => scrollBy(260)}
              aria-label={t('app:appl.scrollRight')}
              className="grid size-7 place-items-center rounded-lg border border-line bg-white text-navy transition hover:bg-brand-50 hover:text-brand disabled:opacity-35"
            >
              <ChevronRight size={15} aria-hidden />
            </button>
          </div>
        )}

        {canLeft && <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 top-10 z-20 w-5 bg-gradient-to-r from-navy/10 to-transparent lg:hidden" />}
        {canRight && <div aria-hidden className="pointer-events-none absolute bottom-0 right-0 top-10 z-20 w-5 bg-gradient-to-l from-navy/10 to-transparent lg:hidden" />}

        <div
          ref={scrollerRef}
          onScroll={syncScroll}
          role="region"
          aria-label={t('app:appl.board')}
          className="snap-x snap-mandatory overflow-x-auto lg:overflow-x-visible"
        >
          <div className="grid grid-flow-col auto-cols-[minmax(220px,33.333%)] divide-x divide-line lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-6">
            {COLUMNS.map((col) => renderColumn(col, 'snap-start'))}
          </div>
        </div>
      </div>

      {/* Candidate details popup (shared Modal style) */}
      <CandidateDetailModal
        applicant={activeDetail}
        showVacancy={showVacancy}
        onClose={() => setDetailId(null)}
        onStatusChange={onStatusChange}
      />

      {/* Explain this match popup triggered directly from the card "⋯" menu */}
      {explainTarget && (
        <ExplainPanel
          key={explainTarget.id}
          url={`/api/ai/candidate-explain/${explainTarget.id}`}
          label={`${explainTarget.student.name} ${explainTarget.student.surname} · ${explainTarget.vacancyTitle}`}
          open={!!explainTarget}
          onOpenChange={(open) => { if (!open) setExplainTarget(null); }}
          hideTrigger
        />
      )}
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
            ? <ApplicantBoard items={search.results} allItems={syncedItems} searchActive={search.active} showVacancy={showVacancy} onStatusChange={(id, s) => void handleStatusChange(id, s)} />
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
