import { expect, test } from 'vitest';
import { caseRows } from './case-answers';
import { missions, siteOf } from '../src/cities';
import { examine, readDeed, settle, type Deed, type Finding, type Proof } from '../src/deeds';
import { lamps } from '../src/marks';
import { leastSeconds, replay } from '../src/trace';
import { drive, follow } from './bot';
import { byId, plans, play, solutions, solved } from './solutions';

const find = (id: string) => missions.find((m) => m.id === id);
const pass = (x: unknown) => JSON.parse(JSON.stringify(x));

/** A player who tries until the car is home. */
function win(name: string, mission = solved.find((s) => s.name === name)!.mission) {
  const game = play(mission);
  solutions[name](game);
  const plan = plans[name];
  for (let i = 0; i < 12; i++) {
    for (let k = 0; k < (i ? 210 + i * 40 : 900); k++) game.world.step(1 / 30);
    const run = plan ? follow(game, plan.plan, plan.lead, plan.lure) : drive(game, 7);
    if (run.state === 'arrived') return { game, run };
  }
  throw new Error(`${name}: never arrived`);
}

test.each(solved.map((s) => [s.name, s] as const))('the server gets the same run: %s', (name, { mission, way }) => {
  const { game, run } = win(name);
  const list = pass(game.trace.list);
  const verdict = replay(mission, siteOf(mission), list)!;
  expect(verdict).toEqual({ won: true, used: [...game.world.used], peak: Math.round(run.peak), t: run.t });
  if (way) for (const tool of way.tools) expect(verdict.used).toContain(tool);
  // It fits into one request.
  expect(JSON.stringify(list).length).toBeLessThan(60000);
  expect(run.t / 2).toBeGreaterThan(leastSeconds(mission, siteOf(mission)));
});

test('made-up lists win nothing', () => {
  const { game } = win('cabinet');
  const m = byId('cabinet');
  const list = pass(game.trace.list);
  const won = (x: unknown) => !!replay(m, siteOf(m), x)?.won;
  expect(won(list)).toBe(true);
  // No hack, no start, no turns, turns at the wrong moment, the work of another mission.
  expect(won(list.filter((e: unknown[]) => e[1] !== 'http'))).toBe(false);
  expect(won(list.filter((e: unknown[]) => e[1] !== 'go'))).toBe(false);
  expect(won(list.filter((e: unknown[]) => e[1] !== 'use'))).toBe(false);
  expect(won(list.map((e: unknown[]) => [0, ...e.slice(1)]))).toBe(false);
  expect(replay(byId('login'), siteOf(byId('login')), list)?.won ?? false).toBe(false);
  for (const x of [null, 1, 'x', {}, [], [null], [1], [[]], [[0]], [[0, 'win']], [[-1, 'go']], [[0.5, 'go']], [[1e9, 'go']], [[0, 'use', 'constructor', 'M-01', 'NS']], [[0, 'http', 'GET', 'http://__proto__/', {}, '']], [[0, 'bus', [999]]], [[0, 'http', 'GET', 'x'.repeat(9999), {}, '']], [[0, 'go'], [0, 'go']]]) expect(won(x), JSON.stringify(x)?.slice(0, 60)).toBe(false);
});

test('the city may start again while nothing happens', () => {
  const game = play(byId('cabinet'));
  solutions.cabinet(game);
  for (let i = 0; i < 20000; i++) game.world.step(1 / 30);
  expect(game.world.calm).toBe(true);
  game.anew();
  expect(game.access).toBe(true);
  for (let i = 0; i < 12; i++) {
    for (let k = 0; k < 200; k++) game.world.step(1 / 30);
    if (drive(game, 7).state === 'arrived') break;
  }
  expect(replay(game.mission, game.site, pass(game.trace.list))?.won).toBe(true);
});

const RIGHT = (id: string) => byId(id).fix!.options.findIndex((o) => o.ok);

test('what a deed is worth: the same rules as on the page', () => {
  const m = byId('cabinet');
  const home: Finding = { drive: { won: true, used: ['light'], peak: 30, t: 40 } };
  const play = (...deeds: (Deed | 'home')[]) => deeds.reduce<Proof | undefined>((p, d) => (d === 'home' ? settle(m, p, { do: 'drive', id: m.id, trace: [] }, home) : settle(m, p, d, null)), undefined)!;
  const hint: Deed = { do: 'hint', id: m.id, i: 0 };
  const again: Deed = { do: 'again', id: m.id };
  const right: Deed = { do: 'answer', id: m.id, i: RIGHT(m.id) };
  const wrong: Deed = { do: 'answer', id: m.id, i: (RIGHT(m.id) + 1) % 3 };
  // The quiz is not about lamps any more: the second one is for a run nobody has noticed.
  const worth = (p: Proof) => lamps(p, m);
  expect(worth(play('home', right))).toEqual([true, true, true]);
  expect(worth(play(hint, 'home', right))).toEqual([true, true, false]);
  expect(worth(play(right))).toEqual([false, false, false]);
  expect(worth(play('home', wrong))).toEqual([true, true, true]);
  expect(worth(play(hint, 'home', again, right))).toEqual([true, true, false]);
  expect(worth(play(hint, 'home', again, 'home'))).toEqual([true, true, true]);
  expect(worth(play(hint, 'home', again, hint, 'home'))).toEqual([true, true, false]);
  home.drive!.peak = 60;
  expect(worth(play('home', right))).toEqual([true, false, true]);
});

test('cases: answers and nights are checked too', () => {
  for (const m of missions.filter((x) => x.case)) {
    const site = siteOf(m);
    const { lines, patch } = caseRows(m);
    expect(examine(m, site, { do: 'lines', id: m.id, lines })).toEqual({ traced: true });
    expect(examine(m, site, { do: 'lines', id: m.id, lines: lines.map((n: number) => n + 1) })).toBe(null);
    expect(examine(m, site, { do: 'night', id: m.id, patch })).toEqual({ quiet: true });
    const as = Object.fromEntries(Object.keys(patch).map((k) => [k, 0]));
    expect(examine(m, site, { do: 'night', id: m.id, patch: as })).toBe(null);
    // A night before the trace is found counts for nothing.
    expect(settle(m, undefined, { do: 'night', id: m.id, patch }, { quiet: true }).fixed).toBe(false);
  }
});

test('only deeds of the game are read', () => {
  const ok: unknown[] = [{ do: 'hint', id: 'cabinet', i: 0 }, { do: 'again', id: 'cabinet' }, { do: 'answer', id: 'cabinet', i: 2 }, { do: 'hint', id: 'choices', i: 0, way: 'river' }];
  for (const d of ok) expect(readDeed(d, find)).toEqual(d);
  for (const d of [null, 1, [], {}, { do: 'solve', id: 'cabinet' }, { do: 'again', id: 'nowhere' }, { do: 'again', id: 1 }, { do: 'hint', id: 'cabinet', i: 99 }, { do: 'hint', id: 'cabinet', i: '0' }, { do: 'hint', id: 'choices', i: 0 }, { do: 'hint', id: 'cabinet', i: 0, way: 'x' }, { do: 'answer', id: 'cabinet', i: 3 }, { do: 'drive', id: 'cabinet' }, { do: 'drive', id: 'loud', trace: [] }, { do: 'lines', id: 'loud', lines: [1] }, { do: 'night', id: 'loud', patch: {} }, { do: 'night', id: 'loud' }])
    expect(readDeed(d, find), JSON.stringify(d)).toBe(null);
});
