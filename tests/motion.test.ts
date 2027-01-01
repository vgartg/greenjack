import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { BUS, TRAILER, type Car } from '../src/city/traffic';
import { Game } from '../src/game';
import { HEIGHT, ROW, WIDTH } from '../src/city/map';
import { beforePicture, beforeStep, behind, leaving, seat } from '../src/ui/motion';

const turned = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test.each(['veresk', 'kremen', 'polyn', 'gromada'])('nothing jumps on the streets of %s, corners and long ones included', (town) => {
  const mission = missions.find((m) => siteOf(m).id === town)!;
  const { world } = new Game(mission, siteOf(mission));
  const last = new Map<Car, { at: number[]; f: number; moved: number | null; age: number }>();
  let long = 0;
  for (let f = 0; f < 60 * 60; f++) {
    if (f % 2 === 0) {
      beforeStep();
      world.step(1 / 30);
    }
    beforePicture(f % 2 ? 0 : 1 / 60);
    for (const car of [...world.traffic.cars, ...leaving(world.traffic.cars)]) {
      let at: number[] = seat(car);
      if (car.long) {
        const [x, y] = behind(car, car.body === 'bus' ? BUS : TRAILER);
        at = [(at[0] + x) / 2, (at[1] + y) / 2, Math.atan2(at[1] - y, at[0] - x)];
        long++;
      }
      const old = last.get(car);
      const moved = old?.f === f - 1 ? Math.hypot(at[0] - old.at[0], at[1] - old.at[1]) : null;
      const age = moved === null ? 0 : old!.age + 1;
      last.set(car, { at, f, moved, age });
      // The first pictures of a car have no step before them to lie between.
      if (!old || moved === null || old.moved === null || age < 4) continue;
      const what = `${car.body ?? 'car'} ${car.lane.key} ${car.inTurn ? 'turn' : 'lane'} ${car.s.toFixed(2)}`;
      // A usual step is 0.037. Somebody may stop at once, but nobody leaps forward.
      // The outer row of a corner has more road to cover, so it does go faster there.
      expect(moved - old.moved, what).toBeLessThan(car.lat > 0 ? 0.03 : 0.02);
      expect(moved, what).toBeLessThan(0.075);
      expect(turned(at[2], old.at[2]), what).toBeLessThan(0.18);
    }
  }
  expect(long).toBeGreaterThan(0);
}, 30000);

/** The two ends of what is drawn. */
function ends(car: Car): [number, number][] {
  const [x, y, a] = seat(car);
  const nose: [number, number] = [x + Math.cos(a) * 0.43, y + Math.sin(a) * 0.43];
  if (!car.long) return [nose, [x - Math.cos(a) * 0.43, y - Math.sin(a) * 0.43]];
  const [near, far] = car.body === 'bus' ? [[x, y], behind(car, BUS)] : [behind(car, 0.2), behind(car, TRAILER + 0.1)];
  const half = (car.body === 'bus' ? 0.825 : 0.8) / Math.hypot(near[0] - far[0], near[1] - far[1]);
  const end = (k: number): [number, number] => [(near[0] + far[0]) / 2 + (near[0] - far[0]) * k, (near[1] + far[1]) / 2 + (near[1] - far[1]) * k];
  return [car.body === 'bus' ? end(half) : nose, end(-half)];
}

test.each(['veresk', 'gromada'])('in %s nobody appears or disappears in the picture, and a bus stands straight in its bay', (town) => {
  const mission = missions.find((m) => siteOf(m).id === town)!;
  const { world } = new Game(mission, siteOf(mission));
  let last = new Map<Car, boolean>();
  let [come, gone, stood] = [0, 0, 0];
  for (let f = 0; f < 30 * 120; f++) {
    beforeStep();
    world.step(1 / 30);
    beforePicture(0);
    const now = new Map<Car, boolean>();
    for (const car of [...world.traffic.cars, ...leaving(world.traffic.cars)]) {
      const seen = ends(car).some(([x, y]) => x > 0 && y > 0 && x < WIDTH && y < HEIGHT);
      if (f && !last.has(car)) {
        expect(seen, `${car.body} comes on ${car.lane.key}`).toBe(false);
        come++;
      }
      now.set(car, seen);
      if (car.body !== 'bus' || car.rest === null || !car.halt || car.halt.s - car.s > 0.06 || car.v > 0.05 || car.inTurn) continue;
      const { lane } = car;
      for (const [x, y] of ends(car)) {
        const aside = Math.abs(lane.dx ? y - lane.y0 : x - lane.x0) / ROW;
        expect(aside, `bus on ${lane.key}`).toBeGreaterThan(0.85);
      }
      stood++;
    }
    for (const [car, seen] of last) {
      if (now.has(car) || car.smashed) continue;
      expect(seen, `${car.body} leaves by ${car.lane.key}`).toBe(false);
      gone++;
    }
    last = now;
  }
  expect(Math.min(come, gone, stood)).toBeGreaterThan(5);
}, 30000);
