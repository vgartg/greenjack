import { expect, test } from 'vitest';
import { cities, missions, siteOf, veresk } from '../src/cities';
import { FOOTPRINT } from '../src/cities/types';
import { turn } from '../src/city/map';
import { overlap, type Box } from '../src/city/places';
import { Signal } from '../src/city/signal';
import { type Car, Traffic } from '../src/city/traffic';
import { World } from '../src/city/world';
import { drive, follow } from './bot';
import { plans, play, solutions } from './solutions';

/** Every map once. */
const sites = [...new Map([...cities, ...missions.map(siteOf)].map((s) => [s.map, s])).values()];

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
    const byLane = new Map<string, Car[]>();
    // Two that have run into each other may touch.
    for (const c of now) if (!c.inTurn && !c.smashed) byLane.set(c.lane.key, [...(byLane.get(c.lane.key) ?? []), c]);
    for (const [key, list] of byLane) {
      list.sort((x, y) => x.s - y.s);
      for (let k = 1; k < list.length; k++) {
        // On an avenue they may drive side by side, each in a row of its own.
        for (let n = k - 1; n >= 0 && list[k].s - list[n].s <= 0.7; n--) expect(Math.abs(list[k].lat - list[n].lat), key).toBeGreaterThan(0.55);
      }
    }
    for (const c of now) expect(Traffic.pose(c).every(Number.isFinite)).toBe(true);
  }
  expect(gone).toBeGreaterThan(80);
  expect(Math.max(...world.traffic.cars.map((c) => c.wait))).toBeLessThan(40);
});

test('a safe on a cable takes out the patrol that is close on a corner, and the lorry only takes a car that is rolling', () => {
  const tow = play(missions.find((m) => m.id === 'towline')!);
  tow.world.launch();
  while (tow.world.running && !tow.world.knocked) tow.world.step(1 / 30);
  const seen = tow.world.safe!;
  expect(Math.hypot(seen.x - seen.px, seen.y - seen.py)).toBeLessThan(0.3);
  const haul = play(missions.find((m) => m.id === 'rolling')!);
  solutions.rolling(haul);
  expect(drive(haul, 7).state).toBe('arrived');
  expect(haul.world.loaded).toBe(true);
  expect(haul.world.hauler!.v).toBeGreaterThan(0.3);
});

test('over a bridge that is opening the car flies, and without jumps somebody sees the pier', () => {
  const leap = missions.find((m) => m.id === 'leap')!;
  const go = (jump: boolean) => {
    const game = play(leap);
    solutions.leap(game);
    for (let i = 0; i < 900; i++) game.world.step(1 / 30);
    const run = jump ? follow(game, plans.leap.plan, 7) : drive(game, 7);
    return [run.state, game.world.jumps];
  };
  expect(go(true)).toEqual(['arrived', 2]);
  expect(go(false)).toEqual(['followed', 0]);
});

test('the same order over and over is noticed, two clicks are not', () => {
  const press = (times: number, pause: number) => {
    const world = new World(veresk.map, ROUTE, 5);
    world.onRunEnd = (run) => (state = run.state);
    let state = '';
    const { id } = junctions[3];
    const axis = world.signals.get(id)!.axis;
    let most = 0;
    for (let i = 0; i < times; i++) {
      world.force(id, axis, true);
      most = Math.max(most, world.heat);
      for (let k = 0; k < pause; k++) world.step(1 / 30);
    }
    return { state, most };
  };
  expect(press(2, 5).most).toBeLessThan(3);
  // Holding a light the way it is meant to be held.
  expect(press(4, 80).most).toBeLessThan(3);
  expect(press(30, 5).state).toBe('noticed');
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

test.each(sites)('$id: nothing that stands or is moored lies on a street', ({ look, map }) => {
  for (const l of look.landmarks.filter((x) => ['ship', 'boat', 'stadium', 'bank', 'theatre', 'hospital', 'church', 'police'].includes(x.kind))) {
    const [w, h] = (l.turn ?? 0) % 2 ? [...FOOTPRINT[l.kind]].reverse() : FOOTPRINT[l.kind];
    const box: Box = [l.x - w / 2, l.y - h / 2, l.x + w / 2, l.y + h / 2];
    for (const [a, b] of map.streets) expect(overlap([a.x - 0.8, a.y - 0.8, b.x + 0.8, b.y + 0.8], box), `${l.kind} on ${a.id}:${b.id}`).toBe(false);
  }
});
