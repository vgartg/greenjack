import { describe, expect, test } from 'vitest';
import { isRecent, mondayOf, thisWeek, weekId, weekOf } from '../src/daily/days';
import { holes } from '../src/daily/holes';
import { locks } from '../src/daily/locks';
import { weeklyOf } from '../src/daily/weekly';
import { Game } from '../src/game';
import { run } from '../src/shell/shell';
import { replay } from '../src/trace';
import { CODE, RUNNABLE } from '../src/ui/dom';
import { drive } from './bot';

const FIRST = 2974;
const weeks = Array.from({ length: 208 }, (_, i) => FIRST + i);
const codes = (s: string) => s.split(CODE).filter((_, i) => i % 2).filter((c) => RUNNABLE.test(c));
const play = (week: number) => new Game(weeklyOf(week), weeklyOf(week).site!);
const type = (g: Game, code: string) => run(g, code.startsWith('http:') ? `curl "${code}"` : code);
const obey = (g: Game, lang: 'en' | 'ru' = 'en') => g.mission.hints.forEach((x) => codes(x[lang]).forEach((c) => type(g, c)));

test('weeks begin on Monday', () => {
  for (const week of weeks) {
    expect(new Date(mondayOf(week) * 86400000).getUTCDay()).toBe(1);
    expect([weekOf(mondayOf(week) - 1), weekOf(mondayOf(week)), weekOf(mondayOf(week) + 6)]).toEqual([week - 1, week, week]);
  }
  expect(isRecent(weekId(thisWeek()))).toBe(true);
  expect(isRecent(weekId(thisWeek() - 9))).toBe(false);
});

test('four years of weeks: every lock and every hole takes part, texts match', () => {
  for (const week of weeks) {
    const m = weeklyOf(week);
    expect(m.hints.length).toBeGreaterThanOrEqual(6);
    expect(m.fix!.options.filter((o) => o.ok)).toHaveLength(1);
    for (const x of [m.title, m.brief, m.lesson, ...m.known, ...m.hints]) expect(codes(x.en)).toEqual(codes(x.ru));
    for (const p of m.chase!.patrols) expect([m.route[0], m.route.at(-1)]).not.toContain(p.gate);
  }
  expect(new Set(weeks.map((w) => weeklyOf(w).chain![0].cwe)).size).toBe(locks.length);
  expect(new Set(weeks.map((w) => weeklyOf(w).chain![1].cwe)).size).toBe(holes.length);
});

describe.each(['en', 'ru'] as const)('hints, %s', (lang) => {
  test('lead to the lights, and only the last one does', () => {
    for (const week of weeks) {
      const g = play(week);
      const { hints } = g.mission;
      hints.forEach((x, i) => {
        expect(g.access, `${week}: open before hint ${i + 1}`).toBe(false);
        for (const code of codes(x[lang])) type(g, code);
      });
      expect(g.access, `${week} ${g.mission.chain!.map((w) => w.name.en)}`).toBe(true);
    }
  });
});

test('without the pass the crew site stays shut', () => {
  for (const week of weeks) {
    const g = play(week);
    const last = codes(g.mission.hints.at(-1)!.en);
    last.forEach((c) => type(g, c));
    expect(g.access).toBe(false);
  }
});

test.each([0, 1, 2, 3])('the car gets away from the patrol, part %i', (part) => {
  const lost: string[] = [];
  for (const week of weeks.slice(part * 52, part * 52 + 52)) {
    // Like a player, who tries again a little later and a little differently.
    const won = [[0, 7], [4, 7], [9, 7], [15, 7], [22, 7], [0, 5], [6, 5], [0, 9], [6, 9], [12, 9]].some(([wait, lead]) => {
      const g = play(week);
      obey(g);
      for (let i = 0; i < (wait + 4) * 30; i++) g.world.step(1 / 30);
      if (drive(g, lead).state !== 'arrived') return false;
      expect(replay(g.mission, g.site, JSON.parse(JSON.stringify(g.trace.list)))?.won).toBe(true);
      return true;
    });
    if (!won) lost.push(`${week} ${g(week)}`);
  }
  expect(lost).toEqual([]);
});
const g = (week: number) => `${weeklyOf(week).site!.id} ${JSON.stringify(weeklyOf(week).chase!.patrols)}`;
