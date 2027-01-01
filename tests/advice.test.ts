import { describe, expect, it } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { toolsOf, type Tool } from '../src/city/gear';
import type { RunState } from '../src/city/world';
import { Game } from '../src/game';
import { advice } from '../src/ui/advice';
import { solutions } from './solutions';

/** How a tip gives away which thing it is about. */
const NAMES: Partial<Record<Tool, RegExp>> = { camera: /recording|запись/i, light: /switch (earlier|only|a light)|the lights are against|control of the lights|переключай|до светофоров|светофорами|светофоры никто/i };
const ENDS: RunState[] = ['stopped', 'caught', 'late', 'seen', 'noticed', 'arrived'];

describe('tips after a run', () => {
  const played = missions.filter((m) => !m.case);

  it.each(played.map((m) => [m.id, m] as const))('%s: names only what can be used there', (_, mission) => {
    const tools = toolsOf(mission);
    const fresh = new Game(mission, siteOf(mission));
    const solved = new Game(mission, siteOf(mission));
    solutions[mission.id]?.(solved);
    for (const game of [fresh, solved]) {
      for (const state of ENDS) {
        const cameras = state === 'seen' ? game.world.gear.cameras.map((c) => c.id) : [''];
        for (const at of cameras) {
          const { en, ru } = advice(game, state, at);
          for (const [tool, name] of Object.entries(NAMES) as [Tool, RegExp][]) {
            if (tools.includes(tool)) continue;
            expect(en, state).not.toMatch(name);
            expect(ru, state).not.toMatch(name);
          }
        }
      }
    }
  });

  it('sends the car round a camera that is on no network', () => {
    const mission = missions.find((m) => m.id === 'folder')!;
    const game = new Game(mission, siteOf(mission));
    solutions.folder(game);
    expect(advice(game, 'seen', 'C1').en).toMatch(/go round the camera/);
  });
});
