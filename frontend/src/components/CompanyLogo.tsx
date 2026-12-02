import { Building2 } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Deterministic muted palette — a company keeps the same tile on every screen. */
const COLORS = [
  'bg-[#2f345c] text-white',
  'bg-[#3c5a99] text-white',
  'bg-[#7a4b2a] text-white',
  'bg-[#2f6b5a] text-white',
  'bg-[#6b3f63] text-white',
  'bg-[#4a5568] text-white',
];

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return '—';
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toLocaleUpperCase();
  return (Array.from(words[0])[0] + Array.from(words[1])[0]).toLocaleUpperCase();
}

export const companyLogoUrl = (id: string, updatedAt: string) => `/api/company-logo/${id}?v=${encodeURIComponent(updatedAt)}`;

/**
 * Real uploaded logo when the employer added one, otherwise a deterministic monogram.
 * The monogram is not a placeholder-only fallback: it keeps every card visually anchored even in demo data.
 */
export function CompanyLogo({ name, size = 'md', className = '', companyId, logoUpdatedAt }: {
  name: string; size?: 'sm' | 'md' | 'lg'; className?: string; companyId?: string; logoUpdatedAt?: string | null;
}) {
  const box = size === 'sm' ? 'h-9 w-9 text-[13px]' : size === 'lg' ? 'h-16 w-16 text-[20px]' : 'h-11 w-11 text-[15px]';
  const url = companyId && logoUpdatedAt ? companyLogoUrl(companyId, logoUpdatedAt) : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);

  if (url && !failed) {
    return (
      <img src={url} alt="" loading="lazy" decoding="async" aria-hidden onError={() => setFailed(true)}
        className={`${box} shrink-0 rounded-xl bg-white object-contain ring-1 ring-line ${className}`} />
    );
  }
  if (!name.trim()) {
    return <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl bg-slate-100 text-muted ${box} ${className}`}><Building2 size={size === 'lg' ? 26 : 18} /></span>;
  }
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) % 997;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl font-extrabold tracking-tight ${box} ${COLORS[h % COLORS.length]} ${className}`}>
      {initials(name)}
    </span>
  );
}
