import { AlertTriangle, Briefcase, Calendar, Clock, Download, ExternalLink, EyeOff, Mail, MessageSquare, Pencil, Plus, SearchX, Send, Trash2, Users, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CompanyStatusBanner } from '../../components/CompanyStatusBanner';
import { ListSearch, useListSearch } from '../../components/ListSearch';
import { Modal } from '../../components/Modal';
import {
  Accordion, EmptyState, LoadState, MatchBadge, PageHeader, SkillChips, StatusBadge,
  btnDangerSm, btnDangerSolid, btnGhost, btnGhostSm, btnPrimary, btnPrimarySm,
} from '../../components/ui';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { apiErrText } from '../../lib/errors';
import { cityLabel, fmtDate } from '../../lib/format';
import { usePageTitle } from '../../lib/usePageTitle';
import { useApi } from '../../lib/useApi';
import type { Applicant } from './Applicants';
import type { VacancyDto } from './VacancyCard';
import { VacancyFormBody } from './VacancyForm';

type VacancyModalState =
  | null
  | { kind: 'edit'; vacancy: VacancyDto }
  | { kind: 'applicants'; vacancy: VacancyDto }
  | { kind: 'publish'; vacancy: VacancyDto }
  | { kind: 'request'; vacancy: VacancyDto }
  | { kind: 'unrequest'; vacancy: VacancyDto }
  | { kind: 'close'; vacancy: VacancyDto }
  | { kind: 'delete'; vacancy: VacancyDto };

/** Applicants list rendered inside the same-page Applicants modal on My vacancies. */
function VacancyApplicantsModalBody({ vacancy }: { vacancy: VacancyDto }) {
  const { t } = useTranslation();
  const { data, error, loading } = useApi<{ vacancy: { title: string; status: string }; applicants: Applicant[] }>(`/api/vacancies/${vacancy.id}/applicants`);
  const applicants = data?.applicants ?? [];
  const search = useListSearch(
    applicants,
    (a) => [a.student.name, a.student.surname, `${a.student.name} ${a.student.surname}`, `${a.student.surname} ${a.student.name}`],
    150,
  );
  const { setQuery } = search;
  useEffect(() => { setQuery(''); }, [vacancy.id, setQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-[13px] text-muted">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={vacancy.status} label={t(`app:mine.status.${vacancy.status}`)} />
          <span>{t(`options:kinds.${vacancy.kind}`)}</span>
          <span>·</span>
          <span>{vacancy.deadline ? t('app:deadline', { date: fmtDate(vacancy.deadline) }) : t('app:mine.noDeadline')}</span>
        </div>
        <Link to={`/vacancies/${vacancy.id}/applicants`} className="inline-flex items-center gap-1 font-bold text-brand hover:underline">
          {t('app:mine.openFullPage')}
          <ExternalLink size={13} aria-hidden />
        </Link>
      </div>

      <Accordion title={t('app:mine.vacancySummary')} defaultOpen={false}>
        <p className="whitespace-pre-wrap text-[13.5px] leading-6 text-ink">{vacancy.description}</p>
        {vacancy.requiredSkills.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-muted">{t('app:form.skills')}</p>
            <SkillChips neutral={vacancy.requiredSkills} />
          </div>
        )}
      </Accordion>

      <LoadState loading={loading && !data} error={error} empty={!!data && applicants.length === 0} emptyText={t('app:appl.none')} />

      {data && applicants.length > 0 && (
        <>
          <div className="sticky -top-4 z-10 -mx-5 border-b border-line/70 bg-white/95 px-5 py-2.5 backdrop-blur-sm sm:-top-5 sm:-mx-6 sm:px-6">
            <ListSearch
              inline
              value={search.query}
              onChange={search.setQuery}
              placeholder={t('app:mine.applicantsSearchPh')}
              className="!w-full sm:!w-full md:!w-full"
            />
            {search.active && search.results.length > 0 && (
              <p aria-live="polite" className="mt-1.5 text-[12px] font-semibold text-muted">
                {t('app:listSearch.count', { n: search.results.length, total: applicants.length })}
              </p>
            )}
          </div>

          {search.active && search.results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t('app:mine.applicantsSearchEmpty', { q: search.debounced })}
              text={t('app:listSearch.emptyHint')}
              action={<button type="button" onClick={() => search.setQuery('')} className={btnGhost}>{t('app:listSearch.clear')}</button>}
            />
          ) : (
            <ul className="space-y-2.5">
              {search.results.map((a) => (
            <li key={a.id} className="rounded-xl border border-line bg-white p-3.5">
              <div className="flex flex-wrap items-start gap-3">
                <MatchBadge percent={a.matchPercent} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14.5px] font-extrabold text-navy">{a.student.name} {a.student.surname}</h3>
                    <StatusBadge status={a.status} label={t(`options:appStatuses.${a.status}`)} />
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {t(`options:majors.${a.student.major}`)} · {t(`options:years.${a.student.year}`)} · {t('app:appl.gpa', { gpa: a.student.gpa })} · {cityLabel(t, a.student.city, a.student.cityOther)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[12.5px]">
                    <a href={`mailto:${a.student.email}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                      <Mail size={13} aria-hidden />{a.student.email}
                    </a>
                    <Link to={`/messages/${a.id}`} className="inline-flex items-center gap-1 font-bold text-brand hover:underline">
                      <MessageSquare size={13} aria-hidden />{t('app:chat.open')}
                    </Link>
                    {a.student.hasCv && (
                      <a href={`/api/applications/${a.id}/cv`} download className="inline-flex items-center gap-1 font-bold text-brand hover:underline">
                        <Download size={13} aria-hidden />{t('app:appl.cv')}
                      </a>
                    )}
                  </div>
                </div>
              </div>
              {(a.matchedSkills.length > 0 || a.missingSkills.length > 0 || a.coverNote) && (
                <div className="mt-2.5">
                  <Accordion title={t('app:mine.applicantDetails')} defaultOpen={false}>
                    <div className="space-y-2.5">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <p className="mb-1 text-[11.5px] font-bold text-ok-text">{t('app:appl.has')}</p>
                          <SkillChips matched={a.matchedSkills} compact emptyText={t('app:appl.noMatchedSkills')} />
                        </div>
                        <div>
                          <p className="mb-1 text-[11.5px] font-bold text-slate-600">{t('app:appl.lacks')}</p>
                          <SkillChips missing={a.missingSkills} compact emptyText={t('app:appl.noMissingSkills')} />
                        </div>
                      </div>
                      {a.coverNote && (
                        <blockquote className="rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-ink">
                          <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-muted">{t('app:appl.cover')} · {fmtDate(a.appliedAt)}</span>
                          {a.coverNote}
                        </blockquote>
                      )}
                    </div>
                  </Accordion>
                </div>
              )}
            </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export function MyVacancies() {
  const { t } = useTranslation();
  const toast = useToast();
  usePageTitle('nav.myVacancies');
  const { data, error, loading, reload } = useApi<{ vacancies: VacancyDto[] }>('/api/vacancies/mine');
  const approved = useAuth().user?.status === 'active';
  const wasApproved = useRef(approved);
  useEffect(() => { if (wasApproved.current !== approved) { wasApproved.current = approved; void reload(); } }, [approved, reload]);

  const [modal, setModal] = useState<VacancyModalState>(null);
  const [busy, setBusy] = useState(false);

  const vacancies = data?.vacancies ?? [];
  const search = useListSearch(vacancies, (v) => [
    v.title,
    t(`options:kinds.${v.kind}`),
    t(`app:mine.status.${v.status}`),
    v.status,
    cityLabel(t, v.city, v.cityOther),
    t(`options:industries.${v.industry}`),
    ...v.requiredSkills,
  ]);

  const drafts = useMemo(() => vacancies.filter((v) => v.status === 'draft').length, [vacancies]);

  const runAction = async (kind: 'publish' | 'request' | 'unrequest' | 'close' | 'delete', v: VacancyDto) => {
    setBusy(true);
    try {
      if (kind === 'request') {
        await api('POST', `/api/vacancies/${v.id}/publish-request`);
        toast(t('app:form.requestedToast'));
      } else if (kind === 'unrequest') {
        await api('DELETE', `/api/vacancies/${v.id}/publish-request`);
        toast(t('app:mine.requestCancelled'));
      } else if (kind === 'delete') {
        await api('DELETE', `/api/vacancies/${v.id}`);
        toast(t('app:mine.deleted'));
      } else if (kind === 'close') {
        await api('POST', `/api/vacancies/${v.id}/close`);
        toast(t('app:mine.closed'));
      } else {
        const r = await api<{ matches: number; queued?: boolean }>('POST', `/api/vacancies/${v.id}/publish`);
        toast(r.queued ? t('app:mine.publishedQueued') : t('app:mine.published', { n: r.matches }));
      }
      setModal(null);
      await reload();
    } catch (e) {
      toast(apiErrText(t, e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmConfig = modal && (modal.kind === 'publish' || modal.kind === 'request' || modal.kind === 'unrequest' || modal.kind === 'close' || modal.kind === 'delete')
    ? {
      publish: { title: t('app:mine.modal.publishTitle'), body: t('app:mine.modal.publishBody'), btn: t('app:mine.publish'), danger: false },
      request: { title: t('app:mine.modal.requestTitle'), body: t('app:mine.modal.requestBody'), btn: t('app:mine.request'), danger: false },
      unrequest: { title: t('app:mine.modal.unrequestTitle'), body: t('app:mine.modal.unrequestBody'), btn: t('app:mine.cancelRequest'), danger: false },
      close: { title: t('app:mine.modal.closeTitle'), body: t('app:mine.confirmClose'), btn: t('app:mine.close'), danger: false },
      delete: { title: t('app:mine.modal.deleteTitle'), body: t('app:mine.confirmDelete'), btn: t('app:mine.delete'), danger: true },
    }[modal.kind]
    : null;

  return (
    <div>
      <PageHeader
        title={t('app:mine.title')}
        actions={
          <>
            {vacancies.length > 0 && (
              <ListSearch
                inline
                value={search.query}
                onChange={search.setQuery}
                placeholder={t('app:mine.searchPh')}
              />
            )}
            <Link to="/vacancies/new" className={btnPrimary}>
              <Plus size={16} aria-hidden />{t('app:mine.new')}
            </Link>
          </>
        }
      />

      <CompanyStatusBanner pendingKey="app:mine.pendingWarn" className="mb-4" />

      {approved && drafts > 0 && (
        <div role="status" className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-[13px] font-medium text-amber-900">
          <EyeOff className="shrink-0 text-amber-700" size={16} aria-hidden />
          <span>{t('app:mine.draftsCompact', { count: drafts })}</span>
        </div>
      )}

      <LoadState
        loading={loading && !data}
        error={error}
        empty={!!data && vacancies.length === 0}
        emptyText={t('app:mine.empty')}
        emptyAction={<Link to="/vacancies/new" className={btnPrimary}><Plus size={16} aria-hidden />{t('app:mine.new')}</Link>}
      />

      {search.active && vacancies.length > 0 && search.results.length === 0 && (
        <EmptyState
          icon={SearchX}
          title={t('app:mine.searchEmptyTitle', { q: search.debounced })}
          text={t('app:listSearch.emptyHint')}
          action={<button type="button" onClick={() => search.setQuery('')} className={btnGhost}>{t('app:listSearch.clear')}</button>}
        />
      )}

      {search.results.length > 0 && (
        <>
          {search.active && (
            <p aria-live="polite" className="mb-3 text-[12.5px] font-semibold text-muted">
              {t('app:listSearch.count', { n: search.results.length, total: vacancies.length })}
            </p>
          )}
          <ul className="space-y-3">
            {search.results.map((v) => {
              const appCount = v.applicants ?? 0;
              const isDraft = v.status === 'draft';
              const isPublished = v.status === 'published';
              const isClosed = v.status === 'closed';
              const isExpired = isPublished && !!v.expired;
              const statusKey = isExpired ? 'expired' : v.status;
              const statusTooltip = isDraft
                ? t(v.publishRequested && !approved ? 'app:mine.requestedHidden' : 'app:mine.draftHidden')
                : isExpired
                  ? t('app:mine.expiredHidden')
                  : undefined;

              return (
                <li key={v.id} className="rounded-[20px] border border-line bg-white px-5 py-4 shadow-soft transition hover:border-slate-300/90">
                  <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.55fr)_auto]">
                    {/* Column 1: Title + Status */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-[16px] font-extrabold text-navy">
                          <Link to={`/vacancies/${v.id}`} className="hover:text-brand hover:underline">{v.title}</Link>
                        </h2>
                        <StatusBadge status={statusKey} label={t(`app:mine.status.${statusKey}`)} title={statusTooltip} />
                      </div>
                      <p className="mt-1 truncate text-[12.5px] text-muted">
                        {cityLabel(t, v.city, v.cityOther)} · {t(`options:formats.${v.workFormat}`)}
                      </p>
                    </div>

                    {/* Column 2: Structured 4-field metadata grid */}
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px] sm:grid-cols-4">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('app:mine.colType')}</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-navy">
                          <Briefcase size={13} className="shrink-0 text-muted" aria-hidden />
                          <span className="truncate">{t(`options:kinds.${v.kind}`)}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('app:mine.colApplicants')}</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums text-navy">
                          <Users size={13} className="shrink-0 text-muted" aria-hidden />
                          <span>{appCount}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('app:mine.colDeadline')}</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-navy">
                          <Calendar size={13} className="shrink-0 text-muted" aria-hidden />
                          <span className={v.deadline ? 'truncate' : 'truncate font-normal italic text-muted'}>
                            {v.deadline ? fmtDate(v.deadline) : t('app:mine.noDeadline')}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('app:mine.colCreated')}</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-navy">
                          <Clock size={13} className="shrink-0 text-muted" aria-hidden />
                          <span className="truncate">{v.createdAt ? fmtDate(v.createdAt) : '—'}</span>
                        </dd>
                      </div>
                    </dl>

                    {/* Column 3: Consistent action area (4 uniform controls on every card) */}
                    <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
                      <button
                        type="button"
                        disabled={isClosed}
                        title={isClosed ? t('app:mine.cannotEditClosed') : undefined}
                        onClick={() => setModal({ kind: 'edit', vacancy: v })}
                        className={btnGhostSm}
                      >
                        <Pencil size={14} aria-hidden />{t('app:mine.edit')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setModal({ kind: 'applicants', vacancy: v })}
                        className={btnGhostSm}
                      >
                        <Users size={14} aria-hidden />
                        <span>{t('app:mine.view')}</span>
                        {appCount > 0 && (
                          <span className="rounded-full bg-brand-50 px-1.5 py-0 text-[11px] font-extrabold tabular-nums text-brand-dark">
                            {appCount}
                          </span>
                        )}
                      </button>

                      {isDraft && approved && (
                        <button type="button" onClick={() => setModal({ kind: 'publish', vacancy: v })} className={btnPrimarySm}>
                          <Send size={14} aria-hidden />{t('app:mine.publish')}
                        </button>
                      )}
                      {isDraft && !approved && !v.publishRequested && (
                        <button type="button" onClick={() => setModal({ kind: 'request', vacancy: v })} className={btnPrimarySm}>
                          <Send size={14} aria-hidden />{t('app:mine.request')}
                        </button>
                      )}
                      {isDraft && !approved && v.publishRequested && (
                        <button type="button" onClick={() => setModal({ kind: 'unrequest', vacancy: v })} className={btnGhostSm}>
                          <XCircle size={14} aria-hidden />{t('app:mine.cancelRequest')}
                        </button>
                      )}
                      {isPublished && (
                        <button type="button" onClick={() => setModal({ kind: 'close', vacancy: v })} className={btnGhostSm}>
                          <XCircle size={14} aria-hidden />{t('app:mine.close')}
                        </button>
                      )}
                      {isClosed && (
                        <button type="button" disabled title={t('app:mine.alreadyClosed')} className={btnGhostSm}>
                          <XCircle size={14} aria-hidden />{t('app:mine.status.closed')}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={appCount > 0}
                        title={appCount > 0 ? t('app:mine.cannotDeleteWithApplicants') : t('app:mine.delete')}
                        onClick={() => setModal({ kind: 'delete', vacancy: v })}
                        className={btnDangerSm}
                      >
                        <Trash2 size={14} aria-hidden />{t('app:mine.delete')}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Same-page Edit Modal */}
      <Modal
        open={modal?.kind === 'edit'}
        onOpenChange={(open) => { if (!open) setModal(null); }}
        title={t('app:form.titleEdit')}
        subtitle={modal?.kind === 'edit' ? modal.vacancy.title : undefined}
        size="lg"
      >
        {modal?.kind === 'edit' && (
          <VacancyFormBody
            vacancyId={modal.vacancy.id}
            embedded
            onCancel={() => setModal(null)}
            onSaved={() => { setModal(null); void reload(); }}
          />
        )}
      </Modal>

      {/* Same-page Applicants Modal */}
      <Modal
        open={modal?.kind === 'applicants'}
        onOpenChange={(open) => { if (!open) setModal(null); }}
        title={modal?.kind === 'applicants' ? t('app:appl.titleFor', { title: modal.vacancy.title }) : ''}
        subtitle={t('app:appl.ranked')}
        size="xl"
        footer={
          <button type="button" onClick={() => setModal(null)} className={btnGhost}>{t('close')}</button>
        }
      >
        {modal?.kind === 'applicants' && <VacancyApplicantsModalBody key={modal.vacancy.id} vacancy={modal.vacancy} />}
      </Modal>

      {/* Same-page Publish / Request / Unrequest / Close / Delete Confirmation Modal */}
      <Modal
        open={!!confirmConfig}
        onOpenChange={(open) => { if (!open) setModal(null); }}
        title={confirmConfig?.title ?? ''}
        subtitle={modal && confirmConfig ? modal.vacancy.title : undefined}
        size="sm"
        busy={busy}
        footer={
          confirmConfig && modal && (
            <>
              <button type="button" disabled={busy} onClick={() => setModal(null)} className={btnGhost}>{t('cancel')}</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(modal.kind as 'publish' | 'request' | 'unrequest' | 'close' | 'delete', modal.vacancy)}
                className={confirmConfig.danger ? btnDangerSolid : btnPrimary}
              >
                {confirmConfig.btn}
              </button>
            </>
          )
        }
      >
        {confirmConfig && (
          <div className="flex items-start gap-3">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${confirmConfig.danger ? 'bg-danger/10 text-danger-text' : 'bg-brand-50 text-brand'}`} aria-hidden>
              <AlertTriangle size={20} />
            </span>
            <p className="text-[14px] leading-6 text-ink">{confirmConfig.body}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
