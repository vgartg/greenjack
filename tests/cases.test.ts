import { describe, expect, test } from 'vitest';
import { watch } from '../src/cases';
import { filterRows, parseFilter, pieces, tally } from '../src/cases/filter';
import { logsOf, spend } from '../src/cases/night';
import { Desk } from '../src/cases/desk';
import { Replay } from '../src/cases/replay';
import { siteOf } from '../src/cities';
import { Game } from '../src/game';
import { spotsOf, type Patch } from '../src/cases/types';
import { CODE } from '../src/ui/dom';

const ids = (m: (typeof watch.missions)[number]) => m.site!.map.junctions.map((j) => j.id);

/** Every patch that holds. All the others have to fail at night. */
const good: Record<string, Patch[]> = {
  loud: [{ check: 3 }],
  spray: [{ guard: 3 }],
  surname: [{ query: 4 }],
  clocks: [{ address: 3, hops: 0 }, { address: 3, hops: 1 }],
  twins: [{ cookie: 0, session: 0, show: 2 }, { cookie: 1, session: 0, show: 2 }],
  forged: [{ line: 3, door: 3 }],
};

const all = (m: (typeof watch.missions)[number]) =>
  spotsOf(m.case!).reduce<Patch[]>((list, spot) => list.flatMap((p) => spot.variants.map((_, i) => ({ ...p, [spot.id]: i }))), [{}]);

describe.each(watch.missions.map((m) => [m.id, m] as const))('%s', (id, m) => {
  const logs = logsOf(m, ids(m));

  test('the logs are the same for everybody and long enough to need a filter', () => {
    expect(logsOf(m, ids(m))).toEqual(logs);
    const total = Object.values(logs).flat().length;
    expect(total).toBeGreaterThan(60);
    expect(total).toBeLessThan(420);
  });

  test('every question has an answer, and every other line an explanation', () => {
    for (const q of m.case!.questions) {
      const rows = logs[q.log];
      expect(rows.filter((r) => q.right.includes(r.tag)).length, q.ask.en).toBeGreaterThan(0);
      for (const r of rows) if (!q.right.includes(r.tag)) expect(q.wrong[r.tag] ?? q.wrong['*'], `${q.ask.en}: ${r.tag}: ${r.text}`).toBeDefined();
    }
  });

  test('the filters in the hints leave the answer on the screen', () => {
    m.case!.questions.forEach((q, i) => {
      for (const lang of ['en', 'ru'] as const) {
        const codes = m.hints[i][lang].split(CODE).filter((_, k) => k % 2);
        // One of the filters a hint names has to be enough.
        const few = codes.map((c) => filterRows(logs[q.log], c)).filter((rows) => rows.some((r) => q.right.includes(r.tag)));
        if (codes.length) expect(few.length, m.hints[i][lang]).toBeGreaterThan(0);
      }
    });
  });

  test('the attack works today, and only real fixes survive the night', () => {
    const now = spend(m, ids(m), {});
    expect(now.raid, 'the way in').not.toBeNull();
    const held = all(m).filter((p) => spend(m, ids(m), p).quiet);
    expect(held).toEqual(good[id]);
    // Every variant has been worth trying: what runs today lets every attack through.
    expect(now.waves.map((w) => w.through)).not.toContain(false);
  });

  test.each(['open', 'patched'])('the night on the map, %s', (state) => {
    const game = new Game(m, siteOf(m));
    const night = spend(m, ids(m), state === 'open' ? {} : good[id][0]);
    const replay = new Replay(game, night.raid);
    for (let i = 0; game.world.running && i < 30 * 150; i++) {
      replay.step();
      game.world.step(1 / 30);
    }
    expect(game.world.run.state).toBe(state === 'open' ? 'arrived' : 'stopped');
  });

  test('the desk: wrong lines are explained, right ones lead on', () => {
    const desk = new Desk(m, ids(m));
    for (const q of m.case!.questions) {
      const rows = desk.logs[q.log];
      const wrong = rows.find((r) => !q.right.includes(r.tag))!;
      expect(desk.answer(wrong)).toBe(false);
      expect(desk.excuse).toBeTruthy();
      const other = m.case!.logs.find((l) => l.id !== q.log)!;
      expect(desk.answer(desk.logs[other.id][0])).toBe(false);
      expect(desk.answer(rows.find((r) => q.right.includes(r.tag))!)).toBe(true);
    }
    expect(desk.question).toBeNull();
    expect(new Desk(m, ids(m), true).found.every(Boolean)).toBe(true);
  });
});

test('filter: words, exclusions and quotes', () => {
  expect(parseFilter('a -b "c d" -"e f" -')).toEqual([
    { not: false, word: 'a' },
    { not: true, word: 'b' },
    { not: false, word: 'c d' },
    { not: true, word: 'e f' },
  ]);
  const row = { log: 'x', time: '02:14:03', text: '10.0.4.17 sid=7f3a GET /a?b=1 200 55', more: 'Firefox', tag: '' };
  expect(filterRows([row], '02:14 firefox -404')).toEqual([row]);
  expect(filterRows([row], '-sid=7f3a')).toEqual([]);
  expect(pieces(row.text).map((p) => p.text)).toEqual(['10.0.4.17', 'sid=7f3a', '200']);
  expect(tally([row, row])[0].n).toBe(2);
});
