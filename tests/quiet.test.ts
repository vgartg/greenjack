import { expect, test } from 'vitest';
import { drives } from '../src/cities';
import { quietLine } from '../src/marks';
import { drive, follow } from './bot';
import { plans, play, solutions, solved } from './solutions';

/** The second lamp can be had everywhere, and not only with luck. */
test.each(solved.map((s) => [s.name, s.mission] as const))('%s: a run nobody notices', (name, mission) => {
  const line = quietLine(mission);
  const peaks: number[] = [];
  for (let delay = 0; delay < 240 && peaks.filter((p) => p <= line).length < 2; delay += 11) {
    const game = play(mission);
    for (let i = 0; i < delay * 30; i++) game.world.step(1 / 30);
    solutions[name](game);
    // Passwords tried by the thousand are noticed too, but not for long.
    for (let i = 0; i < 900 || game.world.heat > 5; i++) game.world.step(1 / 30);
    const plan = plans[name];
    const run = plan ? follow(game, plan.plan, plan.lead, plan.lure) : drive(game, 5.5);
    if (run.state === 'arrived') peaks.push(Math.round(run.peak));
  }
  expect(peaks.filter((p) => p <= line).length, `${line}: ${peaks.join(' ')}`).toBeGreaterThanOrEqual(2);
});

test('the line is the same for missions of one kind', () => expect(new Set(drives.map(quietLine))).toEqual(new Set([15, 30, 45])));
