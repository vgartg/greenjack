import { describe, expect, test } from 'vitest';
import { drives } from '../src/cities';
import { COUNTDOWN } from '../src/city/world';
import type { Game } from '../src/game';
import { drive, follow } from './bot';
import { plans, play, solutions, solved } from './solutions';

const DT = 1 / 30;

function wait(game: Game, seconds: number) {
  for (let i = 0; i < seconds / DT; i++) game.world.step(DT);
}

describe.each(solved.map((s) => [s.name, s] as const))('%s', (name, { mission, way }) => {
  test('can be driven once the lights obey', () => {
    // A careful player should make it from most starting moments, not one lucky one.
    const runs = [0, 7, 15, 24, 38, 61].map((delay) => {
      const game = play(mission);
      wait(game, delay);
      solutions[name](game);
      expect(game.access).toBe(true);
      const plan = plans[name];
      // The first try has left its traces: let the town calm down.
      if (plan) wait(game, mission.gear?.crash || mission.gear?.taxi ? 52 : 30);
      const run = plan ? follow(game, plan.plan, plan.lead, plan.lure) : drive(game, 7);
      if (run.state === 'arrived') for (const tool of way?.tools ?? []) expect([...game.world.used]).toContain(tool);
      return `${run.state}${run.at && run.state !== 'arrived' ? ` ${run.at}` : ''} ${Math.round(run.peak)}`;
    });
    const won = runs.filter((r) => r.startsWith('arrived'));
    expect(won.length, runs.join(', ')).toBeGreaterThanOrEqual(4);
  });
});

describe.each(drives.map((m) => [m.id, m] as const))('%s', (_, mission) => {
  test('does not solve itself', () => {
    const lucky = [];
    for (let delay = 0; delay < 40; delay += 2) {
      const game = play(mission);
      wait(game, delay);
      game.world.launch();
      while (game.world.running) game.world.step(DT);
      if (game.world.run.state === 'arrived') lucky.push(delay);
    }
    expect(lucky).toEqual([]);
  });

  test('a lucky run does not count', () => {
    const game = play(mission);
    const press = () => {
      // Clicking everything without having hacked anything.
      for (const [id] of game.world.signals) expect(game.fire('light', id, 'NS')).toBe('locked');
    };
    press();
    game.world.launch();
    while (game.world.running) game.world.step(DT);
    expect(game.earned).toBe(false);
    const name = mission.ways ? `${mission.id}/${mission.ways[0].id}` : mission.id;
    solutions[name](game);
    wait(game, 100);
    // Now everything obeys, but the player only watches.
    game.world.launch();
    while (game.world.running) game.world.step(DT);
    expect(game.world.run.state === 'arrived' && game.earned).toBe(false);
  });
});

test('the car waits for a moment at which the town would stop it', () => {
  // Without that these three let it through by themselves now and then.
  for (const id of ['day-shift', 'detour', 'backup']) {
    for (let delay = 60; delay < 200; delay += 23) {
      const game = play(drives.find((m) => m.id === id)!);
      wait(game, delay);
      game.world.launch();
      expect(game.world.run.t).toBeLessThanOrEqual(COUNTDOWN + 16);
      while (game.world.running) game.world.step(DT);
      expect(game.world.run.state, `${id} after ${delay} s`).not.toBe('arrived');
    }
  }
});
