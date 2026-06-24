import type { Site } from '../cities/types';
import { HEIGHT, ROAD_HALF, turn, WIDTH, type Lane } from '../city/map';
import { HOLD } from '../city/signal';
import { driveway, freeLabels, type Placed } from '../city/places';
import { CAR, Traffic } from '../city/traffic';
import { BOARDING, COUNTDOWN, LEAVING } from '../city/world';
import type { Game } from '../game';
import { h } from './dom';
import { paintAerial, type Ctx } from './aerial';
import { drawAim, drawDevices, drawGround, spots, type Hit } from './devices';
import type { Aimed } from './gearbar';
import { getLang, t } from './i18n';

const C = {
  ink: '#39423d',
  plate: '#e9ebdf',
  route: '#ff7a1a',
  red: '#ff4a36',
  yellow: '#ffc531',
  green: '#3df08b',
  dark: '#4a5254',
} as const;

/** Seconds between the door and the street. */
const DRIVE = 1.4;
const PAINTS = ['', '#edefe6', '#a9bbc0', '#d8c069', '#6f93ad', '#a9584c'];
const FONT = "'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif";

export class Board {
  readonly el: HTMLCanvasElement;
  private ctx: Ctx;
  private base = h('canvas', { width: 1, height: 1 });
  private unit = 0;
  private hover: Hit | null = null;
  /** What a click between the devices means. */
  aim: Aimed = 'light';
  private pings: { id: string; t: number }[] = [];
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private game!: Game;
  private site!: Site;
  private mission: Game['mission'] | null = null;
  /** Seconds since the car has turned into the yard of its goal. */
  private homing = 0;

  constructor(
    private onPick: (hit: Hit) => void,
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
      if (hit) this.onPick(hit);
    });
    new ResizeObserver(() => this.resize()).observe(this.el);
  }

  show(game: Game, site: Site) {
    this.game = game;
    this.pings = [];
    this.hover = null;
    this.homing = 0;
    // A second attempt at the same mission looks the same.
    if (site === this.site && game.mission === this.mission) return;
    this.site = site;
    this.mission = game.mission;
    this.paintBase();
  }

  ping(id: string) {
    this.pings.push({ id, t: 0 });
  }

  private repaint = 0;

  resize() {
    const width = Math.round(this.el.clientWidth * Math.min(devicePixelRatio || 1, 2.5));
    if (!width) return;
    this.unit = width / WIDTH;
    this.el.width = width;
    this.el.height = Math.round(HEIGHT * this.unit);
    // While the size is changing the old picture is stretched, a sharp one follows.
    clearTimeout(this.repaint);
    if (this.base.width < 2) this.sharpen();
    else this.repaint = window.setTimeout(() => this.sharpen(), 120);
  }

  private sharpen() {
    this.base.width = this.el.width;
    this.base.height = this.el.height;
    this.paintBase();
  }

  /** Repaints everything that does not move. Call after fonts or language change. */
  paintBase() {
    if (!this.unit || !this.site) return;
    const g = this.base.getContext('2d')!;
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    const { places, world } = this.game;
    const extra = [world.gear.power?.plot, world.gear.garage?.plot].filter((p) => !!p);
    paintAerial(g, this.site, [...places, ...extra]);
    paintLabels(g, freeLabels(this.site, [...places, ...extra]), this.site);
  }

  private hit(e: MouseEvent): Hit | null {
    const box = this.el.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * WIDTH;
    const y = ((e.clientY - box.top) / box.height) * HEIGHT;
    const spot = spots(this.game.world).find((s) => Math.hypot(s.x - x, s.y - y) < 1.5);
    if (spot) return { tool: spot.tool, id: spot.id, axis: 'NS' };
    if (this.aim === 'truck') {
      const lane = this.laneAt(x, y);
      return lane && { tool: 'truck', id: `${lane.from}-${lane.to}`, axis: lane.axis };
    }
    let best: Hit | null = null;
    let near = 2.6;
    for (const j of this.game.map.junctions) {
      const dx = x - j.x;
      const dy = y - j.y;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < near) {
        near = d;
        best = { tool: this.aim, id: j.id, axis: Math.abs(dx) > Math.abs(dy) ? 'EW' : 'NS' };
      }
    }
    return best;
  }

  /** The side of a street under the pointer. */
  private laneAt(x: number, y: number): Lane | null {
    let best: Lane | null = null;
    let near = 0.9;
    for (const l of this.game.map.lanes.values()) {
      if (l.from[0] !== 'J' || l.to[0] !== 'J') continue;
      const along = (x - l.x0) * l.dx + (y - l.y0) * l.dy;
      const off = Math.abs((x - l.x0) * l.dy - (y - l.y0) * l.dx);
      if (along < 0 || along > l.len || off >= near) continue;
      near = off;
      best = l;
    }
    return best;
  }

  draw(dt: number, time: number) {
    if (!this.unit) return;
    const g = this.ctx;
    const { world } = this.game;
    const night = this.site.look.light !== 'day';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.base, 0, 0, this.el.width, this.el.height);
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    drawGround(g, world, this.site, this.calm ? 0 : time);
    if (this.hover && this.game.owns(this.hover.tool)) this.drawHover(g, this.hover);
    this.drawRoute(g, this.calm ? 0 : time);
    this.drawSignals(g);
    for (const car of world.traffic.cars) if (car !== world.car && !car.kind) drawCar(g, Traffic.pose(car), PAINTS[car.paint], night);
    const pose = this.heroPose(dt);
    if (pose) {
      const pulse = this.calm ? 0.5 : (time * 1.4) % 1;
      g.strokeStyle = `rgba(255, 122, 26, ${0.9 - pulse * 0.8})`;
      g.lineWidth = 0.14;
      circle(g, pose[0], pose[1], 0.7 + pulse * 0.9);
      g.stroke();
      drawCar(g, pose, C.route, night, true);
      if (world.boarding) {
        g.strokeStyle = '#fff';
        g.lineWidth = 0.2;
        g.beginPath();
        g.arc(pose[0], pose[1], 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - world.boarding / BOARDING));
        g.stroke();
      }
    }
    drawDevices(g, world, this.calm ? 0 : time);
    for (const p of world.patrols) drawPatrol(g, Traffic.pose(p), this.calm ? 0 : time);
    for (const p of this.game.places) pin(g, p, p.letter > 'A' && this.game.places.indexOf(p) <= world.visited);
    this.pings = this.pings.filter((p) => (p.t += dt) < 0.6);
    for (const p of this.pings) {
      const n = this.game.map.nodes.get(p.id)!;
      g.strokeStyle = `rgba(255, 255, 255, ${1 - p.t / 0.6})`;
      g.lineWidth = 0.18;
      circle(g, n.x, n.y, 1 + p.t * 3);
      g.stroke();
    }
  }

  /** The orange car at its door, on the drive, on the street or home again. */
  private heroPose(dt: number): [number, number, number] | null {
    const { world, places } = this.game;
    const { run, car, hidden } = world;
    if (hidden) {
      const { plot, inside, leaving } = world.gear.garage!;
      return leaving ? driveway(plot, 1 - leaving / LEAVING, false) : driveway(plot, Math.min(1, inside / DRIVE), true);
    }
    if (car) return Traffic.pose(car);
    if (run.state === 'countdown') {
      this.homing = 0;
      return driveway(places[0], Math.max(0, 1 - Math.min(run.t, COUNTDOWN) / DRIVE), false);
    }
    if (run.state === 'arrived') {
      this.homing += dt;
      return driveway(places[places.length - 1], Math.min(1, this.homing / DRIVE), true);
    }
    return driveway(places[0], 0, false);
  }

  private drawHover(g: Ctx, { tool, id, axis }: Hit) {
    if (tool === 'truck') return drawAim(g, this.game.map.lanes.get(id.replace('-', '>'))!);
    const n = this.game.map.nodes.get(id);
    if (tool !== 'light') {
      const s = n ?? spots(this.game.world).find((p) => p.id === id)!;
      g.strokeStyle = tool === 'radio' ? '#9cc0ff' : C.yellow;
      g.lineWidth = 0.22;
      circle(g, s.x, s.y, 2);
      g.stroke();
      return;
    }
    if (!n) return;
    g.fillStyle = 'rgba(61, 240, 139, .3)';
    if (axis === 'EW') g.fillRect(n.x - 2.6, n.y - ROAD_HALF, 5.2, ROAD_HALF * 2);
    else g.fillRect(n.x - ROAD_HALF, n.y - 2.6, ROAD_HALF * 2, 5.2);
  }

  private drawRoute(g: Ctx, time: number) {
    const route = this.game.map.routeLanes(this.game.mission.route);
    g.beginPath();
    const { places } = this.game;
    const [from, to] = [places[0], places[places.length - 1]];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const [x, y] = driveway(from, i / steps, false);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    route.forEach((lane, i) => {
      const next = route[i + 1];
      if (!next) return;
      g.lineTo(lane.x1, lane.y1);
      const t = turn(lane, next);
      for (let k = 1; k <= 6; k++) {
        const [x, y] = t.at((t.len * k) / 6);
        g.lineTo(x, y);
      }
    });
    for (let i = 0; i <= steps; i++) {
      const [x, y] = driveway(to, i / steps, true);
      g.lineTo(x, y);
    }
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
  }

  private drawSignals(g: Ctx) {
    const { signals, traffic } = this.game.world;
    const onRoute = new Set(this.game.mission.route);
    for (const lane of this.game.map.lanes.values()) {
      const s = signals.get(lane.to);
      if (!s) continue;
      const light = traffic.dark.has(lane.to) ? 'dark' : s.light(lane.axis);
      g.save();
      g.translate(lane.x1, lane.y1);
      g.rotate(Math.atan2(lane.dy, lane.dx));
      g.fillStyle = '#161b19';
      g.fillRect(-0.24, -0.4, 0.4, 0.8);
      g.fillStyle = C[light];
      g.shadowColor = C[light];
      g.shadowBlur = light === 'dark' ? 0 : this.unit * 0.55;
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
    for (const j of this.game.map.junctions) {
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

/** A plate with a letter and a name at the back of the yard. */
function pin(g: Ctx, { letter, place, box, fy }: Placed, done: boolean) {
  const name = t(place.name).toUpperCase();
  g.font = `700 0.95px ${FONT}`;
  const w = g.measureText(name).width + 1.75;
  const x = Math.min(WIDTH - w - 0.15, Math.max(0.15, (box[0] + box[2]) / 2 - w / 2));
  // Away from the street, or below the building if the board ends there.
  const above = fy >= 0 ? box[1] - 1.05 : box[3] - 0.05;
  const y = Math.min(HEIGHT - 1.25, Math.max(0.15, above));
  g.fillStyle = 'rgba(20, 24, 22, .45)';
  g.fillRect(x + 0.09, y + 0.11, w, 1.1);
  g.fillStyle = '#fff';
  g.fillRect(x, y, w, 1.1);
  g.fillStyle = done ? '#1f8f55' : C.route;
  g.fillRect(x, y, 1.1, 1.1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = done ? '#fff' : '#1d1206';
  g.font = `800 1.05px ${FONT}`;
  g.fillText(letter, x + 0.55, y + 0.6);
  g.fillStyle = C.ink;
  g.font = `700 0.95px ${FONT}`;
  g.fillText(name, x + 1.1 + (w - 1.1) / 2, y + 0.59);
}

/** A patrol car with a beacon and a ring, so that nobody loses it in the traffic. */
function drawPatrol(g: Ctx, pose: [number, number, number], time: number) {
  const [x, y] = pose;
  const blue = Math.floor(time * 5) % 2 === 0;
  const glow = g.createRadialGradient(x, y, 0, x, y, 1.9);
  glow.addColorStop(0, blue ? 'rgba(70, 120, 255, .75)' : 'rgba(255, 60, 60, .65)');
  glow.addColorStop(1, 'rgba(70, 120, 255, 0)');
  g.fillStyle = glow;
  circle(g, x, y, 1.9);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 0.12;
  circle(g, x, y, 0.82);
  g.stroke();
  drawCar(g, pose, '#2f5fd0', true, true);
  g.fillStyle = blue ? '#9cc0ff' : '#ff8a7a';
  circle(g, x, y, 0.15);
  g.fill();
}

function drawCar(g: Ctx, [x, y, a]: [number, number, number], paint: string, night = false, hero = false) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const l = hero ? CAR * 1.15 : CAR;
  if (night) {
    g.fillStyle = 'rgba(255, 226, 150, .22)';
    g.beginPath();
    g.moveTo(l / 2, -0.14);
    g.lineTo(l / 2 + 1.5, -0.5);
    g.lineTo(l / 2 + 1.5, 0.5);
    g.lineTo(l / 2, 0.14);
    g.fill();
  }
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

function paintLabels(g: Ctx, labels: Site['look']['labels'], { map }: Site) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 1.05px ${FONT}`;
  // Signs must not hide a street or the number of a junction.
  const busy: [number, number, number, number][] = [
    ...map.junctions.map((j): [number, number, number, number] => [j.x - 2.7, j.y - 2.05, j.x - 1, j.y - 1]),
    ...map.streets.map(([a, b]): [number, number, number, number] => [a.x - 1, a.y - 1, b.x + 1, b.y + 1]),
  ];
  for (const label of labels) {
    const text = label.text[getLang()];
    const w = g.measureText(text).width + 0.8;
    const h = 1.2;
    const clear = ([dx, dy]: number[]) => {
      const [x, y] = [label.x + dx, label.y + dy];
      return !busy.some((r) => x - w / 2 < r[2] && x + w / 2 > r[0] && y - h / 2 < r[3] && y + h / 2 > r[1]);
    };
    const moves = [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, -1.8, 1.8].flatMap((dy) => [0, -0.5, 0.5, -1, 1, -1.5, 1.5].map((dx) => [dx, dy]));
    const [dx, dy] = moves.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])).find(clear) ?? [0, 0];
    const d = { x: label.x + dx, y: label.y + dy };
    g.fillStyle = 'rgba(30, 38, 34, .45)';
    g.fillRect(d.x - w / 2 + 0.07, d.y - h / 2 + 0.09, w, h);
    g.fillStyle = C.plate;
    g.fillRect(d.x - w / 2, d.y - h / 2, w, h);
    g.fillStyle = C.ink;
    g.fillText(text, d.x, d.y + 0.05);
  }
}
