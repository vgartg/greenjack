import { expect, test } from 'vitest';
import { missions, watch } from '../src/cities';
import { dayId, thisWeek, today, weekId } from '../src/daily/days';
import { balance, cleanGarage, dollars, earned, emptyGarage, ITEMS, joinGarages, keyOf, mostOf, paid, payOf, SHIFT_PAY, SLOTS, spent, WEEK_PAY } from '../src/garage';
import { empty, type Marks } from '../src/marks';
import { carPicture, garagePicture, thingPicture } from '../src/ui/car';

const all = (): Marks => Object.fromEntries(missions.map((m) => [m.id, { solved: true, quiet: 0, hints: 0, fixed: true, alone: true }]));

test('every thing has its own key, a price and two languages without gaps', () => {
  expect(new Set(ITEMS.map(keyOf)).size).toBe(ITEMS.length);
  for (const x of ITEMS) {
    expect(x.price % 100, x.id).toBe(0);
    for (const text of [x.name, x.about]) expect(text.en && text.ru, x.id).toBeTruthy();
  }
  for (const slot of SLOTS) expect(ITEMS.filter((x) => x.slot === slot).length, slot).toBeGreaterThan(2);
});

test('the first mission buys something, and all of them buy most of the shop', () => {
  const first = payOf(missions[0], { ...empty(), solved: true });
  expect(ITEMS.some((x) => x.price <= first)).toBe(true);
  const price = ITEMS.reduce((n, x) => n + x.price, 0);
  expect(mostOf()).toBeGreaterThan(price * 0.8);
  expect(earned(all(), emptyGarage())).toBe(mostOf());
});

test('lamps are paid one by one, a mission that is not finished brings nothing', () => {
  const m = missions.find((x) => !watch.missions.includes(x))!;
  const one = payOf(m, { ...empty(), solved: true });
  expect(payOf(m, empty())).toBe(0);
  expect(payOf(m, { ...empty(), solved: true, quiet: 0 })).toBe(one * 1.5);
  expect(payOf(m, { ...empty(), solved: true, quiet: 0, alone: true })).toBe(one * 2);
});

test('a shift and a week are paid once and stay paid when their marks are gone', () => {
  const marks: Marks = { [dayId(today())]: { ...empty(), solved: true }, [weekId(thisWeek())]: { ...empty(), solved: true } };
  const g = paid(marks, emptyGarage());
  expect(earned({}, g)).toBe(SHIFT_PAY + WEEK_PAY);
  expect(paid(marks, g)).toBe(g);
  expect(cleanGarage(JSON.parse(JSON.stringify(g)))).toEqual(g);
});

test('two devices: nothing is lost, and the balance never goes below zero', () => {
  const a = { ...emptyGarage(), owned: ['paint:gold'], wear: { paint: 'gold' }, at: 5 };
  const b = { ...emptyGarage(), owned: ['roof:duck'], wear: { roof: 'duck' }, at: 9 };
  expect(joinGarages(a, b)).toEqual(joinGarages(b, a));
  expect(joinGarages(a, b)).toMatchObject({ owned: ['paint:gold', 'roof:duck'], wear: { roof: 'duck' }, at: 9 });
  expect(spent(joinGarages(a, b))).toBe(25100);
  expect(balance({}, joinGarages(a, b))).toBe(0);
});

test('anything may arrive from outside', () => {
  for (const raw of [null, 7, 'x', [], { owned: 'paint:gold', wear: 1, at: 'x', days: {}, weeks: null }]) expect(cleanGarage(raw)).toEqual(emptyGarage());
  const g = cleanGarage({ owned: ['paint:gold', 'paint:gold', '__proto__:x', 'roof:constructor', 5], wear: { paint: 'gold', roof: 'duck', x: 'y' }, at: 1e99, days: [1, 2.5, today(), today() + 50, '3'], weeks: [thisWeek(), -1] });
  expect(g).toMatchObject({ owned: ['paint:gold'], wear: { paint: 'gold' }, days: [today()], weeks: [thisWeek()] });
  expect(g.at).toBeLessThan(Date.now() / 1000 + 90000);
});

test('money is written the same way everywhere', () => {
  expect([0, 400, 1250, 205600].map(dollars)).toEqual(['$0', '$400', '$1,250', '$205,600']);
});

test('every thing can be drawn', () => {
  // The pictures are made of text, so a document that only keeps the address is enough.
  const was = globalThis.document;
  globalThis.document = { createElement: () => ({ a: {} as Record<string, string>, setAttribute(k: string, v: string) { this.a[k] = v; }, append() {} }) } as unknown as Document;
  const src = (el: unknown) => decodeURIComponent((el as { a: Record<string, string> }).a.src);
  for (const x of ITEMS) for (const pic of [thingPicture(x.slot, x.id), garagePicture({ [x.slot]: x.id }, ''), carPicture({ [x.slot]: x.id })]) expect(src(pic), keyOf(x)).not.toMatch(/undefined|NaN/);
  globalThis.document = was;
});
