import { ROAD_HALF } from '../city/map';
import { rng } from '../city/rng';
import type { World } from '../city/world';
import type { Site } from '../cities/types';
import { siteOf } from '../cities';
import type { Mission } from '../missions/types';
import { storyOf } from '../story';
import type { Left } from '../story/types';
import type { Ctx } from './aerial';
import { spots } from './devices';

/** What a mission has left in the street. */
export interface Memory {
  mission: Mission;
  left: Left;
  x: number;
  y: number;
}

/** More would be a fair, not a town. */
const MOST = 8;
const KERB = ROAD_HALF + 0.5;

/** One thing for each of the last missions on this map, at the kerb of a street the car has taken. */
export function memories(done: Mission[], site: Site, world: World, busy: { x: number; y: number }[]): Memory[] {
  const out: Memory[] = [];
  const taken = [...busy, ...spots(world), ...site.map.junctions];
  for (const mission of done.filter((m) => siteOf(m).map === site.map).slice(-MOST)) {
    const story = storyOf(mission);
    if (!story) continue;
    const rnd = rng(mission.seed + 77);
    const lanes = site.map.routeLanes(mission.route).slice(1, -1);
    for (let tries = 0; tries < 12; tries++) {
      const lane = lanes[Math.floor(rnd() * lanes.length)];
      const at = lane.len * (0.3 + rnd() * 0.4);
      const side = ROAD_HALF / 2 - KERB;
      // The lane runs on one side of the middle: away from it is the kerb.
      const x = lane.x0 + lane.dx * at + lane.dy * side;
      const y = lane.y0 + lane.dy * at - lane.dx * side;
      if ([...taken, ...out].some((p) => Math.hypot(p.x - x, p.y - y) < 2.4)) continue;
      out.push({ mission, left: story.left, x, y });
      break;
    }
  }
  return out;
}

const box = (g: Ctx, colour: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
};

export function drawMemory(g: Ctx, { left, x, y }: Memory) {
  g.save();
  g.translate(x, y);
  if (left === 'van') {
    box(g, 'rgba(0, 0, 0, .35)', -0.62, -0.24, 1.36, 0.66);
    box(g, '#f0f1ea', -0.68, -0.32, 1.36, 0.64);
    box(g, '#2f3b40', 0.36, -0.25, 0.17, 0.5);
    box(g, '#ffc531', -0.5, -0.08, 0.62, 0.16);
    box(g, '#ff8a2a', -0.12, -0.3, 0.12, 0.6);
  } else if (left === 'cones') {
    for (const [dx, dy] of [[-0.55, 0.05], [0, -0.1], [0.55, 0.05]]) {
      g.fillStyle = 'rgba(0, 0, 0, .35)';
      g.beginPath();
      g.arc(dx + 0.07, dy + 0.08, 0.23, 0, 7);
      g.fill();
      for (const [r, c] of [[0.23, '#ff6a1f'], [0.14, '#fff'], [0.08, '#ff6a1f']] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(dx, dy, r, 0, 7);
        g.fill();
      }
    }
  } else if (left === 'poster') {
    box(g, 'rgba(0, 0, 0, .35)', -0.35, -0.42, 0.84, 1);
    box(g, '#3b4347', -0.44, -0.52, 0.88, 1);
    box(g, '#f7f3e4', -0.37, -0.45, 0.74, 0.86);
    box(g, '#c8281c', -0.28, -0.36, 0.56, 0.24);
    for (let i = 0; i < 3; i++) box(g, '#6a7276', -0.28, -0.02 + i * 0.13, 0.56 - i * 0.1, 0.06);
  } else {
    // A hut with a man in front of it
    box(g, 'rgba(0, 0, 0, .35)', -0.5, -0.42, 0.9, 0.96);
    box(g, '#e8e6da', -0.58, -0.5, 0.84, 0.92);
    box(g, '#2c5b8a', -0.58, -0.5, 0.84, 0.2);
    g.fillStyle = '#1d3554';
    g.beginPath();
    g.ellipse(0.52, 0.12, 0.16, 0.26, 0, 0, 7);
    g.fill();
    g.fillStyle = '#e2b08c';
    g.beginPath();
    g.arc(0.52, 0.12, 0.11, 0, 7);
    g.fill();
  }
  g.restore();
}
