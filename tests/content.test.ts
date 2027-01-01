import { shiftOf } from '../src/daily/shift';
import { missionOf } from '../src/levels';
import { whereabouts } from '../src/ui/task';
import { sample } from './level-sample';
import { expect, test } from 'vitest';
import { awards, given } from '../src/awards';
import { missions } from '../src/cities';
import { holes } from '../src/daily/holes';
import { debriefOf } from '../src/debrief';
import { docs } from '../src/legal/docs';
import { DOCS } from '../src/legal/titles';
import { holesOf, missionsOf, skills } from '../src/skills';

const kinds = [...new Set([...missions.flatMap(holesOf), ...holes.map((h) => h.weakness.cwe)])];

test('no two missions share an address', () => {
  expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
});

test('every kind of hole belongs to one group and has a debrief', () => {
  for (const cwe of kinds) {
    expect(skills.filter((s) => s.cwe.includes(cwe)).map((s) => s.id), `CWE-${cwe}`).toHaveLength(1);
    const note = debriefOf(cwe)!;
    expect(note, `CWE-${cwe}`).toBeDefined();
    expect(note.bad).not.toBe(note.good);
    expect(note.read.length).toBeGreaterThan(0);
    for (const [, url] of note.read) expect(new URL(url).host).toMatch(/^(portswigger\.net|(cheatsheetseries|community)\.owasp\.org)$/);
  }
  for (const s of skills) expect(missionsOf(s).length, s.id).toBeGreaterThan(1);
});

test('every mission can say where it is, those without a town too', () => {
  for (const m of missions) expect(typeof (whereabouts(m) ?? '')).toBe('string');
  expect(missions.filter((m) => whereabouts(m)).length).toBeGreaterThan(5);
  expect(whereabouts(shiftOf(20820))).toBeNull();
  expect(whereabouts(missionOf(sample, 'abcdefghijkl'))).toBeNull();
});

test('awards: none for nothing, each can be had, and a given one stays', () => {
  const none = { proofs: {}, days: [], sprint: null, guests: 0, visits: 0, weeks: 0, pure: 0 };
  expect(given(none, {}, 1)).toEqual({});
  expect(new Set(awards.map((a) => a.id)).size).toBe(awards.length);
  const all = Object.fromEntries(missions.map((m) => [m.id, { solved: true, fixed: true, alone: true, hints: 0, quiet: 10, tools: ['light', 'sign', 'radio', 'bridge', 'power', 'truck', 'garage'] as const, ways: Object.fromEntries((m.ways ?? []).map((w) => [w.id, { hints: 0, done: true }])) }]));
  const best = { proofs: all as never, days: Array.from({ length: 30 }, (_, i) => 20000 - i), sprint: 200, guests: 10, visits: 5, weeks: 5, pure: 1 };
  const got = given(best, {}, 7);
  expect(Object.keys(got).sort()).toEqual(awards.map((a) => a.id).sort());
  expect(given(none, { first: 3 }, 9)).toEqual({ first: 3 });
  expect(given(best, { first: 3 }, 9).first).toBe(3);
});

test('documents: both languages say as much, and the things the law asks for are there', () => {
  for (const id of DOCS) for (const [head, ...rest] of docs[id].parts) for (const x of [head, ...rest]) expect(!!x.en && !!x.ru && /[а-яё]/i.test(x.ru) && !/[а-яё]/i.test(x.en), x.en).toBe(true);
  const ru = (id: keyof typeof docs) => docs[id].parts.flat().map((x) => x.ru).join(' ');
  for (const word of ['оператор', 'Германия', 'Роскомнадзор', 'отзыв']) expect(ru('privacy')).toContain(word);
  for (const word of ['оператор', 'Какие данные', 'Для чего', 'отзову']) expect(ru('consent')).toContain(word);
});

test('every version has its section in the changelog, the current one on top', async () => {
  const { readFileSync } = await import('node:fs');
  const first = /^## (\S+)/m.exec(readFileSync('CHANGELOG.md', 'utf8'))?.[1];
  expect(first).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version);
});
