import { describe, expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { ESCORT } from '../src/city/prey';
import { World } from '../src/city/world';
import { follow } from './bot';
import { plans, play, solutions } from './solutions';

const DT = 1 / 30;
const hunts = missions.filter((m) => m.ambush);

describe.each(hunts.map((m) => [m.id, m] as const))('%s', (id, mission) => {
  const { at, kind } = mission.ambush!;

  test('left alone they drive past the crew', () => {
    const game = play(mission);
    const { world } = game;
    const lane = game.map.lanes.get(at.replace(':', '>'))!;
    expect(world.preyWay.length).toBeGreaterThan(5);
    expect(world.preyWay).not.toContain(lane);
    game.launch();
    while (world.running) world.step(DT);
    expect(world.run.state).toBe('missed');
    expect(world.car).toBeNull();
    // They are gone, and another try begins with the same way.
    expect(world.traffic.cars.some((c) => c.kind === 'prey')).toBe(false);
    expect(world.preyWay).not.toContain(lane);
  });

  test('the crew waits on the first street of the car', () => {
    expect(mission.route.slice(0, 2).join(':')).toBe(at);
    expect(mission.gear && mission.chase).toBeTruthy();
  });

  test('they are stopped, and then the car leaves with everybody still on the map', () => {
    const game = play(mission);
    solutions[id](game);
    for (let i = 0; i < 900; i++) game.world.step(DT);
    const seen = new Set<string>();
    const { world } = game;
    const step = world.step.bind(world);
    let most = 0;
    world.step = (dt) => {
      step(dt);
      seen.add(`${world.run.state} ${world.prey?.stage ?? ''}`);
      most = Math.max(most, world.prey?.cars.length ?? 0);
    };
    const { plan, lead, lure } = plans[id];
    follow(game, plan, lead, lure);
    expect([...seen].filter((s) => /luring|driving/.test(s))).toEqual(['luring coming', 'luring taken', 'driving gone']);
    expect(most).toBe(ESCORT[kind].cars.length);
  });
});

test('about every second try there is a police car on its beat, and the same one for whoever repeats it', () => {
  const mission = missions.find((m) => m.id === 'day-shift')!;
  const { map } = siteOf(mission);
  const meets = (past: number) => {
    const world = new World(map, mission.route, mission.seed, null, [], undefined, Infinity, undefined, false, past);
    for (let i = 0; i < 90; i++) world.step(DT);
    return world.beat ? world.beat.lane.from : '';
  };
  const all = Array.from({ length: 200 }, (_, i) => meets(i * 977));
  const some = all.filter(Boolean).length;
  expect(some).toBeGreaterThan(70);
  expect(some).toBeLessThan(130);
  expect(meets(4 * 977)).toBe(all[4]);
});
