import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { fits } from '../src/city/way';
import { Game } from '../src/game';
import { leastSeconds } from '../src/trace';

const game = (id: string) => {
  const m = missions.find((x) => x.id === id)!;
  return new Game(m, siteOf(m));
};

test('a closed street is driven round, and opening it brings the old way back', () => {
  const g = game('folder');
  const [a, b] = [g.route[2], g.route[3]];
  const before = g.route;
  expect(g.avoid(a, b)).toBe(true);
  expect(g.route).not.toEqual(before);
  expect(g.route.some((n, i) => (n === a && g.route[i + 1] === b) || (n === b && g.route[i + 1] === a))).toBe(false);
  expect(g.trace.list.at(-1)![1]).toBe('way');
  expect(g.avoid(a, b)).toBe(true);
  expect(g.route).toEqual(before);
});

test('only the missions made for it can be driven another way, and only before the start', () => {
  const plain = game('cabinet');
  expect(plain.avoid(plain.route[1], plain.route[2])).toBe(false);
  const g = game('folder');
  g.launch();
  expect(g.avoid(g.route[1], g.route[2])).toBe(false);
});

test('a made-up way is refused', () => {
  const g = game('folder');
  const { route } = g.mission;
  const ends = [route[0], route[route.length - 1]];
  for (const way of [ends, [...route].reverse(), route.slice(0, -1), [...route.slice(0, 2), ...route.slice(1)]]) expect(fits(g.map, route, way)).toBe(false);
  expect(leastSeconds(g.mission, g.site)).toBeGreaterThan(5);
});
