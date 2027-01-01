import { expect, test } from 'vitest';
import { watch } from '../src/cases';
import { shown } from '../src/cases/order';
import { spotsOf } from '../src/cases/types';
import { good } from './case-answers';

/** Where the right variant stands, for every place in every case. */
const at = watch.missions.flatMap((m) => spotsOf(m.case!).map((spot) => shown(m.id, spot).indexOf(good[m.id][0][spot.id])));

test('every variant is shown once, and what runs today comes first', () => {
  for (const m of watch.missions) {
    for (const spot of spotsOf(m.case!)) {
      const order = shown(m.id, spot);
      expect(order[0]).toBe(0);
      expect([...order].sort()).toEqual(spot.variants.map((_, i) => i));
    }
  }
});

test('the place in the list does not give the answer away', () => {
  const moved = at.filter((n) => n > 0);
  for (const n of [1, 2, 3, 4]) expect(moved.filter((x) => x === n).length, `place ${n}`).toBeLessThanOrEqual(moved.length * 0.45);
  for (let i = 2; i < at.length; i++) expect(new Set(at.slice(i - 2, i + 1)).size, `three in a row from ${i - 2}: ${at}`).toBeGreaterThan(1);
});

test('cases get harder, not easier', () => {
  const levels = watch.missions.map((m) => m.case!.level);
  expect(levels).toEqual([...levels].sort());
  for (const m of watch.missions.filter((x) => x.case!.level > 2)) {
    expect(m.case!.questions.length, m.id).toBeGreaterThan(3);
    expect(spotsOf(m.case!).length, m.id).toBeGreaterThan(1);
  }
});
