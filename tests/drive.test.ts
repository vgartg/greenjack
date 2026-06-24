import { describe, expect, test } from 'vitest';
import { missions } from '../src/cities';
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
      if (plan) wait(game, 30);
      const run = plan ? follow(game, plan.plan, plan.lead) : drive(game, 7);
      if (run.state === 'arrived') for (const tool of way?.tools ?? []) expect([...game.world.used]).toContain(tool);
      return `${run.state}${run.at && run.state !== 'arrived' ? ` ${run.at}` : ''} ${Math.round(run.peak)}`;
    });
    const won = runs.filter((r) => r.startsWith('arrived'));
    expect(won.length, runs.join(', ')).toBeGreaterThanOrEqual(4);
  });
});

describe.each(missions.map((m) => [m.id, m] as const))('%s', (_, mission) => {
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
});
