import { describe, expect, test } from 'vitest';
import { CODE, RUNNABLE } from '../src/ui/dom';
import { deal } from '../src/daily/dice';
import { dayId, isRecent, today } from '../src/daily/days';
import { holes } from '../src/daily/holes';
import { shiftOf } from '../src/daily/shift';
import { Game } from '../src/game';
import { leastSeconds, opens } from '../src/daily/trace';
import { run } from '../src/shell/shell';
import { drive } from './bot';

const FIRST = 20800;
const days = Array.from({ length: 400 }, (_, i) => FIRST + i);
const codes = (s: string) => s.split(CODE).filter((_, i) => i % 2).filter((c) => RUNNABLE.test(c));
const play = (day: number) => new Game(shiftOf(day), shiftOf(day).site!);

/** Does what the hints say, word for word. */
function obey(g: Game, lang: 'en' | 'ru') {
  for (const code of g.mission.hints.flatMap((x) => codes(x[lang]))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
}

test('no town and no hole comes twice running, and every pack is complete', () => {
  for (const size of [5, 13]) {
    const row = days.map((d) => deal(d, size, 31));
    row.forEach((x, i) => i && expect(x).not.toBe(row[i - 1]));
    const start = days.findIndex((d) => d % size === 0);
    expect(new Set(row.slice(start, start + size)).size).toBe(size);
  }
  expect(new Set(days.map((d) => shiftOf(d).weakness!.cwe)).size).toBe(holes.length);
});

test('400 days: made without trouble, nothing empty, one right answer', () => {
  const routes = new Set<string>();
  for (const day of days) {
    const m = shiftOf(day);
    routes.add(m.route.join());
    expect(new Set(m.route).size).toBe(m.route.length);
    expect(m.hints.length).toBeGreaterThanOrEqual(3);
    expect(m.hints.length).toBeLessThanOrEqual(5);
    expect(m.fix!.options.filter((o) => o.ok)).toHaveLength(1);
    for (const x of [m.title, m.brief, m.lesson, ...m.known, ...m.hints]) {
      expect(x.en && x.ru).toBeTruthy();
      expect(codes(x.en)).toEqual(codes(x.ru));
    }
  }
  expect(routes.size).toBeGreaterThan(370);
});

describe.each(['en', 'ru'] as const)('400 days, %s', (lang) => {
  test('the hints lead to the lights and not before the last one', () => {
    for (const day of days) {
      const g = play(day);
      const { hints } = g.mission;
      hints.forEach((x, i) => {
        expect(g.access, `${day}: open before hint ${i + 1}`).toBe(false);
        for (const code of codes(x[lang])) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
        // The door is known once its page is open, and the player opens that one alone.
        if (!i) run(g, `curl http://${Object.keys(g.mission.create().hosts)[0]}${areaOf(day)}`);
        expect(g.passed()[i], `${day}: hint ${i + 1} is done`).toBe(true);
      });
      expect(g.access, String(day)).toBe(true);
    }
  });
});

/** From the hints: every address after the first step begins with the service page. */
const areaOf = (day: number) => /\.test(\/[\w-]+)\//.exec(shiftOf(day).hints.slice(1).map((x) => x.en).join(' '))![1];

test('a click on the map works for every light afterwards', () => {
  for (const day of days.slice(0, 60)) {
    const g = play(day);
    obey(g, 'en');
    for (const j of g.map.junctions) expect(g.fire('light', j.id, 'EW'), `${day} ${j.id}`).toBe('done');
  }
});

test('the server can see from the requests that the work was done', () => {
  for (const day of days) {
    const g = play(day);
    expect(opens(g.mission, g.trace.steps)).toBe(false);
    obey(g, 'en');
    const { steps } = g.trace;
    expect(steps.length, String(day)).toBeLessThanOrEqual(6);
    expect(opens(g.mission, JSON.parse(JSON.stringify(steps))), String(day)).toBe(true);
    // Not with the work of another day.
    if (opens(shiftOf(day + 1), steps)) throw new Error(`${day}: also opens the next day`);
  }
});

test('the check of the requests lets nothing strange through', () => {
  const m = shiftOf(FIRST);
  const step = { method: 'GET', url: 'http://x/', headers: {}, body: '' };
  const strange: unknown[] = [null, 1, 'x', {}, [], [null], [1], [[]], [{}], Array(41).fill(step), [{ ...step, url: 'http://constructor/' }], [{ ...step, url: 'http://__proto__/' }]];
  strange.push([{ ...step, url: 'a'.repeat(601) }], [{ ...step, url: 'not an address' }], [{ ...step, body: 'a'.repeat(801) }], [{ ...step, headers: { a: 1 } }], [{ ...step, headers: null }], [{ ...step, headers: ['a'] }]);
  for (const raw of strange) expect(opens(m, raw), JSON.stringify(raw)?.slice(0, 80)).toBe(false);
});

test.each([0, 1, 2, 3])('the car gets through, part %i', (part) => {
  const lost: number[] = [];
  for (const day of days.slice(part * 30, part * 30 + 30)) {
    // Like a player, who tries again a little later.
    const won = [0, 4, 9].some((wait) => {
      const g = play(day);
      obey(g, 'en');
      for (let i = 0; i < (wait + 12) * 30; i++) g.world.step(1 / 30);
      let eighths = 0;
      const arrived = drive(g, 7, true, () => eighths++).state === 'arrived';
      // The server takes nothing faster than this.
      if (arrived) expect((eighths * 8) / 30).toBeGreaterThan(leastSeconds(g.mission));
      return arrived;
    });
    if (!won) lost.push(day);
  }
  expect(lost).toEqual([]);
});

test('marks of old days are forgotten', () => {
  const now = Date.UTC(2027, 0, 1, 12);
  const day = today(now);
  expect(isRecent(dayId(day), now)).toBe(true);
  expect(isRecent(dayId(day - 13), now)).toBe(true);
  expect(isRecent(dayId(day - 14), now)).toBe(false);
  expect(isRecent(dayId(day + 2), now)).toBe(false);
  expect(isRecent('day-shift', now)).toBe(false);
});
