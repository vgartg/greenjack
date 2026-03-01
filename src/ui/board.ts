import { BOX, COLS, HEIGHT, junctions, lanes, nodes, ROAD_HALF, routeLanes, ROWS, streets, turn, WIDTH, type Axis } from '../city/map';
import { rng } from '../city/rng';
import { HOLD } from '../city/signal';
import { CAR, Traffic } from '../city/traffic';
import type { Game } from '../game';
import { getLang } from './i18n';

const C = {
  tile: [104, 9, 71],
  park: [112, 20, 52],
  water: [199, 27, 53],
  road: '#343b39',
  kerb: '#8d978b',
  dash: '#75807a',
  ink: '#39423d',
  plate: '#e9ebdf',
  route: '#ff7a1a',
  red: '#ff4a36',
  yellow: '#ffc531',
  green: '#3df08b',
} as const;

const PAINTS = ['', '#edefe6', '#a9bbc0', '#d8c069', '#6f93ad', '#a9584c'];
/** Roofs: hue, saturation, lightness. */
const ROOFS = [
  [64, 14, 83],
  [64, 14, 83],
  [14, 34, 63],
  [38, 42, 70],
  [196, 14, 62],
];
const FONT = "'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif";

const DISTRICTS: { x: number; y: number; en: string; ru: string }[] = [
  { x: 18.5, y: 7.5, en: 'NORTH GATE', ru: 'СЕВЕРНЫЕ ВОРОТА' },
  { x: 8.5, y: 13.1, en: 'OLD TOWN', ru: 'СТАРЫЙ ГОРОД' },
  { x: 15, y: 25.6, en: 'HEATHER\nPARK', ru: 'ВЕРЕСКОВЫЙ\nПАРК' },
  { x: 42.5, y: 7.5, en: 'MUSEUM', ru: 'МУЗЕЙ' },
  { x: 36, y: 19.5, en: 'HARBOUR', ru: 'ПОРТ' },
  { x: 42.5, y: 25.8, en: 'DEPOT', ru: 'ДЕПО' },
];

const riverAt = (y: number) => Math.round(28 + Math.sin(y * 0.3 + 0.6) * 1.2);
const isWater = (x: number, y: number) => Math.abs(x + 0.5 - riverAt(y)) < 2;
const isPark = (x: number, y: number) =>
  x >= COLS[1] + 1 && x < COLS[2] - 1 && y >= ROWS[2] + 1 && y < ROWS[4] - 1;

type Ctx = CanvasRenderingContext2D;

export class Board {
  readonly el: HTMLCanvasElement;
  private ctx: Ctx;
  private base = document.createElement('canvas');
  private unit = 0;
  private hover: { id: string; axis: Axis } | null = null;
  private pings: { id: string; t: number }[] = [];
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private game!: Game;

  constructor(
    private onPick: (id: string, axis: Axis) => void,
    label: string,
  ) {
    this.el = document.createElement('canvas');
    this.el.className = 'map';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', label);
    this.ctx = this.el.getContext('2d')!;
    this.el.addEventListener('pointermove', (e) => {
      this.hover = e.pointerType === 'touch' ? null : this.hit(e);
      this.el.style.cursor = this.hover ? 'pointer' : 'default';
    });
    this.el.addEventListener('pointerleave', () => (this.hover = null));
    this.el.addEventListener('click', (e) => {
      const hit = this.hit(e);
      if (hit) this.onPick(hit.id, hit.axis);
    });
    new ResizeObserver(() => this.resize()).observe(this.el);
  }

  show(game: Game) {
    this.game = game;
    this.pings = [];
  }

  ping(id: string) {
    this.pings.push({ id, t: 0 });
  }

  resize() {
    const width = Math.round(this.el.clientWidth * Math.min(devicePixelRatio || 1, 2.5));
    if (!width) return;
    this.unit = width / WIDTH;
    for (const c of [this.el, this.base]) {
      c.width = width;
      c.height = Math.round(HEIGHT * this.unit);
    }
    this.paintBase();
  }

  /** Repaints everything that does not move. Call after fonts or language change. */
  paintBase() {
    if (!this.unit) return;
    const g = this.base.getContext('2d')!;
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    paintTiles(g);
    paintRoads(g);
    paintLabels(g);
  }

  private hit(e: MouseEvent): { id: string; axis: Axis } | null {
    const box = this.el.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * WIDTH;
    const y = ((e.clientY - box.top) / box.height) * HEIGHT;
    let best: { id: string; axis: Axis } | null = null;
    let near = 2.6;
    for (const j of junctions) {
      const dx = x - j.x;
      const dy = y - j.y;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < near) {
        near = d;
        best = { id: j.id, axis: Math.abs(dx) > Math.abs(dy) ? 'EW' : 'NS' };
      }
    }
    return best;
  }

  draw(dt: number, time: number) {
    if (!this.unit) return;
    const g = this.ctx;
    const { world } = this.game;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.base, 0, 0);
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    if (this.hover && this.game.access) this.drawHover(g, this.hover);
    this.drawRoute(g, this.calm ? 0 : time);
    this.drawSignals(g);
    for (const car of world.traffic.cars) if (car !== world.car) drawCar(g, Traffic.pose(car), PAINTS[car.paint]);
    if (world.car) {
      const pose = Traffic.pose(world.car);
      const pulse = this.calm ? 0.5 : (time * 1.4) % 1;
      g.strokeStyle = `rgba(255, 122, 26, ${0.9 - pulse * 0.8})`;
      g.lineWidth = 0.14;
      circle(g, pose[0], pose[1], 0.7 + pulse * 0.9);
      g.stroke();
      drawCar(g, pose, C.route, true);
    }
    this.pings = this.pings.filter((p) => (p.t += dt) < 0.6);
    for (const p of this.pings) {
      const n = nodes.get(p.id)!;
      g.strokeStyle = `rgba(255, 255, 255, ${1 - p.t / 0.6})`;
      g.lineWidth = 0.18;
      circle(g, n.x, n.y, 1 + p.t * 3);
      g.stroke();
    }
  }

  private drawHover(g: Ctx, { id, axis }: { id: string; axis: Axis }) {
    const n = nodes.get(id)!;
    g.fillStyle = 'rgba(61, 240, 139, .3)';
    if (axis === 'EW') g.fillRect(n.x - 2.6, n.y - ROAD_HALF, 5.2, ROAD_HALF * 2);
    else g.fillRect(n.x - ROAD_HALF, n.y - 2.6, ROAD_HALF * 2, 5.2);
  }

  private drawRoute(g: Ctx, time: number) {
    const route = routeLanes(this.game.mission.route);
    g.beginPath();
    g.moveTo(route[0].x0, route[0].y0);
    route.forEach((lane, i) => {
      g.lineTo(lane.x1, lane.y1);
      const next = route[i + 1];
      if (!next) return;
      const t = turn(lane, next);
      for (let k = 1; k <= 6; k++) {
        const [x, y] = t.at((t.len * k) / 6);
        g.lineTo(x, y);
      }
    });
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255, 122, 26, .28)';
    g.lineWidth = 0.7;
    g.stroke();
    g.strokeStyle = C.route;
    g.lineWidth = 0.16;
    g.setLineDash([0.7, 0.5]);
    g.lineDashOffset = -time * 1.2;
    g.stroke();
    g.setLineDash([]);
    const last = route[route.length - 1];
    flag(g, route[0].x0, route[0].y0, 'A');
    flag(g, last.x1, last.y1, getLang() === 'ru' ? 'Б' : 'B');
  }

  private drawSignals(g: Ctx) {
    const { signals } = this.game.world;
    const onRoute = new Set(this.game.mission.route);
    for (const lane of lanes.values()) {
      const s = signals.get(lane.to);
      if (!s) continue;
      const light = s.light(lane.axis);
      g.save();
      g.translate(lane.x1, lane.y1);
      g.rotate(Math.atan2(lane.dy, lane.dx));
      g.fillStyle = '#161b19';
      g.fillRect(-0.24, -0.4, 0.4, 0.8);
      g.fillStyle = C[light];
      g.shadowColor = C[light];
      g.shadowBlur = this.unit * 0.55;
      if (light === 'green') {
        // An arrow, so the state does not depend on colour alone.
        g.beginPath();
        g.moveTo(-0.14, -0.34);
        g.lineTo(0.5, 0);
        g.lineTo(-0.14, 0.34);
        g.fill();
      } else g.fillRect(-0.14, -0.33, 0.2, 0.66);
      g.restore();
    }
    for (const j of junctions) {
      const s = signals.get(j.id)!;
      if (s.forced) {
        g.lineWidth = 0.2;
        g.strokeStyle = 'rgba(255, 255, 255, .25)';
        circle(g, j.x, j.y, 0.55);
        g.stroke();
        g.strokeStyle = '#fff';
        g.beginPath();
        g.arc(j.x, j.y, 0.55, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(0, s.hold)) / HOLD);
        g.stroke();
      }
      const route = onRoute.has(j.id);
      const w = 1.45;
      g.fillStyle = route ? C.route : C.plate;
      g.fillRect(j.x - 1.15 - w, j.y - 1.95, w, 0.85);
      g.fillStyle = route ? '#1d1206' : C.ink;
      g.font = `700 0.86px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(j.id, j.x - 1.15 - w / 2, j.y - 1.5);
    }
  }
}

function circle(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

function flag(g: Ctx, x: number, y: number, letter: string) {
  const cx = Math.min(WIDTH - 1.15, Math.max(1.15, x));
  const cy = Math.min(HEIGHT - 1.15, Math.max(1.15, y));
  g.fillStyle = C.route;
  circle(g, cx, cy, 0.95);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 0.14;
  g.stroke();
  g.fillStyle = '#1d1206';
  g.font = `800 1.45px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(letter, cx, cy + 0.08);
}

function drawCar(g: Ctx, [x, y, a]: [number, number, number], paint: string, hero = false) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const l = hero ? CAR * 1.15 : CAR;
  const w = hero ? 0.56 : 0.44;
  g.fillStyle = 'rgba(0, 0, 0, .35)';
  g.fillRect(-l / 2 + 0.05, -w / 2 + 0.08, l, w);
  g.fillStyle = paint;
  g.beginPath();
  g.roundRect(-l / 2, -w / 2, l, w, 0.13);
  g.fill();
  if (hero) {
    g.strokeStyle = '#fff';
    g.lineWidth = 0.09;
    g.stroke();
  }
  g.fillStyle = 'rgba(20, 28, 28, .75)';
  g.fillRect(l * 0.08, -w / 2 + 0.07, 0.15, w - 0.14);
  g.fillRect(-l * 0.36, -w / 2 + 0.07, 0.09, w - 0.14);
  g.restore();
}

function paintTiles(g: Ctx) {
  const rnd = rng(1974);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const water = isWater(x, y);
      const park = isPark(x, y);
      const [h, s, l] = water ? C.water : park ? C.park : C.tile;
      const light = l + (rnd() - 0.5) * 3.4;
      tile(g, x, y, h, s, light);
      g.fillStyle = `hsl(${h} ${s}% ${light + (water ? 12 : -9)}%)`;
      if (park && rnd() < 0.55) {
        circle(g, x + 0.52, y + 0.52, 0.2 + rnd() * 0.14);
        g.fill();
      } else if (water && (x + y * 2) % 5 === 0) g.fillRect(x + 0.22, y + 0.48, 0.6, 0.09);
    }
  }
  for (const b of placeHouses()) {
    const [h, s, l] = b.roof;
    g.fillStyle = 'rgba(24, 32, 28, .38)';
    g.fillRect(b.x + 0.2, b.y + 0.24, b.w, b.h);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) tile(g, b.x + x, b.y + y, h, s, l + (rnd() - 0.5) * 3);
    // Ridge along the longer side.
    g.fillStyle = `hsl(${h} ${s}% ${l - 11}%)`;
    if (b.w >= b.h) g.fillRect(b.x + 0.25, b.y + b.h / 2 - 0.05, b.w - 0.5, 0.1);
    else g.fillRect(b.x + b.w / 2 - 0.05, b.y + 0.25, 0.1, b.h - 0.5);
  }
}

function tile(g: Ctx, x: number, y: number, h: number, s: number, l: number) {
  g.fillStyle = `hsl(${h} ${s}% ${l - 16}%)`;
  g.fillRect(x, y, 1.02, 1.02);
  g.fillStyle = `hsl(${h} ${s}% ${l + 6}%)`;
  g.fillRect(x + 0.03, y + 0.03, 0.94, 0.94);
  g.fillStyle = `hsl(${h} ${s}% ${l}%)`;
  g.fillRect(x + 0.07, y + 0.07, 0.9, 0.9);
}

interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  roof: number[];
}

/** Scatters small houses over the free tiles, clear of streets, water, park and labels. */
function placeHouses(): House[] {
  const rnd = rng(12);
  const taken = new Set<number>();
  const at = (x: number, y: number) => y * WIDTH + x;
  const reserve = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) taken.add(at(x, y));
  };
  for (const [a, b] of streets) {
    reserve(Math.min(a.x, b.x) - 1, Math.min(a.y, b.y) - 1, Math.max(a.x, b.x) + 1, Math.max(a.y, b.y) + 1);
  }
  for (const j of junctions) reserve(j.x - 2.6, j.y - 1.95, j.x - 1, j.y - 1);
  for (const d of DISTRICTS) reserve(d.x - 4, d.y - 1.1, d.x + 4, d.y + 1.1);
  const free = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && !taken.has(at(x, y)) && !isWater(x, y) && !isPark(x, y);
  const out: House[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!free(x, y) || rnd() < 0.5) continue;
      const w = free(x + 1, y) && rnd() < 0.6 ? 2 : 1;
      const deep = free(x, y + 1) && (w === 1 || free(x + 1, y + 1));
      const h = deep && rnd() < (w === 1 ? 0.7 : 0.35) ? 2 : 1;
      out.push({ x, y, w, h, roof: ROOFS[Math.floor(rnd() * ROOFS.length)] });
      // One tile of yard to the right and below.
      reserve(x - 1, y, x + w + 1, y + h + 1);
    }
  }
  return out;
}

function paintRoads(g: Ctx) {
  const strip = (half: number, colour: string) => {
    g.fillStyle = colour;
    for (const [a, b] of streets) {
      const x = Math.min(a.x, b.x) - half;
      const y = Math.min(a.y, b.y) - half;
      g.fillRect(x, y, Math.abs(a.x - b.x) + half * 2, Math.abs(a.y - b.y) + half * 2);
    }
  };
  strip(ROAD_HALF + 0.14, C.kerb);
  strip(ROAD_HALF, C.road);
  g.strokeStyle = C.dash;
  g.lineWidth = 0.07;
  g.setLineDash([0.45, 0.4]);
  for (const [a, b] of streets) {
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    const from = a.gate ? 0 : BOX + 0.3;
    const to = b.gate ? 0 : BOX + 0.3;
    g.beginPath();
    g.moveTo(a.x + dx * from, a.y + dy * from);
    g.lineTo(b.x - dx * to, b.y - dy * to);
    g.stroke();
  }
  g.setLineDash([]);
  // Bridge railings.
  g.fillStyle = C.plate;
  for (const [a, b] of streets) {
    if (a.y !== b.y || a.x > 29 || b.x < 29 || a.gate || b.gate) continue;
    for (const y of [a.y - ROAD_HALF - 0.3, a.y + ROAD_HALF + 0.08]) g.fillRect(a.x + 1.15, y, 5, 0.22);
  }
}

function paintLabels(g: Ctx) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 1.05px ${FONT}`;
  for (const d of DISTRICTS) {
    const lines = d[getLang()].split('\n');
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + (lines.length > 1 ? 0.4 : 0.8);
    const h = lines.length + 0.2;
    g.fillStyle = 'rgba(30, 38, 34, .45)';
    g.fillRect(d.x - w / 2 + 0.07, d.y - h / 2 + 0.09, w, h);
    g.fillStyle = C.plate;
    g.fillRect(d.x - w / 2, d.y - h / 2, w, h);
    g.fillStyle = C.ink;
    lines.forEach((l, i) => g.fillText(l, d.x, d.y + 0.05 + i - (lines.length - 1) / 2));
  }
}
