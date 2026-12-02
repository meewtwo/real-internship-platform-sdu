import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { INTEREST_KEYS, skillKey } from '@sdu/shared';
import { Client, makeEmployer, makeStudent, resetDb, sql } from './helpers';

// resetDb() wipes `skills`, which cascades to industry_skills / interest_skills: re-run the data parts of migrations 0004 and 0009
const dataPart = (file: string, marker: string) => readFileSync(fileURLToPath(new URL(`../../database/d1/${file}`, import.meta.url)), 'utf8')
  .split(marker)[1].split(/;\s*\n/).map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);
const SEED = [
  ...dataPart('0004_industry_skills.sql', 'CREATE INDEX industry_skills_order_idx ON industry_skills (industry_key, sort_order);'),
  ...dataPart('0009_interest_skills.sql', 'CREATE INDEX interest_skills_order_idx ON interest_skills (interest_key, sort_order);'),
];

beforeEach(async () => {
  await resetDb();
  for (const stmt of SEED) await sql(stmt);
});

describe('Student profile: skills suggested for the Internship interest', () => {
  it('returns relevant skills per interest, in order', async () => {
    const { client } = await makeStudent();
    const data = (await client.get('/api/profile/skills/suggested?interest=data_ai')).body;
    expect(data.interest).toBe('data_ai');
    expect(data.skills.slice(0, 2)).toEqual(['Python', 'SQL']);
    expect(data.skills).toEqual(expect.arrayContaining(['Pandas', 'Machine Learning', 'Excel', 'Data Visualization']));
    const sec = (await client.get('/api/profile/skills/suggested?interest=cybersecurity')).body.skills;
    expect(sec).toEqual(expect.arrayContaining(['Cybersecurity', 'Network Security', 'Penetration Testing', 'Linux']));
  });

  it('"Other" and no interest get the same general set as the vacancy form', async () => {
    const { client } = await makeStudent();
    const general = (await client.get('/api/profile/skills/suggested?industry=other')).body.skills;
    for (const q of ['other', '']) {
      const r = (await client.get(`/api/profile/skills/suggested?interest=${q}`)).body;
      expect(r.interest).toBe('general');
      expect(r.skills).toEqual(general);
    }
  });

  it('every interest has 8–15 unique suggestions from the shared skills vocabulary', async () => {
    const { client } = await makeStudent();
    for (const k of INTEREST_KEYS.filter((x) => x !== 'other')) {
      const skills = (await client.get(`/api/profile/skills/suggested?interest=${k}`)).body.skills as string[];
      expect(skills.length, k).toBeGreaterThanOrEqual(8);
      expect(skills.length, k).toBeLessThanOrEqual(15);
      expect(new Set(skills.map(skillKey)).size, k).toBe(skills.length);
      const vocab = await sql<{ name: string }>('SELECT name FROM skills WHERE name_key IN (SELECT value FROM json_each($1))', [JSON.stringify(skills.map(skillKey))]);
      expect(vocab.map((r) => r.name).sort(), k).toEqual([...skills].sort());
    }
  });

  it('a skill suggested to students is spelled exactly like the same skill suggested to employers', async () => {
    const { client } = await makeEmployer();
    const emp = new Map(((await client.get('/api/profile/skills/suggested?industry=it_software')).body.skills as string[]).map((s) => [skillKey(s), s]));
    const stu = (await client.get('/api/profile/skills/suggested?interest=software_development')).body.skills as string[];
    for (const s of stu) if (emp.has(skillKey(s))) expect(emp.get(skillKey(s))).toBe(s);
  });

  it('rejects unknown interests and anonymous callers', async () => {
    const { client } = await makeStudent();
    expect((await client.get('/api/profile/skills/suggested?interest=space')).status).toBe(400);
    expect((await new Client().get('/api/profile/skills/suggested?interest=data_ai')).status).toBe(401);
  });
});
