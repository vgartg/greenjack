import { expect, test } from 'vitest';
import { cities, veresk } from '../src/cities';
import { turn } from '../src/city/map';
import { Signal } from '../src/city/signal';
import { Traffic } from '../src/city/traffic';
import { World } from '../src/city/world';

const DT = 1 / 30;
const ROUTE = ['W2', 'M-15', 'M-16', 'M-17', 'M-18', 'M-25', 'M-32', 'S3'];

const { junctions } = veresk.map;

test.each(cities)('$id: every junction has at least three streets', ({ map: { junctions, lanesFrom } }) => {
  for (const j of junctions) expect(lanesFrom.get(j.id)!.length, j.id).toBeGreaterThanOrEqual(3);
});

test.each(cities)('$id: turns start and end where the lanes do', ({ map: { lanes, lanesFrom } }) => {
  for (const a of lanes.values()) {
    for (const b of lanesFrom.get(a.to)!) {
      if (b.to === a.from) continue;
      const t = turn(a, b);
      const [x0, y0] = t.at(0);
      const [x1, y1] = t.at(t.len);
      expect(Math.hypot(x0 - a.x1, y0 - a.y1)).toBeLessThan(1e-6);
      expect(Math.hypot(x1 - b.x0, y1 - b.y0)).toBeLessThan(1e-6);
    }
  }
});

test('a signal never shows green to both streets, whatever it is told', () => {
  const s = new Signal(7, 3);
  let last = s.axis;
  let sinceGreen = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 17 === 0) s.force(i % 3 ? 'NS' : 'EW');
    if (i % 401 === 0) s.release();
    s.step(DT);
    expect(s.light('NS') !== 'red' && s.light('EW') !== 'red').toBe(false);
    if (s.stage === 'green' && s.axis !== last) {
      expect(sinceGreen).toBeGreaterThan(1.8);
      last = s.axis;
    }
    sinceGreen = s.stage === 'green' ? 0 : sinceGreen + DT;
  }
});

test.each(cities)('$id: traffic keeps moving and cars in a lane do not overlap', ({ map, missions }) => {
  const world = new World(map, missions[0].route, 5);
  let gone = 0;
  let before = new Set(world.traffic.cars);
  for (let i = 0; i < 240 / DT; i++) {
    world.step(DT);
    if (i % 30) continue;
    const now = new Set(world.traffic.cars);
    for (const c of before) if (!now.has(c)) gone++;
    before = now;
    const byLane = new Map<string, number[]>();
    for (const c of now) if (!c.inTurn) byLane.set(c.lane.key, [...(byLane.get(c.lane.key) ?? []), c.s]);
    for (const [key, list] of byLane) {
      list.sort((a, b) => a - b);
      for (let k = 1; k < list.length; k++) expect(list[k] - list[k - 1], key).toBeGreaterThan(0.7);
    }
    for (const c of now) expect(Traffic.pose(c).every(Number.isFinite)).toBe(true);
  }
  expect(gone).toBeGreaterThan(80);
  expect(Math.max(...world.traffic.cars.map((c) => c.wait))).toBeLessThan(40);
});

test('operators notice when lights keep flipping', () => {
  const world = new World(veresk.map, ROUTE, 5);
  world.launch();
  for (let i = 0; i < 40 && world.running; i++) {
    const { id } = junctions[i % 35];
    world.force(id, world.signals.get(id)!.axis === 'NS' ? 'EW' : 'NS');
  }
  expect(world.run.state).toBe('noticed');
  expect([...world.signals.values()].some((s) => s.forced)).toBe(false);
});
