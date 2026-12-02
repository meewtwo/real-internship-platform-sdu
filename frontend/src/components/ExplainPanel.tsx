import { AlertCircle, BookOpen, CheckCircle2, Lightbulb, Loader2, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { apiErrText } from '../lib/errors';
import { AiGate, AiNotice } from './AiGate';
import { Modal } from './Modal';
import { Accordion, MatchBadge, SkillChips, btnGhost, btnGhostSm } from './ui';

interface CriterionBreakdown {
  key: 'skills' | 'text' | 'fit' | 'location' | 'gpa';
  weight: number;
  score: number;
  points: number;
  maxPoints: number;
  status: 'strong' | 'moderate' | 'weak' | 'penalty' | 'neutral';
  meta?: Record<string, string | number | boolean | null>;
}

interface LearningRecommendation {
  skill: string;
  priority: 'high' | 'medium';
  reasonKind: 'missing_required' | 'partial_skill';
  via?: string;
  resourceType: 'course' | 'project' | 'docs' | 'practice';
}

interface NoteItem {
  key: string;
  params?: Record<string, string | number>;
}

interface MatchDetails {
  percent: number;
  criteria: CriterionBreakdown[];
  skills: {
    matched: string[];
    partial: { skill: string; via: string; credit: number }[];
    missing: string[];
  };
  learningPlan: LearningRecommendation[];
  notes: {
    strengths: NoteItem[];
    risks: NoteItem[];
  };
  gpaPenaltyApplied: boolean;
  textSource: 'semantic' | 'lexical';
}

interface Explain {
  match?: { percent: number; skill: number; text: number; fit: number; location: number; matchedSkills: string[]; missingSkills: string[]; gpaBelowMin: boolean };
  details?: MatchDetails;
  explanation: { summary: string; strengths: string[]; gaps: string[]; nextSteps: string[] };
  source: 'ai' | 'rules';
  notice: string | null;
}

/** Accessible SVG radar chart for the 5 match criteria using platform brand colors. */
function CriteriaRadarChart({ criteria }: { criteria: CriterionBreakdown[] }) {
  const { t } = useTranslation();
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 72;
  const n = criteria.length;
  if (n < 3) return null;

  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, ratio: number) => [
    cx + Math.cos(angle(i)) * maxR * ratio,
    cy + Math.sin(angle(i)) * maxR * ratio,
  ] as const;

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = criteria.map((c, i) => pt(i, Math.max(0.06, Math.min(1, c.score / 100))));
  const poly = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const summaryAria = criteria.map((c) => `${t(`app:ai.explain.criteria.${c.key}`)} ${c.score}%`).join(', ');

  return (
    <figure className="flex flex-col items-center justify-center rounded-xl border border-line bg-slate-50/60 p-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={t('app:ai.explain.radarAria', { summary: summaryAria })}
        className="overflow-visible"
      >
        {rings.map((r) => (
          <polygon
            key={r}
            points={criteria.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(',')).join(' ')}
            fill="none"
            stroke="#e4e7ec"
            strokeWidth={1}
          />
        ))}
        {criteria.map((c, i) => {
          const [x, y] = pt(i, 1);
          const [lx, ly] = pt(i, 1.24);
          return (
            <g key={c.key}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="#e4e7ec" strokeWidth={1} />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-muted text-[10.5px] font-bold"
              >
                {t(`app:ai.explain.criteriaShort.${c.key}`)}
              </text>
            </g>
          );
        })}
        <polygon points={poly} fill="rgba(79, 70, 229, 0.18)" stroke="#4f46e5" strokeWidth={2} />
        {dataPoints.map(([x, y], i) => (
          <circle key={criteria[i].key} cx={x} cy={y} r={3.5} fill="#4f46e5" stroke="#ffffff" strokeWidth={1.5} />
        ))}
      </svg>
      <figcaption className="mt-1 text-[11.5px] font-semibold text-muted">{t('app:ai.explain.radarTitle')}</figcaption>
    </figure>
  );
}

const BAR_COLOR: Record<CriterionBreakdown['status'], string> = {
  strong: 'bg-ok',
  moderate: 'bg-brand',
  weak: 'bg-orange',
  penalty: 'bg-danger',
  neutral: 'bg-slate-400',
};

function Panel({ url, label, compact = false, open: controlledOpen, onOpenChange, hideTrigger = false }: {
  url: string; label?: string; compact?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [data, setData] = useState<Explain | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const fetchExplain = async () => {
    setBusy(true); setErr('');
    try {
      const res = await api<Explain>('GET', `${url}${url.includes('?') ? '&' : '?'}language=${i18n.language.slice(0, 2)}`);
      setData(res);
    } catch (e) {
      setErr(apiErrText(t, e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && !data && !busy) void fetchExplain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, url]);

  const handleOpen = () => {
    setOpen(true);
    if (!data && !busy) void fetchExplain();
  };

  const details = data?.details;
  const totalSkills = details ? details.skills.matched.length + details.skills.partial.length + details.skills.missing.length : 0;

  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          onClick={handleOpen}
          className={compact ? `${btnGhostSm} !h-8 !px-2.5 !text-[12px]` : btnGhostSm}
        >
          <Lightbulb size={compact ? 13 : 14} aria-hidden />
          <span>{t('app:ai.explain.button')}</span>
        </button>
      )}

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t('app:ai.explain.modalTitle')}
        subtitle={label}
        size="lg"
        footer={
          <button type="button" onClick={() => setOpen(false)} className={btnGhost}>{t('close')}</button>
        }
      >
        {busy && !data && (
          <div role="status" aria-label={t('app:ai.explain.loading')} className="space-y-3 py-6">
            <div className="flex items-center justify-center gap-2 text-[14px] font-semibold text-muted">
              <Loader2 className="animate-spin text-brand" size={18} aria-hidden />
              <span>{t('app:ai.explain.loading')}</span>
            </div>
            <div className="skeleton h-20" />
            <div className="grid gap-3 sm:grid-cols-2"><div className="skeleton h-40" /><div className="skeleton h-40" /></div>
          </div>
        )}

        {err && !busy && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-[13.5px] font-semibold text-danger-text">
            <span className="flex items-center gap-2"><AlertCircle size={17} aria-hidden />{err}</span>
            <button type="button" onClick={() => void fetchExplain()} className={btnGhostSm}>
              <RefreshCw size={13} aria-hidden />{t('app:ai.explain.retry')}
            </button>
          </div>
        )}

        {data && (
          <div className="space-y-5">
            {/* Header summary card */}
            <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-brand/20 bg-brand-50/50 p-4">
              {details && <MatchBadge percent={details.percent} size={62} />}
              <div className="min-w-0 flex-1">
                <AiNotice source={data.source} notice={data.notice} />
                <p className="text-[14px] font-semibold leading-6 text-navy">{data.explanation.summary}</p>
              </div>
            </div>

            {/* Visual breakdown: Radar chart + Per-criterion bars */}
            {details && (
              <section aria-label={t('app:ai.explain.breakdownTitle')} className="grid gap-4 md:grid-cols-[230px_1fr]">
                <CriteriaRadarChart criteria={details.criteria} />
                <div className="rounded-xl border border-line bg-white p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-navy">
                    <TrendingUp size={15} className="text-brand" aria-hidden />
                    {t('app:ai.explain.breakdownTitle')}
                  </h3>
                  <ul className="space-y-3">
                    {details.criteria.map((c) => (
                      <li key={c.key}>
                        <div className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                          <span className="font-bold text-navy">
                            {t(`app:ai.explain.criteria.${c.key}`)}
                            {c.weight > 0 && <span className="ml-1.5 font-normal text-muted">({t('app:ai.explain.weight', { w: c.weight })})</span>}
                          </span>
                          <span className="shrink-0 font-bold tabular-nums text-navy">
                            {c.key === 'gpa'
                              ? (c.status === 'penalty' ? t('app:ai.explain.gpaPenalty') : t('app:ai.explain.gpaOk'))
                              : `${c.score}% · ${c.points}/${c.maxPoints}`}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={c.score} aria-valuemin={0} aria-valuemax={100} aria-label={t(`app:ai.explain.criteria.${c.key}`)}>
                          <div className={`h-full rounded-full transition-all ${BAR_COLOR[c.status]}`} style={{ width: `${Math.max(4, Math.min(100, c.score))}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* Matched vs Partial vs Missing skills bar + separate lists */}
            {details && (
              <section aria-label={t('app:ai.explain.skillsBreakdown')} className="rounded-xl border border-line bg-white p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13px] font-extrabold uppercase tracking-wide text-navy">{t('app:ai.explain.skillsBreakdown')}</h3>
                  <span className="text-[12px] font-semibold text-muted">
                    {t('app:ai.explain.skillsRatio', { matched: details.skills.matched.length, partial: details.skills.partial.length, missing: details.skills.missing.length })}
                  </span>
                </div>

                {totalSkills > 0 && (
                  <div className="mb-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={t('app:ai.explain.skillsRatio', { matched: details.skills.matched.length, partial: details.skills.partial.length, missing: details.skills.missing.length })}>
                    {details.skills.matched.length > 0 && (
                      <div className="h-full bg-ok" style={{ width: `${(details.skills.matched.length / totalSkills) * 100}%` }} />
                    )}
                    {details.skills.partial.length > 0 && (
                      <div className="h-full bg-amber-400" style={{ width: `${(details.skills.partial.length / totalSkills) * 100}%` }} />
                    )}
                    {details.skills.missing.length > 0 && (
                      <div className="h-full bg-slate-300" style={{ width: `${(details.skills.missing.length / totalSkills) * 100}%` }} />
                    )}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold text-ok-text">{t('app:ai.explain.matchedSkills')}</p>
                    <SkillChips matched={details.skills.matched} compact emptyText={t('app:appl.noMatchedSkills')} />
                  </div>
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold text-amber-800">{t('app:ai.explain.partialSkills')}</p>
                    {details.skills.partial.length === 0 ? (
                      <p className="text-[12.5px] italic text-muted">{t('app:ai.explain.noPartialSkills')}</p>
                    ) : (
                      <ul className="flex flex-wrap gap-1.5">
                        {details.skills.partial.map((p) => (
                          <li key={p.skill} title={t('app:ai.explain.partialVia', { via: p.via })} className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300">
                            {p.skill} <span className="opacity-75">({p.via})</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold text-slate-700">{t('app:ai.explain.missingSkills')}</p>
                    <SkillChips missing={details.skills.missing} compact emptyText={t('app:appl.noMissingSkills')} />
                  </div>
                </div>
              </section>
            )}

            {/* What the student can learn */}
            {details && (
              <Accordion
                title={t('app:ai.explain.learnTitle')}
                badge={<span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-dark">{details.learningPlan.length}</span>}
                defaultOpen
              >
                {details.learningPlan.length === 0 ? (
                  <p className="flex items-center gap-2 text-[13px] font-medium text-ok-text">
                    <CheckCircle2 size={16} aria-hidden />
                    {t('app:ai.explain.learnEmpty')}
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {details.learningPlan.map((item) => (
                      <li key={item.skill} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-slate-50/70 px-3.5 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <BookOpen size={14} className="shrink-0 text-brand" aria-hidden />
                            <span className="text-[13.5px] font-bold text-navy">{item.skill}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${item.priority === 'high' ? 'bg-orange-50 text-orange-dark ring-1 ring-orange/30' : 'bg-brand-50 text-brand-dark ring-1 ring-brand/20'}`}>
                              {t(`app:ai.explain.priority.${item.priority}`)}
                            </span>
                          </div>
                          <p className="mt-1 text-[12.5px] text-muted">
                            {item.reasonKind === 'partial_skill'
                              ? t('app:ai.explain.reasonPartial', { skill: item.skill, via: item.via ?? '' })
                              : t('app:ai.explain.reasonMissing', { skill: item.skill })}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11.5px] font-semibold text-navy ring-1 ring-line">
                          {t(`app:ai.explain.resource.${item.resourceType}`)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Accordion>
            )}

            {/* Employer notes: strengths & risks + next steps */}
            {details && (details.notes.strengths.length > 0 || details.notes.risks.length > 0 || data.explanation.nextSteps.length > 0) && (
              <Accordion title={t('app:ai.explain.notesTitle')} defaultOpen={false}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-ok-text">{t('app:ai.explain.strengths')}</p>
                    {details.notes.strengths.length === 0 ? (
                      <p className="text-[12.5px] italic text-muted">{t('app:ai.explain.noStrengths')}</p>
                    ) : (
                      <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink">
                        {details.notes.strengths.map((n, i) => <li key={i}>{t(`app:ai.explain.note.${n.key}`, n.params)}</li>)}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-orange-dark">{t('app:ai.explain.risks')}</p>
                    {details.notes.risks.length === 0 ? (
                      <p className="text-[12.5px] italic text-muted">{t('app:ai.explain.noRisks')}</p>
                    ) : (
                      <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink">
                        {details.notes.risks.map((n, i) => <li key={i}>{t(`app:ai.explain.note.${n.key}`, n.params)}</li>)}
                      </ul>
                    )}
                  </div>
                </div>
                {data.explanation.nextSteps.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-navy">
                      <Sparkles size={13} className="text-brand" aria-hidden />
                      {t('app:ai.explain.next')}
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink">
                      {data.explanation.nextSteps.map((x, i) => <li key={i}>{x}</li>)}
                    </ul>
                  </div>
                )}
              </Accordion>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

/** "Why this match?" in plain language + charts + learning plan (student: /match-explain/:vacancyId, employer: /candidate-explain/:applicationId). */
export const ExplainPanel = ({ url, collapsible = false, label, compact = false, open, onOpenChange, hideTrigger = false }: {
  url: string; collapsible?: boolean; label?: string; compact?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean;
}) => (
  <AiGate compact collapsible={collapsible}><Panel url={url} label={label} compact={compact} open={open} onOpenChange={onOpenChange} hideTrigger={hideTrigger} /></AiGate>
);
