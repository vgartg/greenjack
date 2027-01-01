import type { Bridge, Garage, Power, Sign, Tool } from './gear';
import { exitFor, hunt, toward } from './hunt';
import type { Placed } from './places';
import { dist, type Axis, type CityMap, type Lane } from './map';
import { rng } from './rng';
import { Signal } from './signal';
import { Traffic, type Car } from './traffic';

export type RunState = 'idle' | 'countdown' | 'driving' | 'arrived' | 'stopped' | 'noticed' | 'caught' | 'late';

export interface Run {
  state: RunState;
  t: number;
  /** Junction the car got stuck in front of. */
  at: string;
  peak: number;
}

/** A getaway: patrols come from these gates, so many seconds after the start. */
export interface Chase {
  patrols: { gate: string; after: number }[];
}

export interface Devices {
  signs: Sign[];
  bridges: Bridge[];
  power: Power | null;
  garage: Garage | null;
  radio: boolean;
  trucks: number;
  flood: string | null;
}

export const noDevices = (): Devices => ({ signs: [], bridges: [], power: null, garage: null, radio: false, trucks: 0, flood: null });

export interface Truck {
  car: Car;
  street: string;
  /** Seconds it still blocks the street. Null while it is on its way. */
  left: number | null;
}

/** Done, no such thing, or not at the moment. */
export type Outcome = 'done' | 'none' | 'busy';

export const COUNTDOWN = 3;
/** The longest the car waits for a moment at which it would not get through by itself. */
const PATIENT = 15;
const LOOK = 1.5;
/** Seconds at a stop. */
export const BOARDING = 3;
/** In a chase the player has to switch twice as much, so each change counts half. */
const CHASE_HEAT = 0.5;
const CHASE_PACE = 1.12;
/** Seconds each trick lasts, and how much attention it draws. */
export const LASTS = { sign: 20, radio: 14, bridge: 14, power: 16, truck: 24, garage: 15 } as const;
const COSTS: Record<Exclude<Tool, 'light'>, number> = { sign: 6, radio: 8, bridge: 12, power: 14, truck: 5, garage: 3 };
/** The dispatcher does not believe two reports in a row. */
const RADIO_REST = 10;
const POWER_REST = 12;
const BELL = 2;
/** A patrol this close sees where the car went. */
export const SEEN = 5;
/** Time in the garage after which the patrols leave. */
const LOST = 4;
/** Seconds from the garage door back to the street. */
export const LEAVING = 1.4;
/** Two lanes of one street are 0.8 apart: meeting head-on counts. */
const CATCH = 1.15;
const HEAT_CHANGE = 9;
const HEAT_DECAY = 1.2;
const PATIENCE = 14;
const HEAT_WAITING = 0.6;

/** The city: signals, traffic, the player's car and how nervous the operators are. */
export class World {
  signals = new Map<string, Signal>();
  /** Steps since the player came. */
  ticks = 0;
  /** Steps spent on looking ahead. */
  looked = 0;
  traffic: Traffic;
  car: Car | null = null;
  patrols: Car[] = [];
  /** Seconds left at a stop, 0 while driving. */
  boarding = 0;
  /** Stops already made. */
  visited = 0;
  trucks: Truck[] = [];
  /** Where the patrols believe the car is, and for how long. */
  decoy: { id: string; left: number } | null = null;
  radioRest = 0;
  /** The car while it stands in the garage. */
  hidden: Car | null = null;
  /** The patrols have given up. */
  lost = false;
  /** What has helped in this run. */
  used = new Set<Tool>();
  heat = 0;
  run: Run = { state: 'idle', t: 0, at: '', peak: 0 };
  onRunEnd: (run: Run) => void = () => {};

  constructor(
    readonly map: CityMap,
    readonly route: string[],
    seed: number,
    readonly chase: Chase | null = null,
    /** Start, stops and finish. Without them the car crosses the whole map. */
    readonly places: Placed[] = [],
    readonly gear: Devices = noDevices(),
    /** Seconds the car may take. With a limit it may also stop. */
    readonly limit = Infinity,
    population = 70,
  ) {
    const rnd = rng(seed);
    for (const j of map.junctions) this.signals.set(j.id, new Signal(6.5 + rnd() * 1.5, rnd() * 20));
    this.traffic = new Traffic(map, this.signals, rnd, population, [route[0], ...(chase?.patrols.map((p) => p.gate) ?? [])]);
    // The jam is there before the player comes.
    if (gear.flood) for (let i = 0; i < 900; i++) this.step(1 / 30);
    this.ticks = 0;
  }

  /** A truck that has done its job may be ordered again. */
  get trucksLeft() {
    return this.gear.trucks - this.trucks.length;
  }

  get running() {
    return this.run.state === 'countdown' || this.run.state === 'driving';
  }

  /** The node the player's car is heading for. */
  get ahead(): string {
    const { car } = this;
    if (!car) return '';
    return car.inTurn && car.next ? car.next.to : car.lane.to;
  }

  force(id: string, axis: Axis): boolean {
    const signal = this.signals.get(id);
    if (!signal) return false;
    this.used.add('light');
    if (signal.force(axis)) this.addHeat(HEAT_CHANGE * (this.chase ? CHASE_HEAT : 1));
    return true;
  }

  /** Everything but the lights. The id is a device, a junction or a street. */
  act(tool: Exclude<Tool, 'light'>, id: string): Outcome {
    const done = this[tool](id);
    if (done !== 'done') return done;
    this.used.add(tool);
    this.addHeat(COSTS[tool] * (this.chase ? CHASE_HEAT : 1));
    return done;
  }

  private sign(id: string): Outcome {
    const sign = this.gear.signs.find((s) => s.id === id);
    if (!sign) return 'none';
    if (sign.left > 0) return 'busy';
    sign.left = LASTS.sign;
    return 'done';
  }

  private radio(id: string): Outcome {
    if (!this.gear.radio || !this.signals.has(id)) return 'none';
    if (this.decoy || this.radioRest > 0) return 'busy';
    this.decoy = { id, left: LASTS.radio };
    return 'done';
  }

  private bridge(id: string): Outcome {
    const bridge = this.gear.bridges.find((b) => b.id === id);
    if (!bridge) return 'none';
    if (bridge.stage !== 'down' || bridge.open > 0) return 'busy';
    bridge.stage = 'bell';
    bridge.left = BELL;
    return 'done';
  }

  private power(id: string): Outcome {
    const { power } = this.gear;
    if (power?.id !== id) return 'none';
    if (power.out > 0 || power.rest > 0) return 'busy';
    power.out = LASTS.power;
    return 'done';
  }

  private truck(street: string): Outcome {
    const [a, b] = street.split(':');
    const lane = this.map.lanes.get(`${a}>${b}`);
    if (!this.gear.trucks || !lane || !this.signals.has(a) || !this.signals.has(b)) return 'none';
    if (!this.trucksLeft || this.trucks.some((t) => t.street === street)) return 'busy';
    // It has to come up the right side of the street, so it never uses the opposite lane.
    const reverse = new Set([`${b}>${a}`]);
    const taken = new Set([this.route[0], ...(this.chase?.patrols.map((p) => p.gate) ?? [])]);
    const gate = this.map.gates
      .filter((g) => !taken.has(g.id))
      .reduce((p, q) => (dist(q.x - lane.x0, q.y - lane.y0) < dist(p.x - lane.x0, p.y - lane.y0) ? q : p));
    const truck: Truck = { car: null!, street, left: null };
    truck.car = this.traffic.addPatrol(
      gate.id,
      1.4,
      (at) => {
        if (truck.left === 0) return toward(this.map, at, exitFor(this.map, lane.x1, lane.y1));
        return at.to === a && at.from !== b ? lane : toward(this.map, at, a, reverse);
      },
      'truck',
    );
    truck.car.halt = { lane, s: lane.len / 2 };
    this.trucks.push(truck);
    return 'done';
  }

  private garage(id: string): Outcome {
    const { garage } = this.gear;
    if (garage?.id !== id) return 'none';
    if (garage.open > 0) return 'busy';
    garage.open = LASTS.garage;
    return 'done';
  }

  private stepGear(dt: number) {
    const { gear, traffic } = this;
    traffic.avoided.clear();
    for (const s of gear.signs) {
      s.left = Math.max(0, s.left - dt);
      if (s.left) traffic.avoided.add(s.lane.key);
    }
    traffic.flooded.clear();
    if (gear.flood && !traffic.avoided.has(gear.flood)) traffic.flooded.add(gear.flood);

    if (this.decoy && (this.decoy.left -= dt) <= 0) {
      this.decoy = null;
      this.radioRest = RADIO_REST;
    }
    this.radioRest = Math.max(0, this.radioRest - dt);

    traffic.barriers.clear();
    for (const b of gear.bridges) this.stepBridge(b, dt);

    traffic.dark.clear();
    if (gear.power) {
      const p = gear.power;
      if (p.out > 0) {
        p.out = Math.max(0, p.out - dt);
        if (p.out) for (const id of p.feeds) traffic.dark.add(id);
        else p.rest = POWER_REST;
      } else p.rest = Math.max(0, p.rest - dt);
    }

    for (const t of this.trucks) {
      const { halt, lane, inTurn, s } = t.car;
      if (t.left === null) {
        if (halt && lane === halt.lane && !inTurn && halt.s - s < 0.05) t.left = LASTS.truck;
      } else if (t.left > 0) {
        t.left = Math.max(0, t.left - dt);
        if (!t.left) t.car.halt = undefined;
      }
    }
    this.trucks = this.trucks.filter((t) => traffic.cars.includes(t.car));
    if (gear.garage && !this.hidden) gear.garage.open = Math.max(0, gear.garage.open - dt);
  }

  private stepBridge(b: Bridge, dt: number) {
    if (b.stage === 'bell' || b.stage === 'up') {
      b.left = Math.max(0, b.left - dt);
      // Nobody is lifted into the air: the leaves wait until the span is empty.
      const busy = this.traffic.cars.some((c) => !c.inTurn && b.lanes.includes(c.lane) && this.along(b, c) < b.half + 0.5);
      if (b.stage === 'bell' && !b.left && !busy) {
        b.stage = 'up';
        b.left = LASTS.bridge;
      } else if (b.stage === 'up' && !b.left) b.stage = 'down';
    }
    b.open = Math.min(1, Math.max(0, b.open + (b.stage === 'up' ? dt : -dt)));
    if (b.stage === 'down' && !b.open) return;
    for (const lane of b.lanes) {
      const middle = Math.abs(b.x - lane.x0) * Math.abs(lane.dx) + Math.abs(b.y - lane.y0) * Math.abs(lane.dy);
      this.traffic.barriers.set(lane.key, middle - b.half - 0.7);
    }
  }

  /** Distance of a car from the middle of a bridge. */
  private along(b: Bridge, car: Car): number {
    const [x, y] = Traffic.pose(car);
    return b.axis === 'EW' ? Math.abs(x - b.x) : Math.abs(y - b.y);
  }

  launch() {
    if (this.running) return;
    // Whatever still works from before counts for this run.
    this.used.clear();
    if ([...this.signals.values()].some((s) => s.forced)) this.used.add('light');
    if (this.gear.signs.some((s) => s.left > 0)) this.used.add('sign');
    if (this.gear.bridges.some((b) => b.stage !== 'down')) this.used.add('bridge');
    if (this.gear.garage?.open) this.used.add('garage');
    if (this.gear.power?.out) this.used.add('power');
    if (this.decoy) this.used.add('radio');
    if (this.trucks.some((t) => t.left !== 0)) this.used.add('truck');
    let wait = COUNTDOWN;
    // A run is won by the player and not by the traffic: start when the town alone would stop the car.
    // In a chase the patrols do that, and the moment they come must not move.
    if (!this.chase && [...this.used].every((tool) => tool === 'light')) while (wait < COUNTDOWN + PATIENT && this.byItself(wait)) wait += LOOK;
    this.run = { state: 'countdown', t: wait, at: '', peak: this.heat };
  }

  /** Plays the run to its end in a copy of the city, with nobody at the keys. */
  private byItself(wait: number): boolean {
    const copy: { -readonly [K in keyof World]: World[K] } & World = Object.assign(Object.create(World.prototype), this);
    copy.signals = new Map([...this.signals].map(([id, s]) => [id, s.copy()]));
    copy.traffic = this.traffic.copy(copy.signals);
    const { signs, bridges, power, garage } = this.gear;
    copy.gear = { ...this.gear, signs: signs.map((s) => ({ ...s })), bridges: bridges.map((b) => ({ ...b })), power: power && { ...power }, garage: garage && { ...garage } };
    copy.patrols = [];
    copy.used = new Set();
    copy.onRunEnd = () => {};
    copy.run = { state: 'countdown', t: wait, at: '', peak: 0 };
    for (let i = 0; copy.running && i < 5400; i++, this.looked++) copy.step(1 / 30);
    return copy.run.state === 'arrived';
  }

  step(dt: number) {
    this.ticks++;
    for (const s of this.signals.values()) s.step(dt);
    this.stepGear(dt);
    this.traffic.step(dt);
    this.patrols = this.patrols.filter((p) => this.traffic.cars.includes(p));
    const impatient = this.traffic.cars.filter((c) => c !== this.car && c.wait > PATIENCE).length;
    this.heat = Math.max(0, this.heat - HEAT_DECAY * dt);
    // A jam they have made themselves does not surprise them.
    if (impatient && !this.gear.flood) this.addHeat(impatient * HEAT_WAITING * dt);
    this.stepRun(dt);
  }

  /** Nobody is on the way and nothing the player has done is still at work. */
  get calm(): boolean {
    const { signs, bridges, power, garage } = this.gear;
    return (
      !this.running && !this.decoy && !this.radioRest && !this.trucks.length && !garage?.open && !power?.out && !power?.rest &&
      signs.every((s) => !s.left) && bridges.every((b) => b.stage === 'down' && !b.open) && [...this.signals.values()].every((s) => !s.forced)
    );
  }

  /** Distance from the car to the closest patrol, as the crow flies. */
  get danger(): number {
    if (!this.car) return Infinity;
    const [x, y] = Traffic.pose(this.car);
    return Math.min(
      ...this.patrols.map((p) => {
        const [px, py] = Traffic.pose(p);
        return dist(px - x, py - y);
      }),
      Infinity,
    );
  }

  private addHeat(amount: number) {
    // Without power the control room sees nothing.
    if (this.gear.power?.out) return;
    this.heat += amount;
    this.run.peak = Math.max(this.run.peak, Math.min(100, this.heat));
    if (this.heat < 100) return;
    for (const s of this.signals.values()) s.release();
    this.heat = 50;
    this.end('noticed');
  }

  private stepRun(dt: number) {
    const run = this.run;
    if (run.state === 'countdown') {
      run.t -= dt;
      if (run.t > 0) return;
      run.t = 0;
      run.state = 'driving';
      this.car = this.traffic.addPlanned(this.map.routeLanes(this.route), this.places[0]?.s);
      this.lost = false;
      this.visited = 0;
      this.boarding = 0;
      this.sent = 0;
      this.nextStop();
    } else if (run.state === 'driving' && this.car) {
      run.t += dt;
      if (run.t > this.limit) this.end('late');
      else if (this.hidden) this.hide(this.hidden, dt);
      else if (this.isHome(this.car)) this.end('arrived');
      else if (this.atGarage(this.car)) this.pullIn(this.car);
      else if (!this.chase) {
        if (this.limit === Infinity && this.car.wait > 0.4 && !this.atStop(this.car)) this.end('stopped');
      } else if (this.danger < CATCH) this.end('caught');
      else this.sendPatrols(this.chase);
      if (this.car && !this.hidden && this.atStop(this.car)) this.board(dt);
    }
  }

  private atGarage(car: Car): boolean {
    const { garage } = this.gear;
    return !!garage?.open && !this.lost && car.lane === garage.plot.lane && !car.inTurn && Math.abs(car.s - garage.plot.s) < 0.25;
  }

  private pullIn(car: Car) {
    if (this.danger < SEEN) return this.end('caught');
    this.traffic.remove(car);
    this.hidden = car;
    this.gear.garage!.inside = 0;
    this.gear.garage!.leaving = 0;
  }

  /** The car waits behind the door until the patrols are gone and there is a gap in the traffic. */
  private hide(car: Car, dt: number) {
    const garage = this.gear.garage!;
    garage.inside += dt;
    if (garage.inside > LOST) this.lost = true;
    if (!garage.leaving) {
      if (this.lost && this.danger > SEEN + 2 && garage.inside > LOST + 1) garage.leaving = LEAVING;
      return;
    }
    // At the kerb it waits for a gap.
    garage.leaving = Math.max(0.01, garage.leaving - dt);
    if (garage.leaving > 0.01 || !this.traffic.rejoin(car)) return;
    this.hidden = null;
    garage.leaving = 0;
    garage.open = 0;
  }

  private isHome(car: Car): boolean {
    if (!this.traffic.cars.includes(car)) return true;
    const last = this.places[this.places.length - 1];
    return !!last && car.lane === last.lane && !car.inTurn && car.s >= last.s;
  }

  private nextStop() {
    const stop = this.places.slice(1, -1)[this.visited];
    if (this.car) this.car.halt = stop && { lane: stop.lane, s: stop.s };
  }

  private atStop({ halt, lane, inTurn, s }: Car): boolean {
    return !!halt && halt.lane === lane && !inTurn && halt.s - s < 0.05;
  }

  private board(dt: number) {
    if (!this.boarding) this.boarding = BOARDING;
    this.boarding = Math.max(0, this.boarding - dt);
    if (this.boarding) return;
    this.visited++;
    this.car!.wait = 0;
    this.nextStop();
  }

  private sent = 0;

  private sendPatrols({ patrols }: Chase) {
    const next = patrols[this.sent];
    if (!next || this.lost || this.run.t < next.after) return;
    this.sent++;
    this.patrols.push(this.traffic.addPatrol(next.gate, CHASE_PACE, (lane) => this.chooseWay(lane)));
  }

  private chooseWay(lane: Lane): Lane | null {
    // They know which bridges are up, but not where the lights are red.
    const closed = new Set(this.traffic.barriers.keys());
    if (this.lost || !this.car) return toward(this.map, lane, exitFor(this.map, lane.x1, lane.y1), closed);
    if (this.decoy) return toward(this.map, lane, this.decoy.id, closed);
    return hunt(this.map, lane, this.car, closed);
  }

  /** Ends a run that is only being watched. */
  skip() {
    if (this.running) this.end('stopped');
  }

  private end(state: RunState) {
    this.run.state = state;
    for (const p of this.patrols) this.traffic.remove(p);
    this.patrols = [];
    this.hidden = null;
    if (this.gear.garage) this.gear.garage.open = 0;
    if (this.car) {
      this.run.at = this.ahead;
      this.traffic.remove(this.car);
      this.car = null;
    }
    this.onRunEnd(this.run);
  }
}
