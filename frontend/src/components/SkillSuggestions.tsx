import { Plus } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { skillKey, validateTag } from '@sdu/shared';
import { useApi } from '../lib/useApi';

/**
 * Clickable skill chips under a skills TagInput. One component for the employer's "Required skills" (by industry) and the
 * student's "Skills" (by Internship interest), both backed by the same `skills` vocabulary, so names match exactly.
 * Already added skills are hidden; changing the industry/interest only changes the suggestions, never the chosen skills.
 * When the limit is reached the chips are disabled. "Other" or nothing selected → the general set of popular skills.
 */
export function SkillSuggestions({ by, value, max, onAdd, title }: {
  by: { industry: string } | { interest: string };
  value: string[]; max: number; onAdd: (next: string[]) => void;
  /** heading for a specific industry/interest; the general set always uses "Popular skills" */
  title: string;
}) {
  const { t } = useTranslation();
  const [param, key] = 'industry' in by ? ['industry', by.industry] : ['interest', by.interest];
  const { data } = useApi<{ industry?: string; interest?: string; skills: string[] }>(`/api/profile/skills/suggested?${param}=${encodeURIComponent(key)}`);
  // the form re-renders after a short delay: two quick clicks must both land, so additions build on the latest list, not on this render's props
  const latest = useRef(value);
  latest.current = value;
  if (!data || data.skills.length === 0) return null;
  const general = (data.industry ?? data.interest) === 'general';
  const heading = general ? t('app:form.suggestedGeneral') : title;
  const have = new Set(value.map(skillKey));
  const list = data.skills.filter((s) => !have.has(skillKey(s)));
  const full = value.length >= max;
  const add = (name: string) => {
    const r = validateTag(name);
    const cur = latest.current;
    if (!r.ok || cur.length >= max || cur.some((x) => skillKey(x) === skillKey(r.value))) return;
    latest.current = [...cur, r.value];
    onAdd(latest.current);
  };
  return (
    <div className="mb-2" data-testid="skill-suggestions">
      <p className="mb-1 text-[12px] font-bold text-navy">{heading}</p>
      {list.length === 0 ? <p className="text-[12px] text-muted">{t('app:form.suggestedAllAdded')}</p> : (
        <ul className="flex flex-wrap gap-1.5" aria-label={heading}>
          {list.map((s) => (
            <li key={s}>
              <button type="button" disabled={full} onClick={() => add(s)} aria-label={t('app:form.suggestAdd', { name: s })}
                className="flex items-center gap-1 rounded-full border border-dashed border-brand/50 bg-white py-0.5 pl-1.5 pr-2.5 text-[12px] font-bold text-brand-dark transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50">
                <Plus size={11} aria-hidden />{s}
              </button>
            </li>
          ))}
        </ul>
      )}
      {full && list.length > 0 && <p className="mt-1 text-[11px] text-muted">{t('app:form.suggestedFull', { max })}</p>}
    </div>
  );
}
