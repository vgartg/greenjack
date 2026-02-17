import { describe, expect, test } from 'vitest';
import { Game } from '../src/game';
import { missions } from '../src/missions';
import { drive } from './bot';
import { solutions } from './solutions';

const DT = 1 / 30;

function wait(game: Game, seconds: number) {
  for (let i = 0; i < seconds / DT; i++) game.world.step(DT);
}

describe.each(missions.map((m) => [m.id, m] as const))('%s', (id, mission) => {
  test('can be driven once the lights obey', () => {
    // A careful player should make it from most starting moments, not one lucky one.
    const runs = [0, 7, 15, 24, 38, 61].map((delay) => {
      const game = new Game(mission);
      wait(game, delay);
      solutions[id](game);
      expect(game.access).toBe(true);
      const run = drive(game, 7);
      return `${run.state}${run.at && run.state !== 'arrived' ? ` ${run.at}` : ''} ${Math.round(run.peak)}`;
    });
    const won = runs.filter((r) => r.startsWith('arrived'));
    expect(won.length, runs.join(', ')).toBeGreaterThanOrEqual(4);
  });

  test('does not solve itself', () => {
    const lucky = [];
    for (let delay = 0; delay < 40; delay += 2) {
      const game = new Game(mission);
      wait(game, delay);
      game.world.launch();
      while (game.world.running) game.world.step(DT);
      if (game.world.run.state === 'arrived') lucky.push(delay);
    }
    expect(lucky).toEqual([]);
  });
});
