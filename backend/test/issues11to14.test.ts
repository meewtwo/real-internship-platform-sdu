import { beforeEach, describe, expect, it } from 'vitest';
import { Client, makeAdmin, makeEmployer, makeStudent, resetDb, seedSkills, setProfile, sql, vacancyPayload } from './helpers';

beforeEach(async () => {
  await resetDb();
  await seedSkills('Python', 'SQL', 'Docker', 'React', 'TypeScript');
});

describe('Admin vacancies (Issue 13)', () => {
  it('lists all vacancies across all companies & statuses (including drafts of pending/rejected companies and expired), filters, searches, sorts, and enforces admin-only access', async () => {
    const admin = await makeAdmin();
    const student = await makeStudent();
    const approvedEmp = await makeEmployer();
    const pendingEmp = await makeEmployer({ active: false });
    const rejectedEmp = await makeEmployer({ active: false });
    expect((await admin.post(`/api/admin/employers/${rejectedEmp.id}/reject`, { reason: 'Incomplete' })).status).toBe(200);

    const futureDate = (days: number) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

    // 1. Published active vacancy (with 1 applicant)
    const vPubRes = await approvedEmp.client.post('/api/vacancies', vacancyPayload({
      title: 'Backend Python Intern', kind: 'internship', workFormat: 'hybrid', industry: 'it_software', city: 'almaty',
      salaryMin: 200000, salaryMax: 350000, deadline: futureDate(30), requiredSkills: ['Python', 'SQL'],
    }));
    expect(vPubRes.status).toBe(201);
    const vPub = vPubRes.body.vacancy;
    expect((await approvedEmp.client.post(`/api/vacancies/${vPub.id}/publish`)).status).toBe(200);
    expect((await student.client.post(`/api/vacancies/${vPub.id}/apply`, {})).status).toBe(201);

    // 2. Expired published vacancy (deadline in the past)
    const vExp = (await approvedEmp.client.post('/api/vacancies', vacancyPayload({
      title: 'Data Аналитик Стажёр', kind: 'part_time', workFormat: 'remote', industry: 'it_software', city: 'almaty',
      salaryMin: 150000, salaryMax: 250000, deadline: futureDate(45), requiredSkills: ['SQL'],
    }))).body.vacancy;
    expect((await approvedEmp.client.post(`/api/vacancies/${vExp.id}/publish`)).status).toBe(200);
    await sql(`UPDATE vacancies SET deadline = '2020-01-01' WHERE id = $1`, [vExp.id]);

    // 3. Closed vacancy
    const vClosed = (await approvedEmp.client.post('/api/vacancies', vacancyPayload({
      title: 'Frontend React Dev', kind: 'full_time', workFormat: 'onsite', industry: 'it_software', city: 'astana',
      salaryMin: 500000, salaryMax: 700000, deadline: null, requiredSkills: ['React'],
    }))).body.vacancy;
    expect((await approvedEmp.client.post(`/api/vacancies/${vClosed.id}/publish`)).status).toBe(200);
    expect((await approvedEmp.client.post(`/api/vacancies/${vClosed.id}/close`)).status).toBe(200);

    // 4. Draft of a pending company
    const vPendingDraft = (await pendingEmp.client.post('/api/vacancies', vacancyPayload({
      title: 'Finance Analyst Draft', kind: 'internship', workFormat: 'onsite', industry: 'finance_banking', city: 'astana',
      salaryMin: null, salaryMax: null, deadline: null, requiredSkills: ['SQL'],
    }))).body.vacancy;

    // 5. Draft of a rejected company
    const vRejectedDraft = (await rejectedEmp.client.post('/api/vacancies', vacancyPayload({
      title: 'Telecom Engineer Draft', kind: 'full_time', workFormat: 'hybrid', industry: 'telecom', city: 'shymkent',
      salaryMin: 400000, salaryMax: 450000, deadline: futureDate(60), requiredSkills: ['Docker'],
    }))).body.vacancy;

    // Non-admins cannot call the endpoint
    expect((await new Client().get('/api/admin/vacancies')).status).toBe(401);
    expect((await student.client.get('/api/admin/vacancies')).status).toBe(403);
    expect((await approvedEmp.client.get('/api/admin/vacancies')).status).toBe(403);

    // Admin sees all 5 vacancies with exact per-status counts
    const all = await admin.get('/api/admin/vacancies');
    expect(all.status).toBe(200);
    expect(all.body.counts).toEqual({ all: 5, published: 1, draft: 2, closed: 1, expired: 1 });
    expect(all.body.total).toBe(5);
    expect(all.body.companies.length).toBeGreaterThanOrEqual(3);

    // Drafts of pending & rejected companies are visible with their company reviewStatus
    const drafts = await admin.get('/api/admin/vacancies?status=draft');
    expect(drafts.body.vacancies.map((v: any) => v.id)).toEqual(expect.arrayContaining([vPendingDraft.id, vRejectedDraft.id]));
    const byId = new Map<string, any>(drafts.body.vacancies.map((v: any) => [v.id, v]));
    expect(byId.get(vPendingDraft.id).company.reviewStatus).toBe('pending');
    expect(byId.get(vRejectedDraft.id).company.reviewStatus).toBe('rejected');

    // Expired tab returns only the expired vacancy
    const exp = await admin.get('/api/admin/vacancies?status=expired');
    expect(exp.body.vacancies.map((v: any) => v.id)).toEqual([vExp.id]);

    // Cyrillic partial search works & updates counts
    const cyr = await admin.get(`/api/admin/vacancies?q=${encodeURIComponent('аналит')}`);
    expect(cyr.body.counts).toEqual({ all: 1, published: 0, draft: 0, closed: 0, expired: 1 });
    expect(cyr.body.vacancies[0].id).toBe(vExp.id);

    // Structured filters: company, companyStatus, applicants, salaryFrom
    const byCo = await admin.get(`/api/admin/vacancies?company=${pendingEmp.id}`);
    expect(byCo.body.vacancies.map((v: any) => v.id)).toEqual([vPendingDraft.id]);

    const byCoStatus = await admin.get('/api/admin/vacancies?companyStatus=rejected');
    expect(byCoStatus.body.vacancies.map((v: any) => v.id)).toEqual([vRejectedDraft.id]);

    const withApps = await admin.get('/api/admin/vacancies?applicants=with');
    expect(withApps.body.vacancies.map((v: any) => v.id)).toEqual([vPub.id]);

    const highSal = await admin.get('/api/admin/vacancies?salaryFrom=500000');
    expect(highSal.body.vacancies.map((v: any) => v.id)).toEqual([vClosed.id]);

    // Sort by applicants puts vPub first
    const byAppSort = await admin.get('/api/admin/vacancies?sort=applicants');
    expect(byAppSort.body.vacancies[0].id).toBe(vPub.id);
  });
});

describe('Résumé Builder apply-skills to profile', () => {
  it('merges skill groups (group names + items) into student profile without duplicates or modifying the résumé', async () => {
    const s1 = await makeStudent();
    const s2 = await makeStudent();
    await setProfile(s1.client, { skills: ['Python'] });

    const created = await s1.client.post('/api/resume-docs', { title: 'SWE CV', from: 'blank' });
    expect(created.status).toBe(201);
    const doc = created.body.doc;

    const updated = await s1.client.put(`/api/resume-docs/${doc.id}`, {
      baseVersion: doc.version,
      data: {
        ...doc.data,
        skills: [
          { group: 'Backend', items: ['Python', 'SQL', 'Docker'] },
          { group: 'Frontend', items: ['React', 'sql'] },
        ],
      },
    });
    expect(updated.status).toBe(200);
    const savedVersion = updated.body.doc.version;

    // Apply skills from the open résumé
    const res = await s1.client.post(`/api/resume-docs/${doc.id}/apply-skills`, {});
    expect(res.status).toBe(200);
    expect(res.body.added).toEqual(['Backend', 'SQL', 'Docker', 'Frontend', 'React']);

    // Profile keeps existing Python and adds missing skills without duplicates
    const prof = await s1.client.get('/api/profile');
    expect(prof.body.profile.skills).toEqual(expect.arrayContaining(['Python', 'Backend', 'SQL', 'Docker', 'Frontend', 'React']));
    expect(prof.body.profile.skills).toHaveLength(6);

    // Repeating reports nothing new to add
    const repeat = await s1.client.post(`/api/resume-docs/${doc.id}/apply-skills`, {});
    expect(repeat.status).toBe(200);
    expect(repeat.body.added).toEqual([]);

    // Résumé document was NOT modified
    const afterDoc = await s1.client.get(`/api/resume-docs/${doc.id}`);
    expect(afterDoc.body.doc.version).toBe(savedVersion);

    // Another student cannot call apply-skills on s1's résumé
    expect((await s2.client.post(`/api/resume-docs/${doc.id}/apply-skills`, {})).status).toBe(404);
  });
});
