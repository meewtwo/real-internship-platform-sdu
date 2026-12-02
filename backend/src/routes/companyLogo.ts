import { Hono } from 'hono';
import { requireAuth } from '../lib/guard';
import { apiError, UUID_RE, type AppEnv } from '../lib/http';
import { rateLimit } from '../lib/ratelimit';
import { iso } from '../lib/sql';
import { sniffImage } from './avatar';

export const MAX_LOGO_BYTES = 300 * 1024;

/**
 * Employer-uploaded company logo. Public GET so vacancy cards and the public company page can show it,
 * upload/delete only for the employer who owns the company. Bytes are sniffed — the declared type is not trusted.
 */
export const companyLogo = new Hono<AppEnv>();

companyLogo.get('/:id', async (c) => {
  const id = c.req.param('id');
  if (!UUID_RE.test(id)) return apiError(c, 404, 'NOT_FOUND');
  const { rows } = await c.var.db.query<{ mime: string; content: Uint8Array }>('SELECT mime, content FROM company_logos WHERE company_id = $1', [id]);
  if (!rows[0]) return apiError(c, 404, 'NOT_FOUND');
  return new Response(rows[0].content as BodyInit, {
    headers: {
      'content-type': rows[0].mime,
      'cache-control': 'public, max-age=86400',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});

companyLogo.put('/', requireAuth('employer'), async (c) => {
  const a = c.var.auth!;
  const rl = await rateLimit(c.var.db, c.env, `logo:${a.user.id}`, 20, 3600);
  if (!rl.allowed) return apiError(c, 429, 'RATE_LIMITED', { retryAfter: rl.retryAfter });
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.length > MAX_LOGO_BYTES) return apiError(c, 413, 'LOGO_TOO_LARGE');
  const mime = sniffImage(bytes);
  if (!mime) return apiError(c, 400, 'LOGO_TYPE_INVALID');
  const at = iso();
  await c.var.db.query(
    `INSERT INTO company_logos (company_id, mime, content, updated_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (company_id) DO UPDATE SET mime = $2, content = $3, updated_at = $4`, [a.user.id, mime, bytes, at]);
  return c.json({ updatedAt: at });
});

companyLogo.delete('/', requireAuth('employer'), async (c) => {
  await c.var.db.query('DELETE FROM company_logos WHERE company_id = $1', [c.var.auth!.user.id]);
  return c.json({ ok: true });
});
