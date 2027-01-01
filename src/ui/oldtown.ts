import type { Site } from '../cities/types';
import { short } from './motion';
import { tramLine, type Post, type Tram } from '../city/gear';
import { edge, ROAD_HALF, turn, type Lane, type Node } from '../city/map';
import { rng } from '../city/rng';
import { LASTS, TRAM } from '../city/world';
import { disc, hsl, tree, type Ctx } from './aerial';

/** Streets for people on foot, grass with rails, and what stands and moves on them. */

const both = (street: string) => {
  const [a, b] = street.split(':');
  return [`${a}>${b}`, `${b}>${a}`];
};
export const walkStreets = ({ walks = [] }: Site) => walks.flatMap((w) => both(w.street));
export const railStreets = ({ rails }: Site) => (rails?.line ?? []).slice(1).flatMap((to, i) => both(`${rails!.line[i]}:${to}`));

/** Draws along a street as if it ran from left to right, its middle line at zero. */
function along(g: Ctx, a: Node, b: Node, draw: (from: number, to: number) => void) {
  g.save();
  g.translate(a.x, a.y);
  g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  draw(edge(a, a.y === b.y ? 'EW' : 'NS'), len - edge(b, a.y === b.y ? 'EW' : 'NS'));
  g.restore();
}

const WALK = ROAD_HALF + 0.42;
/** The bare middle of the street that a car needs, each side of the line. */
const CLEAR = 0.72;

/** Setts in two colours, a gutter down the middle, trees in tubs and tables under canvas. */
export function paintWalks(g: Ctx, { map, walks = [], look }: Site) {
  const rnd = rng(look.seed + 5);
  for (const { street } of walks) {
    const [a, b] = street.split(':').map((id) => map.nodes.get(id)!);
    along(g, a, b, (from, to) => {
      g.fillStyle = '#d8c3a2';
      g.fillRect(from - 0.1, -WALK, to - from + 0.2, WALK * 2);
      // Rows of setts, every stone a little different.
      for (let x = from - 0.1, row = 0; x < to; x += 0.26, row++) {
        for (let y = -WALK + (row % 2) * 0.17; y < WALK - 0.05; y += 0.34) {
          g.fillStyle = hsl([28 + rnd() * 10, 26 + rnd() * 14, 60 + rnd() * 16]);
          g.fillRect(x + 0.02, y + 0.02, 0.22, Math.min(0.3, WALK - y - 0.02));
        }
      }
      // A darker band on each side marks where the tables end.
      g.fillStyle = 'rgba(122, 72, 52, .5)';
      for (const y of [-CLEAR - 0.07, CLEAR - 0.03]) g.fillRect(from, y, to - from, 0.1);
      g.fillStyle = 'rgba(70, 54, 42, .35)';
      g.fillRect(from, -0.05, to - from, 0.1);
      const mid = (from + to) / 2;
      for (const side of [-1, 1]) {
        for (let x = from + 0.7; x < to - 0.5; x += 1.15) {
          if (Math.abs(x - mid) < 0.9) continue;
          const y = side * 0.99;
          if (rnd() < 0.42) {
            g.fillStyle = 'rgba(40, 30, 24, .35)';
            disc(g, x + 0.06, y + 0.07, 0.3);
            g.fillStyle = '#7c5238';
            disc(g, x, y, 0.25);
            tree(g, x, y, 0.27, rnd);
          } else parasol(g, x, y, rnd() < 0.5 ? '#c8503c' : rnd() < 0.5 ? '#3f7f78' : '#d9a441');
        }
      }
    });
  }
}

function parasol(g: Ctx, x: number, y: number, paint: string) {
  const r = 0.34;
  g.fillStyle = 'rgba(40, 30, 24, .35)';
  disc(g, x + 0.09, y + 0.1, r);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#f4ead2' : paint;
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
    g.fill();
  }
  g.fillStyle = '#4a3a2e';
  disc(g, x, y, 0.045);
}

const GAUGE = 0.2;

function sleepers(g: Ctx, l: Lane) {
  g.beginPath();
  g.moveTo(l.x0, l.y0);
  g.lineTo(l.x1, l.y1);
  g.lineCap = 'butt';
  g.setLineDash([0.09, 0.24]);
  g.lineWidth = 0.62;
  g.strokeStyle = 'rgba(74, 60, 46, .6)';
  g.stroke();
  g.setLineDash([]);
}

/** The lanes of the line with their turns, as points with a heading. */
function course(lanes: Lane[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  lanes.forEach((l, i) => {
    const a = Math.atan2(l.dy, l.dx);
    out.push([l.x0, l.y0, a], [l.x1, l.y1, a]);
    const next = lanes[i + 1];
    if (!next) return;
    const t = turn(l, next);
    for (let k = 1; k < 9; k++) out.push(t.at((t.len * k) / 9));
  });
  return out;
}

function steel(g: Ctx, points: [number, number, number][]) {
  for (const [width, paint] of [[0.1, 'rgba(38, 34, 30, .55)'], [0.05, '#c9ced0']] as const) {
    for (const side of [-GAUGE, GAUGE]) {
      g.beginPath();
      points.forEach(([x, y, a], i) => {
        const [px, py] = [x - Math.sin(a) * side, y + Math.cos(a) * side];
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      g.lineWidth = width;
      g.strokeStyle = paint;
      g.stroke();
    }
  }
}

/** A lawn from edge to edge with two tracks in it. At the junctions the rails lie in the asphalt. */
export function paintRails(g: Ctx, site: Site) {
  const { map, rails, look } = site;
  if (!rails) return;
  const rnd = rng(look.seed + 9);
  for (let i = 1; i < rails.line.length; i++) {
    const [a, b] = [rails.line[i - 1], rails.line[i]].map((id) => map.nodes.get(id)!);
    along(g, a, b, (from, to) => {
      g.fillStyle = '#b9b6a6';
      g.fillRect(from, -ROAD_HALF - 0.14, to - from, ROAD_HALF * 2 + 0.28);
      g.fillStyle = hsl([96, 30, 42]);
      g.fillRect(from + 0.1, -ROAD_HALF, to - from - 0.2, ROAD_HALF * 2);
      for (let k = 0; k < (to - from) * 26; k++) {
        g.fillStyle = hsl([88 + rnd() * 24, 30 + rnd() * 14, 36 + rnd() * 16], 0, 0.7);
        g.fillRect(from + 0.12 + rnd() * (to - from - 0.3), -ROAD_HALF + 0.03 + rnd() * (ROAD_HALF * 2 - 0.14), 0.05 + rnd() * 0.07, 0.05);
      }
      // A low hedge between the two directions.
      for (let x = from + 0.5; x < to - 0.4; x += 0.28) {
        g.fillStyle = hsl([104 + rnd() * 14, 30, 27 + rnd() * 9]);
        disc(g, x, (rnd() - 0.5) * 0.06, 0.12 + rnd() * 0.05);
      }
    });
  }
  const there = map.routeLanes(rails.line);
  const back = map.routeLanes([...rails.line].reverse());
  for (const lanes of [there, back]) {
    for (const l of lanes) sleepers(g, l);
    steel(g, course(lanes));
  }
  for (const { id } of rails.points) {
    const { lanes, stop } = tramLine(site, id);
    steel(g, course(lanes.slice(stop)).slice(1));
    // The stop: a platform beside the lawn with a shelter.
    const l = lanes[stop];
    const [x, y] = [l.x1 - l.dx * 1.75, l.y1 - l.dy * 1.75];
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(l.dy, l.dx));
    g.fillStyle = '#cfcbbb';
    g.fillRect(-1.3, 0.48, 2.5, 0.34);
    g.fillStyle = '#e0a52e';
    g.fillRect(-1.3, 0.47, 2.5, 0.05);
    g.fillStyle = 'rgba(20, 30, 30, .4)';
    g.fillRect(-0.62, 0.68, 1.3, 0.5);
    g.fillStyle = '#3d6f73';
    g.fillRect(-0.7, 0.6, 1.3, 0.5);
    g.fillStyle = '#8fc0bf';
    g.fillRect(-0.62, 0.66, 1.14, 0.12);
    g.restore();
  }
}

/** Where the posts stand across the street. */
const ROW = [-0.66, -0.33, 0, 0.33, 0.66];

/** People on foot. They keep to the sides and step back when the posts go down. */
export function drawWalkers(g: Ctx, post: Post, [lane]: Lane[], time: number) {
  const COATS = ['#c2493a', '#2f5d80', '#e3b04b', '#5a7a4c', '#7c4a74', '#e8e2d2', '#3a3f45'];
  const from = Math.min(lane.x0, lane.x1);
  const top = Math.min(lane.y0, lane.y1);
  const len = lane.len;
  const ew = post.axis === 'EW';
  for (let i = 0; i < len * 1.5; i++) {
    const way = i % 2 ? 1 : -1;
    const pace = 0.22 + ((i * 37) % 11) * 0.018;
    const start = (i * 2.399) % len;
    const at = (((start + way * pace * time) % len) + len) % len;
    // Strolling down the middle, or along the side while the way is open.
    const stroll = ((i * 53) % 13) / 13 - 0.5;
    const edge = Math.sign(stroll || 1) * (0.74 + ((i * 29) % 7) * 0.02);
    const off = stroll * 1.2 + (edge - stroll * 1.2) * ease(post.sunk) + Math.sin(time * 0.7 + i * 1.7) * 0.03;
    const middle = ew ? post.y : post.x;
    const [x, y] = ew ? [from + at, middle + off] : [middle + off, top + at];
    g.fillStyle = 'rgba(30, 24, 20, .4)';
    disc(g, x + 0.05, y + 0.06, 0.1);
    const step = Math.sin(time * 9 * pace * 4 + i) * 0.05;
    g.fillStyle = '#2b2a2c';
    if (ew) {
      disc(g, x + step, y - 0.05, 0.045);
      disc(g, x - step, y + 0.05, 0.045);
    } else {
      disc(g, x - 0.05, y + step, 0.045);
      disc(g, x + 0.05, y - step, 0.045);
    }
    g.fillStyle = COATS[i % COATS.length];
    g.beginPath();
    g.ellipse(x, y, ew ? 0.075 : 0.12, ew ? 0.12 : 0.075, 0, 0, 7);
    g.fill();
    g.fillStyle = i % 3 ? '#5b4030' : '#d9b27c';
    disc(g, x, y, 0.06);
  }
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Steel posts in a row: a lit ring around each, red while they are up, green while they are down. */
export function drawPosts(g: Ctx, p: Post, time: number, mine: boolean) {
  const up = 1 - ease(p.sunk);
  const moving = p.sunk > 0 && p.sunk < 1;
  g.save();
  g.translate(p.x, p.y);
  if (p.axis === 'NS') g.rotate(Math.PI / 2);
  // A plate of granite they are let into.
  g.fillStyle = '#8b8a83';
  g.fillRect(-0.3, -WALK + 0.28, 0.6, WALK * 2 - 0.56);
  g.strokeStyle = '#6d6c66';
  g.lineWidth = 0.04;
  g.strokeRect(-0.3, -WALK + 0.28, 0.6, WALK * 2 - 0.56);
  // The warning lines blink while something moves.
  g.fillStyle = moving && Math.floor(time * 6) % 2 ? '#fff3c4' : '#e0a52e';
  for (const x of [-0.27, 0.22]) g.fillRect(x, -WALK + 0.32, 0.05, WALK * 2 - 0.64);
  for (const [i, y] of ROW.entries()) {
    const own = Math.min(1, Math.max(0, up * 1.6 - Math.abs(i - 2) * 0.3));
    // The well in the ground.
    g.fillStyle = '#23282a';
    disc(g, 0, y, 0.15);
    const glow = p.sunk > 0.5 ? '61, 240, 139' : '255, 92, 56';
    const light = g.createRadialGradient(0, y, 0.06, 0, y, 0.5);
    light.addColorStop(0, `rgba(${glow}, ${mine ? 0.75 : 0.5})`);
    light.addColorStop(1, `rgba(${glow}, 0)`);
    g.fillStyle = light;
    g.fillRect(-0.5, y - 0.5, 1, 1);
    g.strokeStyle = `rgb(${glow})`;
    g.lineWidth = 0.045;
    g.beginPath();
    g.arc(0, y, 0.15, 0, Math.PI * 2);
    g.stroke();
    if (own < 0.02) continue;
    // Seen from above and a little from the south: the higher it stands, the longer it looks.
    const tall = own * 0.42;
    const turnBack = p.axis === 'NS';
    const [hx, hy] = turnBack ? [-tall * 0.9, 0] : [0, -tall * 0.9];
    g.strokeStyle = 'rgba(10, 14, 14, .4)';
    g.lineCap = 'round';
    g.lineWidth = 0.2;
    line(g, 0.04, y + 0.03, tall * 0.9, y + (turnBack ? -tall * 0.5 : tall * 0.5));
    g.strokeStyle = '#59636a';
    g.lineWidth = 0.23;
    line(g, 0, y, hx, y + hy);
    g.strokeStyle = '#a9b3b8';
    g.lineWidth = 0.08;
    line(g, turnBack ? 0 : -0.05, y + (turnBack ? -0.05 : 0), hx + (turnBack ? 0 : -0.05), y + hy + (turnBack ? -0.05 : 0));
    g.fillStyle = '#dfe5e6';
    disc(g, hx, y + hy, 0.115);
    g.fillStyle = '#ff5c38';
    disc(g, hx, y + hy, 0.06);
  }
  g.lineCap = 'butt';
  g.restore();
}

function line(g: Ctx, x0: number, y0: number, x1: number, y1: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/** The place on the trail this far behind the nose. */
function behind(trail: Tram['trail'], far: number): [number, number] {
  let left = far;
  for (let i = 1; i < trail.length; i++) {
    const [a, b] = [trail[i - 1], trail[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d >= left) {
      const k = d ? left / d : 0;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    left -= d;
  }
  const [x, y] = trail[trail.length - 1];
  return [x, y];
}

/** Three sections on two joints, each following the one in front round the corner. */
export function drawTram(g: Ctx, tram: Tram, time: number) {
  if (!tram.car) return;
  const NOSE = 0.42;
  const long = (TRAM + 0.25) / 3;
  const lag = short(tram.car.v);
  const parts = [0, 1, 2].map((i) => [behind(tram.trail, lag + i * long), behind(tram.trail, lag + (i + 1) * long)] as const);
  const stuck = tram.stage === 'stuck';
  for (const shade of [true, false]) {
    for (const [i, [front, back]] of parts.entries()) {
      const a = Math.atan2(front[1] - back[1], front[0] - back[0]);
      const len = Math.hypot(front[0] - back[0], front[1] - back[1]);
      g.save();
      g.translate((front[0] + back[0]) / 2 + (shade ? 0.1 : 0), (front[1] + back[1]) / 2 + (shade ? 0.13 : 0));
      g.rotate(a);
      const [x0, x1] = [-len / 2 - (i === 2 ? 0.1 : -0.04), len / 2 + (i === 0 ? NOSE : -0.04)];
      if (shade) {
        g.fillStyle = 'rgba(0, 0, 0, .38)';
        g.beginPath();
        g.roundRect(x0, -0.33, x1 - x0, 0.66, 0.1);
        g.fill();
        g.restore();
        continue;
      }
      // The bellows
      g.fillStyle = '#2a2f31';
      if (i) g.fillRect(x1 - 0.04, -0.22, 0.16, 0.44);
      g.fillStyle = '#c33b2e';
      g.beginPath();
      g.roundRect(x0, -0.33, x1 - x0, 0.66, i === 0 ? [0.06, 0.24, 0.24, 0.06] : i === 2 ? [0.2, 0.06, 0.06, 0.2] : 0.06);
      g.fill();
      g.fillStyle = '#f3ead3';
      g.fillRect(x0 + 0.1, -0.22, x1 - x0 - (i === 0 ? 0.3 : 0.18), 0.44);
      g.fillStyle = '#9fa9a8';
      g.fillRect(-0.22, -0.13, 0.4, 0.26);
      g.fillStyle = '#ffdf94';
      for (let w = x0 + 0.14; w < x1 - (i === 0 ? 0.3 : 0.14); w += 0.19) for (const y of [-0.305, 0.25]) g.fillRect(w, y, 0.12, 0.055);
      if (i === 1) {
        // The pantograph
        g.strokeStyle = '#2a2f31';
        g.lineWidth = 0.035;
        for (const s of [-1, 1]) line(g, -0.16, 0.1 * s, 0.16, -0.1 * s);
        line(g, 0.17, -0.2, 0.17, 0.2);
      }
      if (i === 0) {
        g.fillStyle = '#26343a';
        g.fillRect(x1 - 0.18, -0.21, 0.1, 0.42);
        g.fillStyle = '#fff3c4';
        for (const y of [-0.19, 0.19]) disc(g, x1 - 0.03, y, 0.05);
      }
      if (stuck && i !== 1 && Math.floor(time * 2.4) % 2) {
        g.fillStyle = '#ffc531';
        for (const y of [-0.3, 0.3]) disc(g, i ? x0 + 0.06 : x1 - 0.14, y, 0.09);
      }
      g.restore();
    }
  }
}

/** How much of the blockade is left, 0 to 1. */
export const stuckFor = (tram: Tram) => (tram.stage === 'stuck' ? tram.left / LASTS.tram : 0);

/** The tongue of the points: straight on, or round the corner for the one that is coming. */
export function drawPoints(g: Ctx, tram: Tram, time: number, paint: string) {
  const { stop, line } = tram;
  const next = line[line.indexOf(stop) + 1];
  const t = turn(stop, next);
  const on = tram.stage === 'rolling' || tram.stage === 'stuck' || tram.stage === 'leaving';
  g.setLineDash([0.22, 0.16]);
  g.lineDashOffset = on ? -time * 0.9 : 0;
  g.lineWidth = 0.13;
  g.strokeStyle = on ? '#3df08b' : paint;
  g.beginPath();
  g.moveTo(stop.x1, stop.y1);
  for (let k = 1; k <= 8; k++) {
    const [x, y] = t.at((t.len * k) / 8);
    g.lineTo(x, y);
  }
  g.stroke();
  g.setLineDash([]);
}
