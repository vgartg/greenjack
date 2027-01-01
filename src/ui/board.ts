import type { Site } from '../cities/types';
import { halfOf, HEIGHT, ROAD_HALF, ROW, turn, WIDTH, type Lane, type Node } from '../city/map';
import { HOLD } from '../city/signal';
import { driveway, freeLabels, PLATE, plateAt, type Placed } from '../city/places';
import { aloft, drawRamp, drawSafe } from './stunt';
import { BUS, CAR, TRAILER, type Car } from '../city/traffic';
import { beforePicture, behind, leaving, seat } from './motion';
import { BOARDING, COUNTDOWN, LEAVING, SEES } from '../city/world';
import type { Game } from '../game';
import { h } from './dom';
import type { Wear } from '../garage';
import { paintAerial, type Ctx } from './aerial';
import { bodyPaint, drawGlow, drawRoof, drawStripe, Trail } from './dress';
import { drawAim, drawDevices, drawGround, spots, type Hit } from './devices';
import type { Aimed } from './gearbar';
import { getLang, t } from './i18n';
import { drawMemory, type Memory } from './memory';
import { LABEL_HEIGHT, placeLabels } from './labels';
import { drawTram } from './oldtown';
import { ESCORT, type Ambush } from '../city/prey';
import { Fleet } from './ships';
import { isLight } from './theme';

const C = {
  ink: '#39423d',
  plate: '#e9ebdf',
  route: '#ff7a1a',
  red: '#ff4a36',
  yellow: '#ffc531',
  green: '#3df08b',
  own: '#6fd8ff',
  prey: '#f6efd9',
  dark: '#4a5254',
} as const;

/** Seconds between the door and the street. */
const DRIVE = 1.4;
const PAINTS = ['', '#edefe6', '#a9bbc0', '#d8c069', '#6f93ad', '#a9584c'];
const BUSES = ['#2c8f6b', '#3b78b8', '#c2452f'];
const FONT = "'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif";

export class Board {
  readonly el: HTMLCanvasElement;
  private ctx: Ctx;
  /** Everything that does not move, and the same with the lights of the moment. */
  private base = h('canvas', { width: 1, height: 1 });
  private stage = h('canvas', { width: 1, height: 1 });
  private lit = new Map<string, string>();
  private lanesInto = new Map<string, Lane[]>();
  private unit = 0;
  private inSight = true;
  private hover: Hit | null = null;
  /** Named in the text under the mouse: a junction, a street or a device. */
  mark = '';
  /** The junction a newcomer has to click now. */
  hint = '';
  /** Of the car, if it is not the orange one. */
  paint = '';
  /** What is on the car from the garage. */
  wear: () => Wear = () => ({});
  private trail = new Trail();
  private memories: Memory[] = [];
  private lamps!: Record<Shown, HTMLCanvasElement>;
  private fleet: Fleet | null = null;
  /** What a click between the devices means. */
  aim: Aimed = 'light';
  private pings: { id: string; t: number }[] = [];
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private game!: Game;
  private place!: Site;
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
    // On a phone the town is often scrolled away. Nobody has to paint it then.
    new IntersectionObserver((list) => (this.inSight = list[list.length - 1].isIntersecting)).observe(this.el);
  }

  show(game: Game, site: Site) {
    this.game = game;
    this.pings = [];
    this.hover = null;
    this.homing = 0;
    // A second attempt at the same mission looks the same.
    if (site === this.place && game.mission === this.mission) return;
    this.place = site;
    this.mission = game.mission;
    this.paintBase();
  }

  /** In the sandbox and in missions of players somebody has picked the time of day. */
  private get chosen() {
    return !!this.mission?.free || !!this.mission?.level;
  }

  /** A sunny town is too bright for a dark room: there its lamps and windows are lit. */
  private byNight(site: Site): Site {
    return isLight() || this.chosen || site.look.light === 'night' ? site : { ...site, look: { ...site.look, light: 'night' } };
  }

  /** What earlier missions have left in these streets. */
  remember(list: Memory[]) {
    this.memories = list;
    this.paintBase();
  }

  /** A camera that is on no plan is not given away by the mouse either. */
  private get spots() {
    const all = spots(this.game.world);
    return this.mission?.gear?.unmarked ? all.filter((s) => s.tool !== 'camera') : all;
  }

  /** The town as it is, without a route, numbers and rings: what a camera over this place sees. */
  glimpse(g: Ctx, x: number, y: number, wide: number, high: number, unit: number, time: number) {
    if (!this.unit || this.stage.width < 2) return;
    const { world } = this.game;
    const [x0, y0] = [x - wide / 2, y - high / 2];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.stage, x0 * this.unit, y0 * this.unit, wide * this.unit, high * this.unit, 0, 0, wide * unit, high * unit);
    g.setTransform(unit, 0, 0, unit, -x0 * unit, -y0 * unit);
    const night = this.site.look.light !== 'day';
    const near = (c: Car) => {
      const [cx, cy] = seat(c);
      return Math.abs(cx - x) < wide / 2 + 1 && Math.abs(cy - y) < high / 2 + 1;
    };
    for (const car of world.traffic.cars) {
      if (!near(car) || car.kind === 'tram' || car.kind === 'truck') continue;
      if (car.kind === 'patrol') drawPatrol(g, seat(car), time);
      else if (car.body) drawBody(g, car, night);
      else drawCar(g, seat(car), car === world.car || car.kind === 'taxi' ? C.route : PAINTS[car.paint], night, car === world.car, car === world.car && !this.paint ? this.wear() : {}, this.calm ? 0 : time);
    }
    if (world.gear.tram) drawTram(g, world.gear.tram, time);
  }

  ping(id: string) {
    this.pings.push({ id, t: 0 });
  }

  private repaint = 0;
  /** Points of the picture per point of the page. More than two nobody sees, and a slow machine gets by with fewer. */
  private sharp = Math.min(devicePixelRatio || 1, 2);

  /** The machine does not keep up. False if the picture is as coarse as it may be. */
  coarser(): boolean {
    if (this.sharp <= 1) return false;
    this.sharp = Math.max(1, this.sharp * 0.75);
    this.resize();
    return true;
  }

  /** Fonts come one after another, one new picture is enough for all of them. */
  repaintSoon() {
    clearTimeout(this.repaint);
    this.repaint = window.setTimeout(() => this.sharpen(), 90);
  }

  resize() {
    const width = Math.round(this.el.clientWidth * this.sharp);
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
    for (const c of [this.base, this.stage]) {
      c.width = this.el.width;
      c.height = this.el.height;
    }
    this.paintBase();
  }

  /** Repaints everything that does not move. Call after fonts or language change. */
  paintBase() {
    if (!this.unit || !this.place) return;
    this.site = this.byNight(this.place);
    const g = this.base.getContext('2d')!;
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    const { places, world } = this.game;
    const extra = [world.gear.power?.plot, world.gear.garage?.plot].filter((p) => !!p);
    paintAerial(g, this.site, [...places, ...extra]);
    paintLabels(g, freeLabels(this.site, [...places, ...extra]), this.site);
    for (const m of this.memories) drawMemory(g, m);
    for (const j of this.game.map.junctions) this.drawPlate(g, j);
    // The white plates as well, so that the lights are the brightest thing on the board.
    if (!isLight()) {
      g.fillStyle = `rgba(12, 18, 28, ${this.site.look.light === 'night' ? 0.16 : 0.42})`;
      g.fillRect(0, 0, WIDTH, HEIGHT);
    }
    const copy = this.stage.getContext('2d')!;
    copy.setTransform(1, 0, 0, 1, 0, 0);
    copy.clearRect(0, 0, this.stage.width, this.stage.height);
    copy.drawImage(this.base, 0, 0);
    this.lit.clear();
    this.lanesInto = new Map(this.game.map.junctions.map((j) => [j.id, [...this.game.map.lanes.values()].filter((l) => l.to === j.id)]));
    this.lamps = paintLamps(this.unit);
    this.fleet = new Fleet(this.site, this.unit);
  }

  private hit(e: MouseEvent): Hit | null {
    const box = this.el.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * WIDTH;
    const y = ((e.clientY - box.top) / box.height) * HEIGHT;
    const detour = !!this.mission?.gear?.detour;
    // A camera over a street is a reason to close the street. Its recording has a key below the map.
    const spot = this.spots.find((s) => Math.hypot(s.x - x, s.y - y) < 1.5 && !(detour && s.tool === 'camera' && this.game.world.gear.cameras.find((c) => c.id === s.id)!.at.includes(':')));
    if (spot) return { tool: spot.tool, id: spot.id, axis: 'NS' };
    const memory = !this.game.world.running && this.memories.find((m) => Math.hypot(m.x - x, m.y - y) < 0.8);
    if (memory) return { tool: 'memory', id: memory.mission.id, axis: 'NS' };
    if (this.aim === 'truck') {
      const lane = this.laneAt(x, y);
      return lane && { tool: 'truck', id: `${lane.from}:${lane.to}`, axis: lane.axis };
    }
    let best: Hit | null = null;
    // Where streets can be closed, the lights leave them some room.
    let near = detour ? 1.9 : 2.6;
    for (const j of this.game.map.junctions) {
      if (j.round) continue;
      const dx = x - j.x;
      const dy = y - j.y;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < near) {
        near = d;
        best = { tool: this.aim, id: j.id, axis: Math.abs(dx) > Math.abs(dy) ? 'EW' : 'NS' };
      }
    }
    if (best || !detour) return best;
    const lane = this.laneAt(x, y);
    return lane && { tool: 'way', id: `${lane.from}:${lane.to}`, axis: lane.axis };
  }

  /** The side of a street under the pointer. */
  private laneAt(x: number, y: number): Lane | null {
    let best: Lane | null = null;
    let near = 0.9;
    for (const l of this.game.map.lanes.values()) {
      if (l.from[0] !== 'M' || l.to[0] !== 'M') continue;
      const along = (x - l.x0) * l.dx + (y - l.y0) * l.dy;
      const off = Math.abs((x - l.x0) * l.dy - (y - l.y0) * l.dx);
      if (along < 0 || along > l.len || off >= near) continue;
      near = off;
      best = l;
    }
    return best;
  }

  draw(dt: number, time: number, ago = 0) {
    beforePicture(ago);
    if (!this.unit || !this.fleet || !this.inSight) return;
    const g = this.ctx;
    const { world } = this.game;
    const night = this.site.look.light !== 'day';
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.updateLights();
    g.drawImage(this.stage, 0, 0, this.el.width, this.el.height);
    g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    this.fleet.draw(g, this.calm ? 0 : time);
    this.drawRoute(g, this.calm ? 0 : time);
    if (world.ambush) this.drawPrey(g, world.ambush, this.calm ? 0 : time);
    // After the route, which does not lead over open water.
    drawGround(g, world, this.site, this.calm ? 0 : time, (gap) => this.fleet?.draw(g, this.calm ? 0 : time, gap));
    if (this.hover && (this.hover.tool === 'way' || this.hover.tool === 'memory' ? !world.running : this.game.obeys(this.hover.tool, this.hover.id))) this.drawHover(g, this.hover);
    for (const street of this.game.shut) this.drawShut(g, street);
    // Under the numbers, so the one that is looked for can be read.
    for (const id of [this.mark, this.hint]) if (id) this.drawMark(g, id, this.calm ? 0.5 : (time * 1.1) % 1);
    this.drawSignals(g);
    for (const car of [...world.traffic.cars, ...leaving(world.traffic.cars)]) {
      if (car === world.car || (car.kind && car.kind !== 'taxi' && car.kind !== 'prey' && !car.smashed)) continue;
      const [x, y, a] = seat(car);
      if (car.kind === 'patrol') {
        // The safe has met it.
        drawPatrol(g, [x, y, a + 0.5], 0);
        drawTrouble(g, car, this.calm ? 0 : time);
        continue;
      }
      // Thrown off its line by the blow.
      const bent = world.wreck?.cars.indexOf(car) ?? -1;
      const off = car.smashed ? (car.paint % 2 ? 0.28 : -0.24) : bent < 0 ? 0 : bent ? 0.35 : -0.3;
      if (car.body) drawBody(g, car, night, off);
      else drawCar(g, [x, y, a + off], car.kind ? C.route : PAINTS[car.paint], night, !!car.kind);
      if (car.kind === 'taxi') drawRoofSign(g, x, y);
      if (car.stuck) drawTrouble(g, car, this.calm ? 0 : time);
    }
    const wear = this.paint ? {} : this.wear();
    const hero = (at: [number, number, number]) => drawCar(g, at, this.paint || C.route, night, true, wear, this.calm ? 0 : time);
    drawRamp(g, world, this.calm ? 0.3 : time, hero);
    const pose = world.loaded ? null : this.heroPose(dt);
    if (!this.calm) this.trail.move(wear.trail, pose, CAR, dt);
    this.trail.draw(g, wear.trail);
    const last = this.game.places[this.game.places.length - 1];
    if (last.place.kind === 'pier') drawLaunch(g, last, world.run.state === 'arrived' ? Math.max(0, this.homing - DRIVE - 0.6) : 0);
    if (pose) {
      const pulse = this.calm ? 0.5 : (time * 1.4) % 1;
      g.globalAlpha = 0.9 - pulse * 0.8;
      g.strokeStyle = this.paint || '#ff7a1a';
      g.lineWidth = 0.14;
      circle(g, pose[0], pose[1], 0.7 + pulse * 0.9);
      g.stroke();
      g.globalAlpha = 1;
      if (world.car) drawSafe(g, world, pose);
      aloft(g, world, pose, hero);
      if (world.boarding) {
        g.strokeStyle = '#fff';
        g.lineWidth = 0.2;
        g.beginPath();
        g.arc(pose[0], pose[1], 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - world.boarding / BOARDING));
        g.stroke();
      }
    }
    if (world.beat && !this.game.mission.free) {
      // As far as they look up at a light.
      const [x, y] = seat(world.beat);
      g.strokeStyle = 'rgba(120, 165, 255, .55)';
      g.lineWidth = 0.1;
      g.setLineDash([0.5, 0.6]);
      circle(g, x, y, SEES);
      g.stroke();
      g.setLineDash([]);
    }
    drawDevices(g, world, this.calm ? 0 : time, !!this.mission?.gear?.unmarked);
    for (const p of world.patrols) drawPatrol(g, seat(p), this.calm ? 0 : time);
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
    if (car) return seat(car);
    if (run.state === 'luring') {
      this.homing = 0;
      return driveway(places[0], world.prey?.stage === 'taken' ? Math.max(0, 1 - world.prey.wait / DRIVE) : 0, false);
    }
    if (run.state === 'countdown' && !world.ambush) {
      this.homing = 0;
      return driveway(places[0], Math.max(0, 1 - Math.min(run.t, COUNTDOWN) / DRIVE), false);
    }
    if (run.state === 'arrived') {
      this.homing += dt;
      return driveway(places[places.length - 1], Math.min(1, this.homing / DRIVE), true);
    }
    return driveway(places[0], 0, false);
  }

  /** The way of those the crew waits for, where they want to go, and the street where they have to come past. */
  private drawPrey(g: Ctx, { kind, at, to, goal }: Ambush, time: number) {
    const { world, map } = this.game;
    const way = world.preyWay;
    if (way.length) {
      const first = world.prey?.cars[0];
      g.beginPath();
      if (first) {
        const [x, y] = seat(first);
        g.moveTo(x, y);
        if (first.inTurn) g.lineTo(way[0].x0, way[0].y0);
      } else g.moveTo(way[0].x0, way[0].y0);
      way.forEach((lane, i) => {
        g.lineTo(lane.x1, lane.y1);
        const next = way[i + 1];
        if (!next) return;
        const t = turn(lane, next);
        for (let k = 1; k <= 6; k++) {
          const [x, y] = t.at((t.len * k) / 6);
          g.lineTo(x, y);
        }
      });
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(16, 20, 20, .55)';
      g.lineWidth = 0.42;
      g.stroke();
      g.strokeStyle = C.prey;
      g.lineWidth = 0.24;
      g.setLineDash([0.28, 0.42]);
      g.lineDashOffset = -time * 1.4;
      g.stroke();
      g.setLineDash([]);
    }
    if (world.run.state === 'driving') return;
    const main = world.prey?.cars[ESCORT[kind].main];
    if (main) {
      const [x, y] = seat(main);
      g.strokeStyle = 'rgba(16, 20, 20, .6)';
      g.lineWidth = 0.34;
      circle(g, x, y, 0.98);
      g.stroke();
      g.strokeStyle = C.prey;
      g.lineWidth = 0.17;
      g.stroke();
    }
    const gate = map.nodes.get(to)!;
    // Not under the name of the place where the car goes.
    const taken = this.game.places.some(({ box }) => Math.abs((box[0] + box[2]) / 2 - gate.x) < 6 && box[3] < gate.y && box[3] > gate.y - 5);
    drawName(g, t(goal), gate.x, taken ? gate.y + 3.4 : gate.y);
    const [a, b] = at.split(':');
    const lane = map.lanes.get(`${a}>${b}`)!;
    drawAim(g, lane);
  }

  private drawMark(g: Ctx, mark: string, pulse: number) {
    const lane = this.game.map.lanes.get(mark.replace(':', '>'));
    if (lane) drawAim(g, lane);
    const at = lane
      ? { x: (lane.x0 + lane.x1) / 2, y: (lane.y0 + lane.y1) / 2 }
      : (this.game.map.nodes.get(mark) ?? this.spots.find((s) => s.id === mark));
    if (!at) return;
    // Dark under light, so the ring is seen on snow and at night.
    for (const [colour, width] of [['rgba(16, 20, 20, .8)', 0.62], ['#fff', 0.3]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      circle(g, at.x, at.y, 2.3);
      g.stroke();
    }
    g.strokeStyle = `rgba(255, 255, 255, ${0.9 - pulse * 0.9})`;
    g.lineWidth = 0.2;
    circle(g, at.x, at.y, 2.3 + pulse * 2.4);
    g.stroke();
    // The number that is looked for stays readable.
    if (this.game.world.signals.has(mark)) this.drawPlate(g, this.game.map.nodes.get(mark)!);
  }

  /** A striped bar across a street the car is not to take. */
  private drawShut(g: Ctx, street: string, faint = false) {
    const l = this.game.map.lanes.get(street.replace(':', '>'));
    if (!l) return;
    const back = this.game.map.lanes.get(`${l.to}>${l.from}`) ?? l;
    g.save();
    g.globalAlpha = faint ? 0.55 : 1;
    g.translate((l.x0 + back.x0) / 2, (l.y0 + back.y0) / 2);
    g.rotate(l.axis === 'EW' ? Math.PI / 2 : 0);
    const [w, high] = [halfOf(this.game.map.nodes.get(l.from)!, this.game.map.nodes.get(l.to)!) * 2 + 0.5, 0.5];
    g.fillStyle = 'rgba(0, 0, 0, .4)';
    g.fillRect(-w / 2 + 0.08, -high / 2 + 0.1, w, high);
    g.beginPath();
    g.rect(-w / 2, -high / 2, w, high);
    g.clip();
    g.fillStyle = '#fff';
    g.fillRect(-w / 2, -high / 2, w, high);
    g.fillStyle = '#c8281c';
    for (let x = -w; x < w; x += 0.7) {
      g.beginPath();
      g.moveTo(x, high / 2);
      g.lineTo(x + 0.35, high / 2);
      g.lineTo(x + 0.35 + high, -high / 2);
      g.lineTo(x + high, -high / 2);
      g.fill();
    }
    g.restore();
  }

  private drawHover(g: Ctx, { tool, id, axis }: Hit) {
    if (tool === 'way') return this.drawShut(g, id, true);
    if (tool === 'memory') {
      const m = this.memories.find((x) => x.mission.id === id)!;
      g.strokeStyle = '#fff';
      g.lineWidth = 0.16;
      circle(g, m.x, m.y, 1);
      g.stroke();
      return;
    }
    if (tool === 'truck') return drawAim(g, this.game.map.lanes.get(id.replace(':', '>'))!);
    const n = this.game.map.nodes.get(id);
    if (tool !== 'light') {
      const s = n ?? this.spots.find((p) => p.id === id)!;
      g.strokeStyle = tool === 'radio' ? '#9cc0ff' : tool === 'crash' ? C.green : C.yellow;
      g.lineWidth = 0.22;
      circle(g, s.x, s.y, 2);
      g.stroke();
      return;
    }
    if (!n) return;
    g.fillStyle = 'rgba(61, 240, 139, .3)';
    const { ew = ROAD_HALF, ns = ROAD_HALF } = n;
    if (axis === 'EW') g.fillRect(n.x - ns - 1.8, n.y - ew, ns * 2 + 3.6, ew * 2);
    else g.fillRect(n.x - ns, n.y - ew - 1.8, ns * 2, ew * 2 + 3.6);
  }

  private drawRoute(g: Ctx, time: number) {
    const route = this.game.map.routeLanes(this.game.route);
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

  /** The lights into the picture below everything else, but only at junctions where one has changed. */
  private updateLights() {
    // The window is being resized: a sharp picture follows in a moment.
    if (this.stage.width !== this.el.width) return;
    const { signals, traffic } = this.game.world;
    const g = this.stage.getContext('2d')!;
    for (const j of this.game.map.junctions) {
      const s = signals.get(j.id);
      if (!s) continue;
      const dark = traffic.dark.has(j.id);
      const state = dark ? 'dark' : `${s.light('NS')} ${s.light('EW')}`;
      if (this.lit.get(j.id) === state) continue;
      this.lit.set(j.id, state);
      // Whole pixels, or a seam would show.
      const around = AROUND + Math.max(j.ew ?? ROAD_HALF, j.ns ?? ROAD_HALF) - ROAD_HALF;
      const side = Math.ceil(around * 2 * this.unit);
      const [x, y] = [j.x, j.y].map((v) => Math.round((v - around) * this.unit));
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(x, y, side, side);
      g.drawImage(this.base, x, y, side, side, x, y, side, side);
      g.setTransform(this.unit, 0, 0, this.unit, 0, 0);
      for (const lane of this.lanesInto.get(j.id)!) this.drawLamp(g, lane, dark ? 'dark' : s.light(lane.axis));
    }
  }

  private drawLamp(g: Ctx, lane: Lane, light: Shown) {
    g.save();
    g.translate(lane.x1, lane.y1);
    g.rotate(Math.atan2(lane.dy, lane.dx));
    for (let row = 0; row < lane.rows; row++) g.drawImage(this.lamps[light], -GLOW, -GLOW - row * ROW, GLOW * 2, GLOW * 2);
    g.restore();
  }

  /** On top of the route: its own lamps, and how long a forced light still holds. */
  private drawSignals(g: Ctx) {
    const { signals, traffic } = this.game.world;
    for (const lane of this.game.map.routeLanes(this.game.route)) {
      const s = signals.get(lane.to);
      if (s) this.drawLamp(g, lane, traffic.dark.has(lane.to) ? 'dark' : s.light(lane.axis));
    }
    for (const j of this.game.map.junctions) {
      const s = signals.get(j.id);
      if (!s?.forced) continue;
      g.lineWidth = 0.2;
      g.strokeStyle = 'rgba(255, 255, 255, .25)';
      circle(g, j.x, j.y, 0.55);
      g.stroke();
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(j.x, j.y, 0.55, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(0, s.hold)) / HOLD);
      g.stroke();
    }
  }

  private drawPlate(g: Ctx, j: Node) {
    // Nothing on a roundabout can be switched, so its number is of use to nobody.
    if (j.round) return;
    const route = this.game.route.includes(j.id);
    const own = this.game.isOwn(j.id);
    g.fillStyle = own ? C.own : route ? C.route : C.plate;
    const [right, top] = plateAt(j);
    g.fillRect(right - PLATE, top, PLATE, 0.85);
    g.fillStyle = route || own ? '#1d1206' : C.ink;
    g.font = `700 0.86px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(j.id, right - PLATE / 2, top + 0.45);
  }
}

function circle(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

/** A dark plate at the edge of the board: somebody else's way ends here. */
function drawName(g: Ctx, text: string, x: number, y: number) {
  const name = text.toUpperCase();
  g.font = `700 0.95px ${FONT}`;
  const w = g.measureText(name).width + 0.7;
  const left = Math.min(WIDTH - w - 0.15, Math.max(0.15, x - w / 2));
  const top = Math.min(HEIGHT - 1.25, Math.max(0.15, y - 2.3));
  g.fillStyle = '#1b2224';
  g.fillRect(left, top, w, 1.1);
  g.fillStyle = C.prey;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, left + w / 2, top + 0.59);
}

/** The motorboat at the pier, and how it goes off down the river. */
function drawLaunch(g: Ctx, { x, y, fx, fy }: Placed, t: number) {
  const far = 1.5 * t * t;
  const out = Math.min(1, t / 1.6);
  // Away from the land first, then along it to the nearer edge.
  const way = x < WIDTH / 2 ? -1 : 1;
  const px = x - fx * (0.9 + out * 1.1) + (fx ? 0 : way * (0.62 + far));
  const py = y - fy * (0.9 + out * 1.1) + (fx ? way * (0.62 + far) : 0);
  if (px < -3 || px > WIDTH + 3 || py < -3 || py > HEIGHT + 3) return;
  g.save();
  g.translate(px, py);
  g.rotate((fx ? Math.PI / 2 : 0) + (way < 0 ? Math.PI : 0));
  if (t > 0) {
    g.fillStyle = 'rgba(255, 255, 255, .5)';
    g.beginPath();
    g.moveTo(-0.5, -0.16);
    g.lineTo(-0.5 - Math.min(2.4, 0.5 + t), -0.55);
    g.lineTo(-0.8, 0);
    g.lineTo(-0.5 - Math.min(2.4, 0.5 + t), 0.55);
    g.lineTo(-0.5, 0.16);
    g.fill();
  }
  g.fillStyle = '#f4efe2';
  g.beginPath();
  g.moveTo(-0.6, -0.27);
  g.lineTo(0.2, -0.27);
  g.quadraticCurveTo(0.65, -0.2, 0.85, 0);
  g.quadraticCurveTo(0.65, 0.2, 0.2, 0.27);
  g.lineTo(-0.6, 0.27);
  g.fill();
  g.fillStyle = '#8a4f33';
  g.fillRect(-0.48, -0.17, 0.62, 0.34);
  g.fillStyle = '#2b3a40';
  g.fillRect(0.14, -0.2, 0.12, 0.4);
  g.fillRect(-0.72, -0.08, 0.14, 0.16);
  if (t > 0) {
    g.fillStyle = C.route;
    circle(g, -0.1, 0, 0.1);
    g.fill();
  }
  g.restore();
}

/** A plate with a letter and a name at the back of the yard. */
function pin(g: Ctx, { letter, place, box, fy }: Placed, done: boolean) {
  const name = t(place.name).toUpperCase();
  g.font = `700 0.95px ${FONT}`;
  const w = g.measureText(name).width + 1.75;
  const x = Math.min(WIDTH - w - 0.15, Math.max(0.15, (box[0] + box[2]) / 2 - w / 2));
  // Away from the street, or below the building if the board ends there.
  const above = fy >= 0 ? box[1] - (place.kind === 'pier' ? 2 : 1.05) : box[3] - 0.05;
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

/** All four corners blink, and a triangle stands on the road behind it. */
function drawTrouble(g: Ctx, car: Car, time: number) {
  const [x, y, a] = seat(car);
  const on = Math.floor(time * 2.6) % 2 === 0;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (on) {
    for (const [dx, dy] of [[0.4, 0.2], [0.4, -0.2], [-0.4, 0.2], [-0.4, -0.2]]) {
      g.fillStyle = 'rgba(255, 176, 32, .35)';
      circle(g, dx, dy, 0.26);
      g.fill();
      g.fillStyle = '#ffc531';
      circle(g, dx, dy, 0.1);
      g.fill();
    }
  }
  if (car.smashed) {
    // Glass on the road.
    g.fillStyle = 'rgba(230, 240, 240, .8)';
    for (let i = 0; i < 7; i++) g.fillRect(-0.55 + ((i * 37) % 11) / 10, -0.42 + ((i * 53) % 9) / 10, 0.05, 0.05);
  } else if (car.v < 0.05) {
    g.translate(-1.15, 0);
    g.beginPath();
    g.moveTo(0.2, -0.24);
    g.lineTo(0.2, 0.24);
    g.lineTo(-0.2, 0);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = '#d3301c';
    g.lineWidth = 0.1;
    g.stroke();
  }
  g.restore();
}

/** A patrol car with a beacon and a ring, so that nobody loses it in the traffic. */
function drawRoofSign(g: Ctx, x: number, y: number) {
  for (let i = 0; i < 6; i++) {
    g.fillStyle = (i + (i >> 1)) % 2 ? '#161b19' : '#ffe08a';
    g.fillRect(x - 0.18 + (i % 2) * 0.18, y - 0.18 + (i >> 1) * 0.12, 0.18, 0.12);
  }
}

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

/** Everything of the town that is not just a car. `off` turns what has been hit. */
function drawBody(g: Ctx, car: Car, night: boolean, off = 0) {
  const pose = seat(car);
  const [x, y, a] = [pose[0], pose[1], pose[2] + off];
  const paint = PAINTS[car.paint];
  const box = (l: number, w: number, at: number, colour: string, r: number) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(at - l / 2, -w / 2, l, w, r);
    g.fill();
  };
  const shade = (l: number, w: number, at: number) => {
    g.fillStyle = 'rgba(0, 0, 0, .35)';
    g.fillRect(at - l / 2 + 0.05, -w / 2 + 0.09, l, w);
  };
  const beam = (from: number, width: number) => {
    if (!night) return;
    g.fillStyle = 'rgba(255, 226, 150, .22)';
    g.beginPath();
    g.moveTo(from, -width);
    g.lineTo(from + 1.5, -width - 0.34);
    g.lineTo(from + 1.5, width + 0.34);
    g.lineTo(from, width);
    g.fill();
  };
  if (car.body === 'lorry') {
    // The trailer hangs on the cab and cuts the corner a little.
    const [nose, tail] = [behind(car, 0.2), behind(car, TRAILER + 0.1)];
    g.save();
    g.translate((nose[0] + tail[0]) / 2, (nose[1] + tail[1]) / 2);
    g.rotate(Math.atan2(nose[1] - tail[1], nose[0] - tail[0]));
    shade(1.5, 0.56, -0.05);
    box(1.5, 0.56, -0.05, '#e4e6dd', 0.05);
    g.fillStyle = paint;
    g.fillRect(-0.72, -0.07, 1.34, 0.14);
    g.strokeStyle = 'rgba(20, 28, 28, .28)';
    g.lineWidth = 0.03;
    for (const at of [-0.45, -0.1, 0.25]) {
      g.beginPath();
      g.moveTo(at, -0.28);
      g.lineTo(at, 0.28);
      g.stroke();
    }
    g.restore();
  }
  if (car.body === 'bus') {
    // The front axle is where a car would be, the other one follows its tracks.
    const tail = behind(car, BUS);
    const middle = [(x + tail[0]) / 2, (y + tail[1]) / 2, Math.atan2(y - tail[1], x - tail[0]) + off];
    const long = CAR + BUS;
    g.save();
    g.translate(middle[0], middle[1]);
    g.rotate(middle[2]);
    beam(long / 2, 0.18);
    shade(long, 0.54, 0);
    box(long, 0.54, 0, BUSES[car.paint % BUSES.length], 0.1);
    g.fillStyle = 'rgba(255, 255, 255, .82)';
    g.fillRect(-long / 2 + 0.12, -0.17, long - 0.36, 0.34);
    // Hatches in the roof, the windscreen, and the number over it.
    g.fillStyle = 'rgba(30, 40, 42, .3)';
    for (const at of [-0.5, -0.05, 0.38]) g.fillRect(at - 0.1, -0.09, 0.2, 0.18);
    g.fillStyle = 'rgba(20, 28, 28, .8)';
    g.fillRect(long / 2 - 0.16, -0.23, 0.11, 0.46);
    if (car.rest !== null && car.halt && car.v < 0.1) {
      // The doors are open.
      g.fillStyle = '#ffe9a8';
      for (const at of [-0.42, 0.45]) g.fillRect(at - 0.11, 0.24, 0.22, 0.05);
    }
    g.restore();
    return;
  }
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (car.body === 'moto') {
    beam(0.3, 0.05);
    shade(0.62, 0.14, 0);
    box(0.64, 0.12, 0, '#1d2422', 0.06);
    // Handlebars, shoulders and a helmet.
    box(0.05, 0.36, 0.17, '#1d2422', 0.02);
    box(0.17, 0.32, -0.05, '#39423d', 0.07);
    g.fillStyle = paint === '#edefe6' ? '#c8281c' : paint;
    circle(g, -0.02, 0, 0.115);
    g.fill();
  } else if (car.body === 'taxi') {
    beam(0.42, 0.14);
    shade(CAR, 0.44, 0);
    box(CAR, 0.44, 0, '#f2c21c', 0.13);
    g.fillStyle = 'rgba(20, 28, 28, .78)';
    g.fillRect(0.07, -0.15, 0.15, 0.3);
    g.fillRect(-0.31, -0.15, 0.09, 0.3);
    // Checkers along both sides and a lamp on the roof.
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fff' : '#161b19';
      g.fillRect(-0.3 + i * 0.1, -0.22, 0.1, 0.06);
      g.fillRect(-0.3 + i * 0.1, 0.16, 0.1, 0.06);
    }
    g.fillStyle = '#fff';
    g.fillRect(-0.12, -0.1, 0.1, 0.2);
  } else if (car.body === 'ambulance') {
    beam(0.5, 0.16);
    shade(1, 0.5, 0);
    box(1, 0.5, 0, '#f4f5ef', 0.07);
    g.fillStyle = '#d3301c';
    g.fillRect(-0.46, -0.25, 0.92, 0.05);
    g.fillRect(-0.46, 0.2, 0.92, 0.05);
    g.fillRect(-0.33, -0.05, 0.34, 0.1);
    g.fillRect(-0.21, -0.17, 0.1, 0.34);
    g.fillStyle = 'rgba(20, 28, 28, .78)';
    g.fillRect(0.28, -0.2, 0.13, 0.4);
    g.fillStyle = '#3f7dff';
    g.fillRect(0.13, -0.2, 0.08, 0.4);
  } else if (car.body === 'police') {
    beam(0.42, 0.14);
    shade(CAR, 0.46, 0);
    box(CAR, 0.46, 0, '#f4f5ef', 0.12);
    g.fillStyle = '#2f5fd0';
    g.fillRect(-0.4, -0.23, 0.8, 0.08);
    g.fillRect(-0.4, 0.15, 0.8, 0.08);
    g.fillStyle = 'rgba(20, 28, 28, .78)';
    g.fillRect(0.08, -0.15, 0.15, 0.3);
    g.fillRect(-0.32, -0.15, 0.09, 0.3);
    g.fillStyle = '#2f5fd0';
    g.fillRect(-0.1, -0.16, 0.1, 0.16);
    g.fillStyle = '#d3301c';
    g.fillRect(-0.1, 0, 0.1, 0.16);
  } else if (car.body === 'cash') {
    beam(0.52, 0.16);
    shade(1.06, 0.56, 0);
    box(1.06, 0.56, 0, '#3f5a4c', 0.06);
    // Steel plates, a yellow stripe, and small windows.
    g.strokeStyle = 'rgba(255, 255, 255, .28)';
    g.lineWidth = 0.03;
    g.strokeRect(-0.46, -0.2, 0.66, 0.4);
    g.fillStyle = '#e9c33f';
    g.fillRect(-0.53, -0.28, 1.06, 0.06);
    g.fillRect(-0.53, 0.22, 1.06, 0.06);
    circle(g, -0.13, 0, 0.12);
    g.fill();
    g.fillStyle = 'rgba(16, 22, 22, .85)';
    g.fillRect(0.32, -0.17, 0.09, 0.34);
  } else if (car.body === 'prison') {
    beam(0.58, 0.16);
    shade(1.2, 0.56, 0);
    box(1.2, 0.56, 0, '#8b969b', 0.06);
    g.fillStyle = '#33414a';
    g.fillRect(-0.6, -0.28, 1.2, 0.07);
    g.fillRect(-0.6, 0.21, 1.2, 0.07);
    // A hatch in the roof and bars over it.
    g.fillRect(-0.34, -0.13, 0.36, 0.26);
    g.fillStyle = '#c3cbce';
    for (let i = 0; i < 4; i++) g.fillRect(-0.3 + i * 0.09, -0.13, 0.03, 0.26);
    g.fillStyle = 'rgba(16, 22, 22, .85)';
    g.fillRect(0.38, -0.21, 0.11, 0.42);
    g.fillStyle = '#3f7dff';
    g.fillRect(0.2, -0.17, 0.08, 0.34);
  } else if (car.body === 'limousine') {
    beam(0.55, 0.13);
    shade(1.12, 0.44, 0);
    box(1.12, 0.44, 0, '#14181b', 0.14);
    g.fillStyle = 'rgba(160, 190, 205, .55)';
    g.fillRect(0.16, -0.14, 0.13, 0.28);
    g.fillRect(-0.42, -0.14, 0.09, 0.28);
    g.fillStyle = 'rgba(255, 255, 255, .16)';
    g.fillRect(-0.28, -0.12, 0.4, 0.05);
    // Two little flags on the wings.
    g.fillStyle = '#d3301c';
    g.fillRect(0.4, -0.27, 0.12, 0.07);
    g.fillRect(0.4, 0.2, 0.12, 0.07);
  } else if (car.body === 'escort') {
    beam(0.43, 0.14);
    shade(CAR, 0.48, 0);
    box(CAR, 0.48, 0, '#23292d', 0.1);
    g.fillStyle = 'rgba(160, 190, 205, .5)';
    g.fillRect(0.06, -0.16, 0.14, 0.32);
    g.fillRect(-0.33, -0.16, 0.08, 0.32);
    g.fillStyle = '#3f7dff';
    g.fillRect(-0.08, -0.16, 0.07, 0.32);
  } else if (car.body === 'van') {
    beam(0.46, 0.16);
    shade(0.94, 0.5, 0);
    box(0.94, 0.5, 0, paint, 0.08);
    g.fillStyle = 'rgba(255, 255, 255, .3)';
    g.fillRect(-0.42, -0.19, 0.6, 0.38);
    g.fillStyle = 'rgba(20, 28, 28, .75)';
    g.fillRect(0.25, -0.2, 0.13, 0.4);
  } else {
    beam(0.43, 0.2);
    shade(0.46, 0.54, 0.19);
    box(0.46, 0.54, 0.19, paint, 0.09);
    g.fillStyle = 'rgba(20, 28, 28, .78)';
    g.fillRect(0.25, -0.22, 0.12, 0.44);
  }
  g.restore();
}

function drawCar(g: Ctx, [x, y, a]: [number, number, number], paint: string, night = false, hero = false, wear: Wear = {}, time = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const l = hero ? CAR * 1.15 : CAR;
  if (wear.glow) drawGlow(g, wear, l, time);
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
  g.fillStyle = wear.paint ? bodyPaint(g, wear, l, time) : paint;
  g.beginPath();
  g.roundRect(-l / 2, -w / 2, l, w, 0.13);
  g.fill();
  if (hero) {
    g.strokeStyle = '#fff';
    g.lineWidth = 0.09;
    g.stroke();
  }
  if (hero) drawStripe(g, wear, l, w);
  g.fillStyle = 'rgba(20, 28, 28, .75)';
  g.fillRect(l * 0.08, -w / 2 + 0.07, 0.15, w - 0.14);
  g.fillRect(-l * 0.36, -w / 2 + 0.07, 0.09, w - 0.14);
  if (wear.roof) drawRoof(g, wear, l, time);
  g.restore();
}

function paintLabels(g: Ctx, labels: Site['look']['labels'], site: Site) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 1.05px ${FONT}`;
  const names = labels.map(({ x, y, text }) => ({ x, y, text: text[getLang()] }));
  for (const { text, x, y, w, scale } of placeLabels(names, site, (s) => g.measureText(s).width)) {
    const h = LABEL_HEIGHT * scale;
    const top = y - h / 2;
    g.font = `700 ${1.05 * scale}px ${FONT}`;
    g.fillStyle = 'rgba(30, 38, 34, .45)';
    g.fillRect(x - w / 2 + 0.07, top + 0.09, w, h);
    g.fillStyle = C.plate;
    g.fillRect(x - w / 2, top, w, h);
    g.fillStyle = C.ink;
    g.fillText(text, x, y + 0.05);
  }
}

type Shown = 'red' | 'yellow' | 'green' | 'dark';
/** Half a side of the square around a junction that holds its four lamps, in tiles. */
const AROUND = 2.45;
/** Half a side of a lamp picture, in tiles: the glow needs room. */
const GLOW = 1.4;

/** The four lamps with their glow, painted once. A blur for every lamp in every frame is what makes a canvas slow. */
function paintLamps(unit: number): Record<Shown, HTMLCanvasElement> {
  const one = (light: Shown) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(GLOW * 2 * unit);
    const g = c.getContext('2d')!;
    g.scale(unit, unit);
    g.translate(GLOW, GLOW);
    g.fillStyle = '#161b19';
    g.fillRect(-0.24, -0.4, 0.4, 0.8);
    g.fillStyle = C[light];
    g.shadowColor = C[light];
    g.shadowBlur = light === 'dark' ? 0 : unit * 0.55;
    if (light === 'green') {
      // An arrow, so the state does not depend on colour alone.
      g.beginPath();
      g.moveTo(-0.14, -0.34);
      g.lineTo(0.5, 0);
      g.lineTo(-0.14, 0.34);
      g.fill();
    } else g.fillRect(-0.14, -0.33, 0.2, 0.66);
    return c;
  };
  return { red: one('red'), yellow: one('yellow'), green: one('green'), dark: one('dark') };
}
