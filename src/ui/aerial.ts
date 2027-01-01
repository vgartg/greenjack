import { FOOTPRINT, type Hsl, type Landmark, type Look, type Site, type Style } from '../cities/types';
import type { Placed } from '../city/places';
import { edge, halfOf, HEIGHT, RING, ROAD_HALF, ROW, WIDTH, type CityMap, type Node } from '../city/map';
import { rng, type Rng } from '../city/rng';
import { DEEP, LONG, stopsOf, type Stop } from '../city/stops';
import { inside, type Point } from '../city/shapes';
import { drawLandmark, landmarkLights } from './landmarks';
import { drawPlace } from './places';
import { paintRails, paintWalks, railStreets, walkStreets } from './oldtown';

export type Ctx = CanvasRenderingContext2D;

/** The sun stands in the north-west, so shadows fall to the lower right. One storey throws 0.16 of a tile. */
export const SHADOW = 0.16;

export const hsl = ([h, s, l]: Hsl, dl = 0, a = 1) => `hsl(${h} ${s}% ${Math.max(0, Math.min(100, l + dl))}% / ${a})`;

export function disc(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function trace(g: Ctx, shape: Point[]) {
  g.beginPath();
  shape.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

/** Paints a place as a pilot would see it: ground, water, streets, roofs, trees and light. */
export function paintAerial(g: Ctx, site: Site, places: Placed[] = []) {
  const { map, look } = site;
  const rnd = rng(look.seed);
  paintLand(g, look, rnd);
  for (const area of look.areas) {
    if (area.kind === 'water') paintWater(g, area.shape, look, rnd);
    else if (area.kind === 'mountain') paintMountain(g, area.shape, look);
    else paintArea(g, area.shape, area.kind, look, rnd);
  }
  const taken = new Taken(map, look);
  for (const { box: b } of places) taken.reserve(...b);
  const stops = stopsOf(site, places);
  for (const { paint } of stops) taken.reserve(...paint.box);
  const houses = build(taken, look, rnd);
  paintLots(g, houses, look);
  for (const l of look.landmarks) if (l.kind === 'runway' || l.kind === 'salt') drawLandmark(g, l);
  paintStreets(g, map, look, new Set([...walkStreets(site), ...railStreets(site)]));
  for (const stop of stops) paintStop(g, stop);
  paintWalks(g, site);
  paintRails(g, site);
  paintShadows(g, houses);
  for (const b of houses) paintHouse(g, b, look, rnd);
  for (const l of look.landmarks) if (l.kind !== 'runway' && l.kind !== 'salt') drawLandmark(g, l);
  for (const p of places) drawPlace(g, p);
  paintTrees(g, taken, look, rnd);
  if (look.light !== 'day') paintDark(g, map, look, houses, places, rnd);
}

function paintLand(g: Ctx, look: Look, rnd: Rng) {
  g.fillStyle = hsl(look.land);
  g.fillRect(0, 0, WIDTH, HEIGHT);
  // Soft patches keep the ground from looking like a filled rectangle.
  for (let i = 0; i < 260; i++) {
    g.fillStyle = hsl(look.land, rnd() < 0.5 ? 5 : -6, 0.16);
    g.beginPath();
    g.ellipse(rnd() * WIDTH, rnd() * HEIGHT, 0.6 + rnd() * 2.2, 0.4 + rnd() * 1.3, rnd() * 3, 0, 7);
    g.fill();
  }
}

const seaOf = (look: Look): Hsl => (look.light === 'dusk' ? [214, 24, 50] : look.snow ? [200, 30, 62] : [197, 40, 47]);
export const sea = (look: Look) => hsl(seaOf(look));

function paintWater(g: Ctx, shape: Point[], look: Look, rnd: Rng) {
  const sea = seaOf(look);
  trace(g, shape);
  // Embankment, then the water, darker towards the middle.
  g.lineJoin = 'round';
  g.strokeStyle = look.areas.some((a) => a.kind === 'sand') ? '#efe2bd' : hsl([70, 8, 80]);
  g.lineWidth = 0.55;
  g.stroke();
  g.fillStyle = hsl(sea, 7);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = hsl(sea);
  g.fillRect(-2, -2, WIDTH + 4, HEIGHT + 4);
  for (const [width, dl] of [[2.6, 2], [1.5, 5], [0.7, 9]] as const) {
    g.strokeStyle = hsl(sea, dl, 0.6);
    g.lineWidth = width;
    trace(g, shape);
    g.stroke();
  }
  g.lineCap = 'round';
  g.lineWidth = 0.05;
  for (let i = 0; i < 900; i++) {
    const x = rnd() * WIDTH;
    const y = rnd() * HEIGHT;
    if (!inside(shape, x, y)) continue;
    g.strokeStyle = hsl(sea, rnd() < 0.6 ? 14 : -7, 0.55);
    const w = 0.2 + rnd() * 0.35;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - 0.1, x + w, y);
    g.stroke();
  }
  g.lineCap = 'butt';
  g.restore();
}

function paintArea(g: Ctx, shape: Point[], kind: 'park' | 'field' | 'sand' | 'paved', look: Look, rnd: Rng) {
  const colours: Record<typeof kind, Hsl> = {
    park: look.snow ? [190, 14, 72] : [96, 31, 45],
    field: [88, 26, 47],
    sand: [44, 52, 80],
    paved: [48, 5, 60],
  };
  const c = colours[kind];
  trace(g, shape);
  g.fillStyle = hsl(c);
  g.fill();
  if (kind === 'sand') return;
  g.save();
  g.clip();
  const xs = shape.map((p) => p[0]);
  const ys = shape.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (kind === 'field') {
    // Mown stripes.
    for (let x = x0; x < x1; x += 1.6) {
      g.fillStyle = hsl(c, 4, 0.7);
      g.fillRect(x, y0, 0.8, y1 - y0);
    }
  } else if (kind === 'paved') {
    g.strokeStyle = hsl(c, -5, 0.5);
    g.lineWidth = 0.04;
    for (let x = Math.ceil(x0); x < x1; x += 2) g.strokeRect(x, y0 - 1, 2, y1 - y0 + 2);
  } else {
    for (let i = 0; i < 70; i++) {
      g.fillStyle = hsl(c, rnd() < 0.5 ? 6 : -5, 0.3);
      disc(g, x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.3 + rnd() * 0.9);
    }
    // Two winding paths that cross in the middle.
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    g.strokeStyle = look.snow ? '#c9d3da' : '#ddd0a6';
    g.lineWidth = 0.3;
    g.beginPath();
    g.moveTo(x0 - 0.5, my - 1.2);
    g.bezierCurveTo(mx - 1, y0 + 0.4, mx + 0.4, y1 - 0.4, x1 + 0.5, my + 0.9);
    g.moveTo(mx - 1.2, y0 - 0.5);
    g.bezierCurveTo(x1 - 0.6, my - 1, x0 + 0.6, my + 1, mx + 1, y1 + 0.5);
    g.stroke();
  }
  g.restore();
}

/** Relief from a height field, lit from the north-west. */
function paintMountain(g: Ctx, shape: Point[], look: Look) {
  const xs = shape.map((p) => p[0]);
  const ys = shape.map((p) => p[1]);
  const x0 = Math.min(...xs) - 0.5;
  const y0 = Math.min(...ys) - 0.5;
  const w = Math.max(...xs) - x0 + 0.5;
  const h = Math.max(...ys) - y0 + 0.5;
  const DENSITY = 12;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * DENSITY);
  canvas.height = Math.round(h * DENSITY);
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(canvas.width, canvas.height);
  const [cx, cy] = [x0 + w / 2, y0 + h / 2];
  const lattice = rng(look.seed);
  const grid = Array.from({ length: 4096 }, () => lattice());
  const value = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const ease = (t: number) => t * t * (3 - 2 * t);
    const [u, v] = [ease(x - i), ease(y - j)];
    const at = (a: number, b: number) => grid[((a & 63) << 6) | (b & 63)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  // Folded noise: valleys are round, ridges are sharp.
  const noise = (x: number, y: number) =>
    [0.72, 0.2, 0.06].reduce((n, size, i) => n + size * Math.abs(value((x + y * 0.6) * 0.42 * 2 ** i, (y - x * 0.35) * 0.62 * 2 ** i + i * 9) * 2 - 1) * 2, 0);
  const height = (x: number, y: number) => {
    const r = Math.hypot((x - cx) / (w / 2), (y - cy) / (h / 2));
    const base = Math.max(0, 1 - r);
    return base * 4.6 - noise(x, y) * Math.min(1, base * 3) * 1.25;
  };
  const top = height(cx, cy);
  for (let py = 0; py < canvas.height; py++) {
    for (let px = 0; px < canvas.width; px++) {
      const x = x0 + px / DENSITY;
      const y = y0 + py / DENSITY;
      if (!inside(shape, x, y)) continue;
      const z = height(x, y);
      const slope = (z - height(x - 0.1, y)) * 3.4 + (z - height(x, y - 0.1)) * 3.4;
      const light = Math.max(-1, Math.min(1, slope));
      const snowLine = look.snow ? 0.9 : top * 0.56 + noise(x * 1.3, y * 1.3) * 0.9;
      const [r, gr, b] = z > snowLine ? [226, 233, 240] : z > 0.9 ? [139, 135, 132] : [112, 124, 98];
      const k = 0.8 + light * 0.3;
      const i = (py * canvas.width + px) * 4;
      image.data[i] = r * k;
      image.data[i + 1] = gr * k;
      image.data[i + 2] = b * (k + 0.03);
      image.data[i + 3] = 255 * Math.min(1, Math.max(0, z) * 2.4);
    }
  }
  c.putImageData(image, 0, 0);
  g.drawImage(canvas, x0, y0, w, h);
}

/* Streets */

function paintStreets(g: Ctx, { streets, lanes, junctions, nodes }: CityMap, look: Look, plain: ReadonlySet<string>) {
  const water = look.areas.filter((a) => a.kind === 'water').map((a) => a.shape);
  const wet = (x: number, y: number) => water.some((s) => inside(s, x, y));
  const lines = (more: number, colour: string, off = 0) => {
    g.fillStyle = colour;
    for (const [a, b] of streets) {
      const half = halfOf(a, b) + more;
      // At its ends a street goes as far as the one across is wide.
      const [p, q] = [a, b].map((n) => ((a.y === b.y ? n.ns : n.ew) ?? ROAD_HALF) + more);
      if (a.y === b.y) g.fillRect(a.x - p + off, a.y - half + off, b.x - a.x + p + q, half * 2);
      else g.fillRect(a.x - half + off, a.y - p + off, half * 2, b.y - a.y + p + q);
    }
  };
  // Bridges throw a shadow on the water.
  g.fillStyle = 'rgba(12, 32, 40, .35)';
  eachWetPart(streets, wet, (x, y, w, h) => g.fillRect(x + 0.35, y + 0.4, w, h));
  const pavement = look.snow ? '#dfe6ea' : '#c8c5b8';
  const rounds = junctions.filter((j) => j.round);
  lines(0.42, pavement);
  g.fillStyle = pavement;
  for (const j of rounds) disc(g, j.x, j.y, RING + 1.02);
  lines(0, '#4c5052');
  g.fillStyle = '#4c5052';
  for (const j of rounds) disc(g, j.x, j.y, RING + 0.62);
  // Rounded kerbs at the corners of a junction.
  const R = 0.5;
  for (const j of junctions) {
    if (j.round) continue;
    const arm = (dx: number, dy: number) => [...lanes.values()].some((l) => l.from === j.id && l.dx === dx && l.dy === dy);
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!arm(dx, 0) || !arm(0, dy)) continue;
      const x = j.x + dx * (j.ns ?? ROAD_HALF);
      const y = j.y + dy * (j.ew ?? ROAD_HALF);
      g.fillStyle = '#4c5052';
      g.beginPath();
      g.moveTo(x - dx * 0.02, y - dy * 0.02);
      g.lineTo(x + dx * R, y - dy * 0.02);
      g.quadraticCurveTo(x, y, x - dx * 0.02, y + dy * R);
      g.fill();
    }
  }
  // Worn wheel tracks.
  g.fillStyle = 'rgba(255, 255, 255, .035)';
  for (const l of lanes.values()) {
    const back = (l.axis === 'EW' ? -l.dx : l.dy) * ROW;
    for (const o of Array.from({ length: l.rows }, (_, i) => [back * i - 0.16, back * i + 0.16]).flat()) {
      if (l.axis === 'EW') g.fillRect(Math.min(l.x0, l.x1), l.y0 + o - 0.05, l.len, 0.1);
      else g.fillRect(l.x0 + o - 0.05, Math.min(l.y0, l.y1), 0.1, l.len);
    }
  }
  g.strokeStyle = '#d9d8cc';
  g.lineWidth = 0.06;
  g.setLineDash([0.5, 0.45]);
  for (const [a, b] of streets) {
    if (plain.has(`${a.id}>${b.id}`) || !lanes.has(`${a.id}>${b.id}`) || !lanes.has(`${b.id}>${a.id}`)) continue;
    const ew = a.y === b.y;
    const [from, to] = [a, b].map((n) => edge(n, ew ? 'EW' : 'NS') && edge(n, ew ? 'EW' : 'NS') + 0.75);
    const wide = halfOf(a, b) > ROAD_HALF;
    // Two unbroken lines keep the directions of an avenue apart.
    g.setLineDash(wide ? [] : [0.5, 0.45]);
    for (const o of wide ? [-0.07, 0.07] : [0]) {
      g.beginPath();
      g.moveTo(a.x + (ew ? from : o), a.y + (ew ? o : from));
      g.lineTo(b.x - (ew ? to : -o), b.y - (ew ? -o : to));
      g.stroke();
    }
  }
  // Between two rows that go the same way.
  g.setLineDash([0.34, 0.62]);
  g.lineWidth = 0.05;
  for (const l of lanes.values()) {
    const [a, b] = [l.from, l.to].map((n) => (nodes.get(n)!.gate ? 0 : 0.75));
    for (let row = 1; row < l.rows; row++) {
      const [x, y] = [l.dy * ROW * (row - 0.5), -l.dx * ROW * (row - 0.5)];
      g.beginPath();
      g.moveTo(l.x0 + x + l.dx * a, l.y0 + y + l.dy * a);
      g.lineTo(l.x1 + x - l.dx * b, l.y1 + y - l.dy * b);
      g.stroke();
    }
  }
  g.setLineDash([]);
  // Zebra crossings behind the stop line.
  g.fillStyle = 'rgba(236, 235, 224, .82)';
  for (const l of lanes.values()) {
    const j = nodes.get(l.to)!;
    if (j.gate || plain.has(l.key)) continue;
    const half = (l.axis === 'EW' ? j.ew : j.ns) ?? ROAD_HALF;
    for (let o = -half + 0.14; o < half; o += 0.4) {
      const at = edge(j, l.axis) + 0.22;
      if (l.axis === 'EW') g.fillRect(j.x - l.dx * at - (l.dx > 0 ? 0.42 : 0), j.y + o, 0.42, 0.22);
      else g.fillRect(j.x + o, j.y - l.dy * at - (l.dy > 0 ? 0.42 : 0), 0.22, 0.42);
    }
  }
  // Arrows where everybody goes the same way.
  for (const l of lanes.values()) {
    if (lanes.has(`${l.to}>${l.from}`) || plain.has(l.key)) continue;
    const n = Math.max(2, Math.round(l.len / 2.4));
    for (let i = 0; i < n * 2; i++) {
      const s = (l.len * ((i >> 1) + 0.5)) / n;
      const side = (i % 2) * ROW;
      g.save();
      g.translate(l.x0 + l.dx * s + l.dy * side, l.y0 + l.dy * s - l.dx * side);
      g.scale(0.8, 0.8);
      g.rotate(Math.atan2(l.dy, l.dx));
      g.beginPath();
      g.moveTo(-0.55, -0.07);
      g.lineTo(0.1, -0.07);
      g.lineTo(0.1, -0.24);
      g.lineTo(0.55, 0);
      g.lineTo(0.1, 0.24);
      g.lineTo(0.1, 0.07);
      g.lineTo(-0.55, 0.07);
      g.fill();
      g.restore();
    }
  }
  for (const j of rounds) paintIsland(g, j, look);
  // Railings of the bridges.
  eachWetPart(streets, wet, (x, y, w, h) => {
    g.fillStyle = '#eceadd';
    if (w > h) for (const s of [y, y + h - 0.16]) g.fillRect(x, s, w, 0.16);
    else for (const s of [x, x + w - 0.16]) g.fillRect(s, y, 0.16, h);
  });
}


/** A bay beside the street, a zigzag on it, and a glass shelter on the pavement. */
function paintStop(g: Ctx, { lane, paint: { x, y } }: Stop) {
  g.save();
  g.translate(x, y);
  // The street is above, the pavement below.
  g.rotate(Math.atan2(lane.dy, lane.dx));
  const top = -0.45;
  const half = LONG / 2;
  g.fillStyle = '#4c5052';
  g.beginPath();
  g.moveTo(-half - 0.35, top - 0.02);
  g.lineTo(-half + 0.1, top + DEEP);
  g.lineTo(half - 0.1, top + DEEP);
  g.lineTo(half + 0.35, top - 0.02);
  g.fill();
  g.strokeStyle = '#f0c93a';
  g.lineWidth = 0.05;
  g.setLineDash([0.16, 0.12]);
  g.strokeRect(-half + 0.15, top + 0.03, LONG - 0.3, DEEP - 0.1);
  g.setLineDash([]);
  g.fillStyle = 'rgba(0, 0, 0, .28)';
  g.fillRect(-0.72 + 0.08, top + DEEP + 0.14, 1.3, 0.32);
  g.fillStyle = '#9fc3c8';
  g.fillRect(-0.72, top + DEEP + 0.06, 1.3, 0.3);
  g.fillStyle = '#37474b';
  g.fillRect(-0.72, top + DEEP + 0.3, 1.3, 0.06);
  // The board with the letter of the stop.
  g.fillStyle = '#1e6fb8';
  g.fillRect(0.78, top + DEEP + 0.04, 0.26, 0.26);
  g.fillStyle = '#fff';
  g.fillRect(0.84, top + DEEP + 0.1, 0.14, 0.14);
  g.restore();
}

/** Grass in the middle of a roundabout, with a kerb, flowers and a mast. */
function paintIsland(g: Ctx, { x, y }: Node, look: Look) {
  const r = RING - 0.52;
  g.strokeStyle = 'rgba(236, 235, 224, .55)';
  g.lineWidth = 0.06;
  g.setLineDash([0.3, 0.3]);
  g.beginPath();
  g.arc(x, y, RING + 0.5, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#e4e1d2';
  disc(g, x, y, r + 0.1);
  g.fillStyle = look.snow ? '#dbe3e6' : hsl([96, 31, 42]);
  disc(g, x, y, r);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i % 2 ? '#d8605a' : '#f0d264';
    disc(g, x + Math.cos(i * 0.6283) * r * 0.66, y + Math.sin(i * 0.6283) * r * 0.66, 0.085);
  }
  g.fillStyle = 'rgba(0, 0, 0, .3)';
  disc(g, x + 0.1, y + 0.1, 0.2);
  g.fillStyle = '#c9ccc0';
  disc(g, x, y, 0.19);
  g.fillStyle = '#8d958c';
  disc(g, x, y, 0.08);
}

/** Pieces of streets above water, half a tile long. */
function eachWetPart(streets: CityMap['streets'], wet: (x: number, y: number) => boolean, draw: (x: number, y: number, w: number, h: number) => void) {
  for (const [a, b] of streets) {
    const half = halfOf(a, b) + 0.42;
    const ew = a.y === b.y;
    const [from, to] = ew ? [a.x + edge(a, 'EW'), b.x - edge(b, 'EW')] : [a.y + edge(a, 'NS'), b.y - edge(b, 'NS')];
    let start: number | null = null;
    for (let i = from; ; i += 0.25) {
      const over = i < to && (ew ? wet(i, a.y - 1.2) && wet(i, a.y + 1.2) : wet(a.x - 1.2, i) && wet(a.x + 1.2, i));
      if (over && start === null) start = i;
      if (!over && start !== null) {
        const [s, e] = [start - 0.3, i + 0.3];
        if (ew) draw(s, a.y - half, e - s, half * 2);
        else draw(a.x - half, s, half * 2, e - s);
        start = null;
      }
      if (i >= to) break;
    }
  }
}

/* Houses */

type Roof = 'gable' | 'hip' | 'flat' | 'court' | 'tower' | 'saw' | 'boxes' | 'cars';

export interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Storeys. */
  tall: number;
  roof: Roof;
  colour: Hsl;
  style: Style;
}

const CELL = 0.5;
const COLUMNS = WIDTH / CELL;
const LINES = HEIGHT / CELL;

/** Which half tiles are free. */
class Taken {
  private cells = new Uint8Array(COLUMNS * LINES);

  constructor(map: CityMap, look: Look) {
    const closed = look.areas.filter((a) => a.kind !== 'paved').map((a) => a.shape);
    for (let y = 0; y < LINES; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        const [px, py] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
        const hit = look.areas.some((a, i) => a.kind !== 'paved' && inside(a.shape, px, py) && i >= 0);
        if (hit) this.cells[y * COLUMNS + x] = 1;
      }
    }
    // A margin around shores and parks.
    for (const shape of closed) for (const [x, y] of shape) this.reserve(x - 0.5, y - 0.5, x + 0.5, y + 0.5);
    for (const [a, b] of map.streets) {
      const half = halfOf(a, b) + 0.6;
      this.reserve(a.x - half, a.y - half, b.x + half, b.y + half);
    }
    for (const j of map.junctions) if (j.round) this.reserve(j.x - 2.5, j.y - 2.5, j.x + 2.5, j.y + 2.5);
    for (const l of look.labels) this.reserve(l.x - 2.2, l.y - 0.5, l.x + 2.2, l.y + 0.5);
    for (const l of look.landmarks) {
      let [w, h] = FOOTPRINT[l.kind];
      if ((l.turn ?? 0) % 2) [w, h] = [h, w];
      this.reserve(l.x - w / 2, l.y - h / 2, l.x + w / 2, l.y + h / 2);
    }
  }

  reserve(x0: number, y0: number, x1: number, y1: number) {
    for (let y = Math.max(0, Math.floor(y0 / CELL + 0.01)); y < Math.min(LINES, y1 / CELL - 0.01); y++) {
      for (let x = Math.max(0, Math.floor(x0 / CELL + 0.01)); x < Math.min(COLUMNS, x1 / CELL - 0.01); x++) this.cells[y * COLUMNS + x] = 1;
    }
  }

  free(x0: number, y0: number, w: number, h: number): boolean {
    if (x0 < -0.01 || y0 < -0.01 || x0 + w > WIDTH || y0 + h > HEIGHT) return false;
    for (let y = Math.round(y0 / CELL); y < Math.round((y0 + h) / CELL); y++) {
      for (let x = Math.round(x0 / CELL); x < Math.round((x0 + w) / CELL); x++) if (this.cells[y * COLUMNS + x]) return false;
    }
    return true;
  }
}

interface Plan {
  /** Sizes to try, the first that fits wins. The order is shuffled a little. */
  sizes: [number, number][];
  gap: number;
  skip: number;
  tall: [number, number];
  roofs: Roof[];
  colours: Hsl[];
}

const TILES: Hsl[] = [[14, 52, 52], [18, 48, 57], [10, 44, 46], [24, 44, 58], [30, 26, 52]];
const PLANS: Record<Exclude<Style, 'empty'>, Plan> = {
  old: {
    sizes: [[3.5, 3], [3, 1.5], [1.5, 3], [2.5, 1.5], [1.5, 2], [1.5, 1.5], [1, 1.5], [1, 1]],
    gap: 0,
    skip: 0.06,
    tall: [2, 3],
    roofs: ['gable', 'gable', 'hip'],
    colours: TILES,
  },
  houses: {
    sizes: [[1.5, 1], [1, 1.5], [1.5, 1.5], [1, 1]],
    gap: 0.5,
    skip: 0.2,
    tall: [1, 2],
    roofs: ['hip', 'gable', 'hip'],
    colours: [...TILES, [210, 14, 48], [96, 12, 44]],
  },
  slabs: {
    sizes: [[4, 1], [1, 4], [3, 1], [1, 3], [2, 1], [1, 2]],
    gap: 1,
    skip: 0.04,
    tall: [4, 6],
    roofs: ['flat'],
    colours: [[48, 8, 72], [30, 12, 66], [200, 8, 66], [40, 16, 76]],
  },
  offices: {
    sizes: [[3, 3], [2.5, 2.5], [2, 3], [3, 2], [2, 2], [1.5, 2], [1.5, 1.5]],
    gap: 0.5,
    skip: 0.04,
    tall: [5, 9],
    roofs: ['tower', 'court', 'flat', 'tower'],
    colours: [[205, 16, 62], [40, 10, 74], [195, 20, 52], [28, 18, 64]],
  },
  towers: {
    sizes: [[2.5, 2.5], [2, 2.5], [2.5, 2], [2, 2], [1.5, 2], [1.5, 1.5], [1, 1.5]],
    gap: 0.5,
    skip: 0.03,
    tall: [7, 12],
    roofs: ['tower', 'tower', 'flat', 'tower', 'court'],
    colours: [[212, 26, 46], [200, 20, 58], [222, 18, 38], [36, 20, 62], [180, 14, 52]],
  },
  sheds: {
    sizes: [[5, 3], [4, 2.5], [3, 3], [3, 2], [2, 2], [2, 1.5]],
    gap: 0.5,
    skip: 0.03,
    tall: [2, 3],
    roofs: ['saw', 'saw', 'flat'],
    colours: [[206, 14, 58], [20, 26, 52], [90, 8, 56], [44, 12, 64]],
  },
  boxes: {
    sizes: [[4, 1], [3, 1], [2, 1]],
    gap: 0.5,
    skip: 0.05,
    tall: [2, 3],
    roofs: ['boxes'],
    colours: [[8, 58, 46]],
  },
};

/** Fills the free ground with houses that suit their quarter. */
function build(taken: Taken, look: Look, rnd: Rng): House[] {
  const out: House[] = [];
  for (let y = 0; y < HEIGHT; y += CELL) {
    for (let x = 0; x < WIDTH; x += CELL) {
      if (!taken.free(x, y, 1, 1)) continue;
      const style = styleAt(look, x, y);
      if (style === 'empty') continue;
      const plan = PLANS[style];
      if (rnd() < plan.skip) {
        taken.reserve(x, y, x + 1, y + 1);
        continue;
      }
      const sizes = rnd() < 0.55 ? plan.sizes : plan.sizes.slice(1 + Math.floor(rnd() * (plan.sizes.length - 1)));
      const size = [...sizes, ...plan.sizes].find(([w, h]) => taken.free(x, y, w, h));
      if (!size) continue;
      const [w, h] = size;
      taken.reserve(x, y, x + w + plan.gap, y + h + plan.gap);
      const big = Math.min(w, h) >= 2;
      let roof = plan.roofs[Math.floor(rnd() * plan.roofs.length)];
      if (style === 'old' && w >= 3 && h >= 2.5) roof = 'court';
      if (roof === 'court' && !big) roof = 'flat';
      out.push({
        x,
        y,
        w,
        h,
        roof,
        style,
        tall: plan.tall[0] + rnd() * (plan.tall[1] - plan.tall[0]),
        colour: plan.colours[Math.floor(rnd() * plan.colours.length)],
      });
    }
  }
  // Whatever is left between big buildings becomes a car park, a shed or a hedge.
  for (let y = 0; y < HEIGHT; y += CELL) {
    for (let x = 0; x < WIDTH; x += CELL) {
      const style = styleAt(look, x, y);
      if (style === 'empty' || style === 'houses' || !taken.free(x, y, 1.5, 1) || rnd() < 0.35) continue;
      const w = taken.free(x, y, 2.5, 1) ? 2.5 : 1.5;
      taken.reserve(x, y, x + w, y + 1);
      const paint = PLANS[style].colours[Math.floor(rnd() * PLANS[style].colours.length)];
      out.push({ x, y, w, h: 1, style, tall: 0, roof: 'cars', colour: paint });
    }
  }
  return out;
}

const styleAt = (look: Look, x: number, y: number): Style =>
  look.zones?.find(({ box: b }) => x >= b[0] && y >= b[1] && x < b[2] && y < b[3])?.style ?? look.style;

/** Yards: gardens around houses, pavement around the rest. */
function paintLots(g: Ctx, houses: House[], look: Look) {
  for (const { x, y, w, h, style } of houses) {
    const m = style === 'houses' ? 0.35 : 0.28;
    g.fillStyle = look.snow
      ? 'rgba(236, 242, 246, .5)'
      : style === 'houses'
        ? hsl([94, 32, 52], 0, 0.75)
        : style === 'boxes'
          ? 'rgba(90, 92, 92, .25)'
          : hsl([44, 10, 72], 0, 0.6);
    g.fillRect(x - m, y - m, w + m * 2, h + m * 2);
  }
}

function paintShadows(g: Ctx, houses: House[]) {
  g.fillStyle = 'rgba(28, 34, 44, .38)';
  // One path, so that overlapping shadows do not add up.
  g.beginPath();
  for (const { x, y, w, h, tall } of houses) {
    const [a, b, c, d] = [x + 0.08, y + 0.08, x + w - 0.08, y + h - 0.08];
    const s = tall * SHADOW;
    g.moveTo(a, d);
    g.lineTo(a + s, d + s);
    g.lineTo(c + s, d + s);
    g.lineTo(c + s, b + s);
    g.lineTo(c, b);
    g.lineTo(c, d);
    g.closePath();
  }
  g.fill();
}

function paintHouse(g: Ctx, b: House, look: Look, rnd: Rng) {
  const { roof, w, h } = b;
  const x = b.x + 0.08;
  const y = b.y + 0.08;
  const [bw, bh] = [w - 0.16, h - 0.16];
  const c: Hsl = look.snow && roof !== 'boxes' ? [210, 18, 80 + rnd() * 8] : [b.colour[0], b.colour[1], b.colour[2] + (rnd() - 0.5) * 6];
  const quad = (points: Point[], fill: string) => {
    trace(g, points);
    g.fillStyle = fill;
    g.fill();
  };
  if (roof === 'boxes') return paintBoxes(g, x, y, bw, bh, rnd);
  if (roof === 'cars') return paintCarPark(g, b.x, b.y, w, h, rnd);
  if (roof === 'gable' || roof === 'hip') {
    const wide = bw >= bh;
    const cut = roof === 'hip' ? Math.min(bw, bh) / 2 : 0;
    const [x2, y2] = [x + bw, y + bh];
    if (wide) {
      const m = y + bh / 2;
      quad([[x, y], [x2, y], [x2 - cut, m], [x + cut, m]], hsl(c, 7));
      quad([[x, y2], [x2, y2], [x2 - cut, m], [x + cut, m]], hsl(c, -8));
      if (cut) {
        quad([[x, y], [x + cut, m], [x, y2]], hsl(c, 2));
        quad([[x2, y], [x2 - cut, m], [x2, y2]], hsl(c, -14));
      }
    } else {
      const m = x + bw / 2;
      quad([[x, y], [x, y2], [m, y2 - cut], [m, y + cut]], hsl(c, 6));
      quad([[x2, y], [x2, y2], [m, y2 - cut], [m, y + cut]], hsl(c, -10));
      if (cut) {
        quad([[x, y], [m, y + cut], [x2, y]], hsl(c, 9));
        quad([[x, y2], [m, y2 - cut], [x2, y2]], hsl(c, -13));
      }
    }
    // Rows of tiles and a chimney.
    g.strokeStyle = hsl(c, -16, 0.25);
    g.lineWidth = 0.025;
    g.beginPath();
    if (wide) for (let i = y + 0.15; i < y2; i += 0.15) (g.moveTo(x + 0.05, i), g.lineTo(x2 - 0.05, i));
    else for (let i = x + 0.15; i < x2; i += 0.15) (g.moveTo(i, y + 0.05), g.lineTo(i, y2 - 0.05));
    g.stroke();
    if (rnd() < 0.7) {
      const [px, py] = [x + bw * (0.25 + rnd() * 0.4), y + bh * (0.2 + rnd() * 0.2)];
      g.fillStyle = 'rgba(20, 24, 30, .4)';
      g.fillRect(px + 0.05, py + 0.06, 0.2, 0.16);
      g.fillStyle = look.snow ? '#7a6a64' : '#8c5a48';
      g.fillRect(px, py, 0.16, 0.16);
    }
    return;
  }
  if (roof === 'saw') {
    const n = Math.max(2, Math.round(bw / 0.6));
    for (let i = 0; i < n; i++) {
      const s = bw / n;
      g.fillStyle = hsl(c, 5);
      g.fillRect(x + i * s, y, s * 0.62, bh);
      g.fillStyle = hsl(c, -11);
      g.fillRect(x + i * s + s * 0.62, y, s * 0.38 + 0.01, bh);
      g.fillStyle = 'rgba(190, 220, 228, .55)';
      g.fillRect(x + i * s + s * 0.66, y + 0.12, s * 0.16, bh - 0.24);
    }
    return;
  }
  // Flat roofs: parapet, its inner shadow, then whatever stands up there.
  const flat = (fx: number, fy: number, fw: number, fh: number, col: Hsl) => {
    g.fillStyle = hsl(col, 9);
    g.fillRect(fx, fy, fw, fh);
    g.fillStyle = hsl(col, -7);
    g.fillRect(fx + 0.09, fy + 0.09, fw - 0.18, fh - 0.18);
    g.fillStyle = hsl(col);
    g.fillRect(fx + 0.17, fy + 0.17, fw - 0.26, fh - 0.26);
  };
  if (roof === 'court') {
    const d = Math.min(1, Math.min(bw, bh) * 0.32);
    const old = b.style === 'old';
    if (old) {
      // Four wings with pitched roofs around a yard.
      const [x2, y2] = [x + bw, y + bh];
      const ring: [Point, Point, Point, Point, number][] = [
        [[x, y], [x2, y], [x2 - d, y + d], [x + d, y + d], 7],
        [[x, y], [x + d, y + d], [x + d, y2 - d], [x, y2], 3],
        [[x2, y], [x2, y2], [x2 - d, y2 - d], [x2 - d, y + d], -10],
        [[x, y2], [x + d, y2 - d], [x2 - d, y2 - d], [x2, y2], -7],
      ];
      for (const [p, q, r, s, dl] of ring) quad([p, q, r, s], hsl(c, dl));
      g.strokeStyle = hsl(c, 14, 0.7);
      g.lineWidth = 0.05;
      g.strokeRect(x + d / 2, y + d / 2, bw - d, bh - d);
    } else flat(x, y, bw, bh, c);
    g.fillStyle = look.snow ? '#d5dde2' : hsl([94, 28, 46]);
    g.fillRect(x + d, y + d, bw - d * 2, bh - d * 2);
    g.fillStyle = 'rgba(28, 34, 44, .4)';
    g.fillRect(x + d, y + d, bw - d * 2, 0.2);
    g.fillRect(x + d, y + d, 0.2, bh - d * 2);
    if (!look.snow) tree(g, x + bw / 2 + 0.1, y + bh / 2 + 0.1, 0.28, rnd);
    return;
  }
  flat(x, y, bw, bh, c);
  if (roof === 'tower') {
    const m = Math.min(bw, bh) * 0.2;
    g.fillStyle = 'rgba(28, 34, 44, .35)';
    g.fillRect(x + m + 0.18, y + m + 0.18, bw - m * 2, bh - m * 2);
    flat(x + m, y + m, bw - m * 2, bh - m * 2, [c[0], c[1], c[2] + 8]);
    if (rnd() < 0.3 && Math.min(bw, bh) > 2) {
      g.strokeStyle = '#f0ede0';
      g.lineWidth = 0.07;
      g.beginPath();
      g.arc(x + bw / 2, y + bh / 2, 0.42, 0, 7);
      g.moveTo(x + bw / 2 - 0.15, y + bh / 2 - 0.2);
      g.lineTo(x + bw / 2 - 0.15, y + bh / 2 + 0.2);
      g.moveTo(x + bw / 2 + 0.15, y + bh / 2 - 0.2);
      g.lineTo(x + bw / 2 + 0.15, y + bh / 2 + 0.2);
      g.moveTo(x + bw / 2 - 0.15, y + bh / 2);
      g.lineTo(x + bw / 2 + 0.15, y + bh / 2);
      g.stroke();
      return;
    }
  }
  const count = Math.max(1, Math.round((bw * bh) / 1.6));
  for (let i = 0; i < count; i++) {
    const [s, t] = [0.16 + rnd() * 0.2, 0.14 + rnd() * 0.16];
    const px = x + 0.25 + rnd() * (bw - 0.6 - s * 0.5);
    const py = y + 0.25 + rnd() * (bh - 0.6 - t * 0.5);
    g.fillStyle = 'rgba(28, 34, 44, .4)';
    g.fillRect(px + 0.07, py + 0.08, s, t);
    g.fillStyle = hsl(c, 15);
    g.fillRect(px, py, s, t);
  }
}

const CONTAINERS = ['#b4472f', '#2f6a86', '#c99a35', '#5f7f58', '#d8d5c8', '#7c4a62'];

function paintBoxes(g: Ctx, x: number, y: number, w: number, h: number, rnd: Rng) {
  const long = 0.92;
  for (let row = 0; row < 2; row++) {
    for (let px = x; px + long <= x + w + 0.02; px += long + 0.04) {
      const c = CONTAINERS[Math.floor(rnd() * CONTAINERS.length)];
      const py = y + row * (h / 2);
      g.fillStyle = c;
      g.fillRect(px, py, long, h / 2 - 0.04);
      g.fillStyle = 'rgba(255, 255, 255, .16)';
      g.fillRect(px, py, long, 0.08);
      g.fillStyle = 'rgba(0, 0, 0, .13)';
      for (let i = 0.12; i < long; i += 0.15) g.fillRect(px + i, py, 0.05, h / 2 - 0.04);
    }
  }
}

const CARS = ['#e9ebe2', '#a9bbc0', '#c9b45a', '#6f93ad', '#a9584c', '#3f4a50'];

function paintCarPark(g: Ctx, x: number, y: number, w: number, h: number, rnd: Rng) {
  g.fillStyle = '#74787a';
  g.fillRect(x, y, w, h);
  for (let px = x + 0.1; px + 0.3 < x + w; px += 0.4) {
    g.fillStyle = 'rgba(240, 240, 232, .7)';
    g.fillRect(px - 0.03, y + 0.08, 0.03, h - 0.3);
    if (rnd() < 0.4) continue;
    g.fillStyle = 'rgba(20, 26, 30, .35)';
    g.fillRect(px + 0.1, y + 0.2, 0.28, 0.6);
    g.fillStyle = CARS[Math.floor(rnd() * CARS.length)];
    g.beginPath();
    g.roundRect(px + 0.05, y + 0.13, 0.28, 0.6, 0.07);
    g.fill();
    g.fillStyle = 'rgba(20, 28, 28, .7)';
    g.fillRect(px + 0.08, y + 0.27, 0.22, 0.1);
  }
}

/* Trees */

export function tree(g: Ctx, x: number, y: number, r: number, rnd: Rng, snow = false, fir = false) {
  g.fillStyle = 'rgba(28, 38, 34, .32)';
  disc(g, x + r * 0.45, y + r * 0.5, r);
  const h = 88 + rnd() * 34;
  const l = 30 + rnd() * 9;
  if (fir) {
    // A fir from above is a star.
    for (const [k, dl] of [[1, 0], [0.66, 7], [0.33, 14]]) {
      g.fillStyle = snow ? `hsl(${190} 14% ${46 + dl * 2.6}%)` : `hsl(150 26% ${24 + dl}%)`;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const q = r * k * (i % 2 ? 0.62 : 1.08);
        g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      g.fill();
    }
    return;
  }
  g.fillStyle = `hsl(${h} 30% ${l}%)`;
  disc(g, x, y, r);
  disc(g, x + r * 0.35, y + r * 0.3, r * 0.72);
  g.fillStyle = `hsl(${h} 32% ${l + 9}%)`;
  disc(g, x - r * 0.22, y - r * 0.22, r * 0.62);
  g.fillStyle = `hsl(${h} 36% ${l + 17}%)`;
  disc(g, x - r * 0.36, y - r * 0.38, r * 0.28);
}

function paintTrees(g: Ctx, taken: Taken, look: Look, rnd: Rng) {
  const spots: [number, number, number][] = [];
  const near = (x: number, y: number, d: number) => spots.some(([a, b]) => Math.hypot(a - x, b - y) < d);
  const clear = (x: number, y: number) =>
    !look.labels.some((l) => Math.abs(l.x - x) < 3 && Math.abs(l.y - y) < 0.9) &&
    !look.landmarks.some((l) => {
      let [w, h] = FOOTPRINT[l.kind];
      if ((l.turn ?? 0) % 2) [w, h] = [h, w];
      return Math.abs(l.x - x) < w / 2 && Math.abs(l.y - y) < h / 2;
    });
  for (const { kind, shape } of look.areas) {
    if (kind !== 'park') continue;
    for (let i = 0; i < 700; i++) {
      const x = rnd() * WIDTH;
      const y = rnd() * HEIGHT;
      if (inside(shape, x, y) && clear(x, y) && !near(x, y, 0.62)) spots.push([x, y, 0.26 + rnd() * 0.22]);
    }
  }
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * WIDTH;
    const y = rnd() * HEIGHT;
    const cell: [number, number] = [Math.floor(x / CELL) * CELL, Math.floor(y / CELL) * CELL];
    if (!taken.free(...cell, CELL, CELL) || look.areas.some((a) => a.kind === 'paved' && inside(a.shape, x, y))) continue;
    if (!near(x, y, 0.5)) spots.push([x, y, 0.18 + rnd() * 0.18]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of spots) tree(g, x, y, r, rnd, look.snow, look.snow || rnd() < 0.12);
}

/* Evening and night */

function paintDark(g: Ctx, map: CityMap, look: Look, houses: House[], places: Placed[], rnd: Rng) {
  const night = look.light === 'night';
  g.save();
  g.globalCompositeOperation = 'multiply';
  if (night) g.fillStyle = look.snow ? '#7387b4' : '#6d7cab';
  else {
    const sky = g.createLinearGradient(0, 0, WIDTH, HEIGHT);
    sky.addColorStop(0, '#ffc98f');
    sky.addColorStop(0.55, '#e59a8c');
    sky.addColorStop(1, '#9b86b4');
    g.fillStyle = sky;
  }
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.restore();

  const glow = (x: number, y: number, r: number, a: number, c = '255, 200, 120') => {
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, `rgba(${c}, ${a})`);
    light.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = light;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  g.save();
  g.globalCompositeOperation = 'lighter';
  // Street lamps on alternating sides.
  for (const [a, b] of map.streets) {
    const ew = a.y === b.y;
    const len = b.x - a.x + b.y - a.y;
    let side = 1;
    for (let d = 1.9; d < len - 1.4; d += 2.3) {
      side = -side;
      const x = a.x + (ew ? d : side * 1.05);
      const y = a.y + (ew ? side * 1.05 : d);
      glow(x, y, 1.6, look.snow ? 0.13 : night ? 0.24 : 0.18, '255, 186, 96');
      g.fillStyle = 'rgba(255, 236, 196, .95)';
      disc(g, x, y, 0.07);
    }
  }
  // Lit windows glow along the edges of the roofs.
  for (const { x, y, w, h, style, tall } of houses) {
    if (style === 'boxes' || tall === 0) continue;
    const n = Math.round((w + h) * (night ? 1.5 : 0.8));
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.35) continue;
      const south = rnd() < w / (w + h);
      const px = south ? x + 0.2 + rnd() * (w - 0.4) : x + w - 0.04;
      const py = south ? y + h - 0.04 : y + 0.2 + rnd() * (h - 0.4);
      glow(px, py, 0.42, look.snow ? 0.22 : 0.34);
      g.fillStyle = rnd() < 0.8 ? '#ffd98a' : '#fff1cf';
      if (south) g.fillRect(px - 0.09, py - 0.05, 0.18, 0.1);
      else g.fillRect(px - 0.05, py - 0.09, 0.1, 0.18);
    }
  }
  for (const { x, y, fx, fy } of places) glow(x + fx * 0.9, y + fy * 0.9, 2.2, 0.3, '255, 176, 90');
  for (const l of look.landmarks) for (const [x, y, r, a, c] of landmarkLights(l as Landmark)) glow(x, y, r, a, c);
  g.restore();
}
