import { expect, test } from 'vitest';
import { freeMission, setupOf, towns, waysOf } from '../src/sandbox';
import { greenAhead } from '../src/city/pilot';
import { toolsOf } from '../src/city/gear';
import { Game } from '../src/game';

test.each(towns.map((c) => [c.id, c] as const))('sandbox %s: every way and every device works', (_, city) => {
  let home = 0;
  for (let way = 0; way < waysOf(city); way++) {
    const m = freeMission({ ...setupOf(city), way });
    const g = new Game(m, m.site!);
    for (const tool of toolsOf(m)) expect(g.owns(tool)).toBe(true);
    for (const b of g.world.gear.bridges) expect(g.fire('bridge', b.id)).toBe('done');
    for (const s of g.world.gear.signs) expect(g.fire('sign', s.id)).toBe('done');
    for (const c of g.world.gear.cameras) expect(['done', 'busy']).toContain(g.fire('camera', c.id));
    expect(g.fire('light', city.map.junctions[0].id, 'NS')).toBe('done');
    for (let i = 0; i < 900; i++) g.world.step(1 / 30);
    g.launch();
    const lanes = g.map.routeLanes(g.route);
    for (let i = 0; g.world.running && i < 5400; i++) {
      g.world.step(1 / 30);
      if (i % 8 === 0) greenAhead(g.world, lanes, 7, g.aim);
    }
    if (g.world.run.state === 'arrived') home++;
    expect(g.world.heat).toBe(0);
  }
  // In the old town somebody has to lower the posts as well.
  expect(home).toBeGreaterThanOrEqual(Math.floor(waysOf(city) / 2));
}, 60_000);
