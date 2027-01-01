import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { Desk } from '../src/cases/desk';
import { toolsOf } from '../src/city/gear';
import { Game } from '../src/game';
import { replay } from '../src/trace';
import { drive } from './bot';
import { solutions } from './solutions';

const again = <T>(x: T): T => JSON.parse(JSON.stringify(x));

test.each(missions.filter((m) => !m.case && solutions[m.id]).map((m) => [m.id, m] as const))('%s goes on after a reload', (_, mission) => {
  const site = siteOf(mission);
  const before = new Game(mission, site);
  for (let i = 0; i < 90; i++) before.world.step(1 / 30);
  before.vars.NOTE = 'x';
  solutions[mission.id](before);
  before.history = before.history.slice(0, 50);
  const heard: string[] = [];
  const after = new Game(mission, site, { access: (tool) => heard.push(tool), tried: () => heard.push('tried') });
  after.resume(again(before.keep()));
  expect(heard).toEqual([]);
  for (const tool of toolsOf(mission)) expect(after.owns(tool), tool).toBe(before.owns(tool));
  expect(after.access).toBe(true);
  expect([after.vars, after.jar, after.now]).toEqual([before.vars, before.jar, before.now]);
  expect(after.history).toHaveLength(before.history.length);
  expect(after.passed(mission.ways?.[0].id)).toEqual(before.passed(mission.ways?.[0].id));
  // Twice in a row is as good as once.
  const third = new Game(mission, site);
  third.resume(again(after.keep()));
  const run = drive(third, 8);
  // Just like a town that has started again without any reload: what stood open then is shut once more.
  before.anew();
  expect(run.state).toBe(drive(before, 8).state);
  // The server believes the run that was interrupted.
  expect(replay(mission, site, again(third.trace.list))?.won).toBe(run.state === 'arrived');
});

test('a case keeps what was found, the filter and the patch', () => {
  const mission = missions.find((m) => m.case)!;
  const ids = siteOf(mission).map.junctions.map((j) => j.id);
  const before = new Desk(mission, ids, true);
  before.found.pop();
  before.filter = 'ip=1';
  const spot = Object.keys(before.patch)[0];
  before.choose(spot, 1);
  const after = new Desk(mission, ids);
  after.resume(again(before.keep()));
  expect(after.found.map((r) => r.tag)).toEqual(before.found.map((r) => r.tag));
  expect(after.question).toBe(before.question);
  expect([after.filter, after.patch[spot]]).toEqual(['ip=1', 1]);
});
