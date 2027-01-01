import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { BUS, TRAILER, type Car } from '../src/city/traffic';
import { Game } from '../src/game';
import { beforePicture, beforeStep, behind, seat } from '../src/ui/motion';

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
    for (const car of world.traffic.cars) {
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
});
