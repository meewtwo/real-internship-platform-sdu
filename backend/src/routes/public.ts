import { Hono } from 'hono';
import { parseSearchQuery } from '@sdu/shared';
import { clientIp, apiError, UUID_RE, type AppEnv } from '../lib/http';
import { rateLimit } from '../lib/ratelimit';
import { STUDENT_VISIBLE, toVacancyDto, VACANCY_SELECT, type VacancyRow } from '../services/matching';

/** Public (no login) data for the landing page: latest vacancies and headline numbers. No personal data. */
export const publicApi = new Hono<AppEnv>();
publicApi.get('/home', async (c) => {
  const rl = await rateLimit(c.var.db, c.env, `pub:${clientIp(c)}`, 120, 60);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const { rows } = await c.var.db.query<VacancyRow>(`${VACANCY_SELECT} WHERE ${STUDENT_VISIBLE} ORDER BY v.published_at DESC LIMIT 9`);
  const n = (await c.var.db.query<{ v: number; e: number; s: number }>(
    `SELECT (SELECT count(*) FROM vacancies v JOIN employer_profiles ep ON ep.user_id = v.employer_id WHERE ${STUDENT_VISIBLE}) AS v, (SELECT count(*) FROM users WHERE role = 'employer' AND status = 'active') AS e, (SELECT count(*) FROM users WHERE role = 'student' AND status = 'active') AS s`)).rows[0];
  return c.json({ vacancies: rows.map((r) => ({ ...toVacancyDto(r), description: r.description.slice(0, 220) })), stats: { vacancies: n.v, employers: n.e, students: n.s } });
});

/**
 * Public vacancy search — the same filters as the signed-in search, but only published vacancies of approved companies.
 * This is what makes vacancies indexable and shareable: a student can open the link without an account.
 */
publicApi.get('/vacancies', async (c) => {
  const rl = await rateLimit(c.var.db, c.env, `pubvac:${clientIp(c)}`, 120, 60);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const p = parseSearchQuery(c.req.query());
  if (!p.ok) return apiError(c, 400, 'SEARCH_INVALID');
  const f = p.value;
  const esc = (s: string) => s.replace(/[\\%_]/g, (m) => '\\' + m);
  const params: unknown[] = [];
  const where = [STUDENT_VISIBLE];
  const add = (sql: string, val: unknown) => { params.push(val); where.push(sql.replace('$#', `$${params.length}`)); };
  if (f.q) {
    params.push(`%${esc(f.q.toLocaleLowerCase())}%`);
    const i = params.length;
    where.push(`(v.title_lc LIKE $${i} ESCAPE '\\' OR v.description_lc LIKE $${i} ESCAPE '\\' OR ep.company_lc LIKE $${i} ESCAPE '\\' OR EXISTS (SELECT 1 FROM vacancy_skills vs JOIN skills s ON s.id = vs.skill_id WHERE vs.vacancy_id = v.id AND s.name_key LIKE $${i} ESCAPE '\\'))`);
  }
  if (f.industry) add('v.industry_key = $#', f.industry);
  if (f.kind) add('v.kind = $#', f.kind);
  if (f.format) add('v.work_format = $#', f.format);
  if (f.city) add('v.city_key = $#', f.city);
  if (f.salaryFrom) add('COALESCE(v.salary_max, v.salary_min) >= $#', f.salaryFrom);
  if (f.withSalary) where.push('(v.salary_min IS NOT NULL OR v.salary_max IS NOT NULL)');
  const { rows } = await c.var.db.query<VacancyRow>(`${VACANCY_SELECT} WHERE ${where.join(' AND ')} ORDER BY v.published_at DESC LIMIT 500`, params);
  let items = rows;
  if (f.sort === 'salary') items = [...items].sort((a, b) => (b.salary_max ?? b.salary_min ?? -1) - (a.salary_max ?? a.salary_min ?? -1));
  const total = items.length;
  items = items.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);
  return c.json({
    total, page: f.page, pageSize: f.pageSize,
    items: items.map((r) => ({ ...toVacancyDto(r), description: r.description.slice(0, 220), match: null, applied: false, favorite: false })),
  });
});

/** One public vacancy: full text, company and a few similar published vacancies. No match data (there is no student yet). */
publicApi.get('/vacancies/:id', async (c) => {
  const rl = await rateLimit(c.var.db, c.env, `pubvac1:${clientIp(c)}`, 240, 60);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const id = c.req.param('id');
  if (!UUID_RE.test(id)) return apiError(c, 404, 'NOT_FOUND');
  const v = (await c.var.db.query<VacancyRow>(`${VACANCY_SELECT} WHERE v.id = $1 AND ${STUDENT_VISIBLE}`, [id])).rows[0];
  if (!v) return apiError(c, 404, 'NOT_FOUND');
  const similar = (await c.var.db.query<VacancyRow>(
    `${VACANCY_SELECT} WHERE ${STUDENT_VISIBLE} AND v.id <> $1 ORDER BY (v.industry_key = $2) DESC, v.published_at DESC LIMIT 3`, [id, v.industry_key])).rows;
  return c.json({ vacancy: toVacancyDto(v), similar: similar.map((r) => ({ ...toVacancyDto(r), description: r.description.slice(0, 180) })) });
});

/** Public company page: approved companies only, with their open vacancies. */
publicApi.get('/companies/:id', async (c) => {
  const rl = await rateLimit(c.var.db, c.env, `pubco:${clientIp(c)}`, 120, 60);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const id = c.req.param('id');
  if (!UUID_RE.test(id)) return apiError(c, 404, 'NOT_FOUND');
  const co = (await c.var.db.query<{ company_name: string; website: string | null; industry_key: string; industry_other: string | null; size_key: string; city_key: string; city_other: string | null; logo_updated_at: string | null }>(
    `SELECT ep.company_name, ep.website, ep.industry_key, ep.industry_other, ep.size_key, ep.city_key, ep.city_other,
            (SELECT updated_at FROM company_logos cl WHERE cl.company_id = ep.user_id) AS logo_updated_at
     FROM employer_profiles ep WHERE ep.user_id = $1 AND ep.review_status = 'approved'`, [id])).rows[0];
  if (!co) return apiError(c, 404, 'NOT_FOUND');
  const { rows } = await c.var.db.query<VacancyRow>(`${VACANCY_SELECT} WHERE ${STUDENT_VISIBLE} AND v.employer_id = $1 ORDER BY v.published_at DESC LIMIT 100`, [id]);
  return c.json({
    company: { id, name: co.company_name, website: co.website, industry: co.industry_key, industryOther: co.industry_other, size: co.size_key, city: co.city_key, cityOther: co.city_other, logoUpdatedAt: co.logo_updated_at },
    vacancies: rows.map((r) => ({ ...toVacancyDto(r), description: r.description.slice(0, 200), match: null })),
  });
});

/** A résumé its owner chose to share: unauthenticated, unlisted (random slug), not indexable. Contact details are hidden unless the owner opted in. */
publicApi.get('/resume/:slug', async (c) => {
  const rl = await rateLimit(c.var.db, c.env, `pubres:${clientIp(c)}`, 60, 60);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const slug = c.req.param('slug');
  c.header('X-Robots-Tag', 'noindex, nofollow, noarchive');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(slug)) return apiError(c, 404, 'NOT_FOUND');
  const r = (await c.var.db.query<{ title: string; template: string; language: string; data: Record<string, any>; public_contact: boolean; updated_at: string }>(
    'SELECT title, template, language, data, public_contact, updated_at FROM resume_docs WHERE public_slug = $1', [slug])).rows[0];
  if (!r) return apiError(c, 404, 'NOT_FOUND');
  const data = { ...r.data, personal: { ...r.data.personal, ...(r.public_contact ? {} : { email: '', phone: '' }) } };
  return c.json({ resume: { title: r.title, template: r.template, language: r.language, data, updatedAt: r.updated_at } });
});

/** Public runtime config for the SPA (nothing secret): whether to show the captcha and with which site key. */
publicApi.get('/config', (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SECRET && c.env.TURNSTILE_SITEKEY ? c.env.TURNSTILE_SITEKEY : null }));
