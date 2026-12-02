import { beforeEach, describe, expect, it } from 'vitest';
import { Client, makeEmployer, makeStudent, resetDb, sql, vacancyPayload } from './helpers';

const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

beforeEach(async () => { await resetDb(); });

async function put(c: Client, bytes: Uint8Array, type = 'image/png') {
  return c.raw('PUT', '/api/company-logo', { body: new Blob([bytes as unknown as BlobPart]), headers: { 'content-type': type, 'x-csrf-token': await c.ensureCsrf() } });
}

describe('company logo', () => {
  it('uploads, serves publicly, is versioned in profiles/vacancies and can be removed', async () => {
    const emp = await makeEmployer();
    const up = await put(emp.client, PNG);
    expect(up.status).toBe(200);
    expect(up.body.updatedAt).toBeTruthy();

    const profile = await emp.client.get('/api/profile');
    expect(profile.body.logoUpdatedAt).toBe(up.body.updatedAt);

    const created = await emp.client.post('/api/vacancies', vacancyPayload({ title: 'Logo test intern' }));
    const published = await emp.client.post(`/api/vacancies/${created.body.vacancy.id}/publish`);
    expect(published.body.vacancy.company.logoUpdatedAt).toBe(up.body.updatedAt);

    const anon = new Client();
    const img = await anon.raw('GET', `/api/company-logo/${emp.id}`);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/png');
    expect(img.headers.get('x-content-type-options')).toBe('nosniff');
    expect(img.headers.get('content-security-policy')).toContain("default-src 'none'");

    const company = await anon.get(`/api/public/companies/${emp.id}`);
    expect(company.body.company.logoUpdatedAt).toBe(up.body.updatedAt);

    expect((await emp.client.delete('/api/company-logo')).status).toBe(200);
    expect((await anon.raw('GET', `/api/company-logo/${emp.id}`)).status).toBe(404);
    expect((await emp.client.get('/api/profile')).body.logoUpdatedAt).toBeNull();
  });

  it('sniffs the real type, enforces the size cap and role checks', async () => {
    const emp = await makeEmployer();
    const gif = new TextEncoder().encode('GIF89a not really an image');
    const bad = await put(emp.client, gif, 'image/png');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('LOGO_TYPE_INVALID');

    const tooLarge = new Uint8Array(300 * 1024 + 1);
    tooLarge.set(PNG, 0);
    const big = await put(emp.client, tooLarge);
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('LOGO_TOO_LARGE');

    const student = await makeStudent();
    expect((await put(student.client, PNG)).status).toBe(403);
    expect((await put(new Client(), PNG)).status).toBe(401);
    expect((await new Client().raw('GET', '/api/company-logo/not-a-uuid')).status).toBe(404);
  });

  it('a new upload replaces the previous bytes and keeps one row', async () => {
    const emp = await makeEmployer();
    await put(emp.client, PNG);
    const second = new Uint8Array(PNG.length);
    second.set(PNG);
    second[PNG.length - 1] = 0x00;
    expect((await put(emp.client, second)).status).toBe(200);
    expect(await sql('SELECT 1 FROM company_logos WHERE company_id = $1', [emp.id])).toHaveLength(1);
  });
});
