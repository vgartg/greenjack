import type { Bridge, Camera, Garage, Post, Power, Sign, Stunt, Tool, Tram } from './gear';
import { exitFor, hunt, toward } from './hunt';
import { ESCORT, PREY_PACE, TAKING, wayOf, type Ambush, type Prey } from './prey';
import type { Placed } from './places';
import { crossing, dist, type Axis, type CityMap, type Lane } from './map';
import { rng, type Rng } from './rng';
import { Signal } from './signal';
import { CAR, TRAILER, Traffic, type Car } from './traffic';
import { KEYS, TRACE, Watchers } from './watchers';

export type RunState = 'idle' | 'countdown' | 'luring' | 'driving' | 'missed' | 'arrived' | 'stopped' | 'noticed' | 'traced' | 'caught' | 'late' | 'seen' | 'followed' | 'crashed';

export interface Run {
  state: RunState;
  t: number;
  /** Junction the car got stuck in front of, or the camera that has seen it. */
  at: string;
  peak: number;
}

/** A getaway: patrols come from these gates, so many seconds after the start. */
export interface Chase {
  patrols: { gate: string; after: number }[];
  /** No patrol may be nearer than this, in tiles, when the car turns into the yard: they would see where it lives. */
  unseen?: number;
}

export interface Devices {
  signs: Sign[];
  bridges: Bridge[];
  power: Power | null;
  garage: Garage | null;
  radio: boolean;
  trucks: number;
  flood: string | null;
  posts: Post[];
  /** May the posts be moved at all? */
  canPost: boolean;
  tram: Tram | null;
  cameras: Camera[];
  crash: boolean;
  taxi: boolean;
  stunt: Stunt | null;
  shut: { walks: string[]; rails: string[] };
  /** Where buses stop, by street. */
  stops: ReadonlyMap<string, number>;
}

export const noDevices = (): Devices => ({ signs: [], bridges: [], power: null, garage: null, radio: false, trucks: 0, flood: null, posts: [], canPost: false, tram: null, cameras: [], crash: false, taxi: false, stunt: null, shut: { walks: [], rails: [] }, stops: new Map() });

export interface Truck {
  car: Car;
  street: string;
  /** Seconds it still blocks the street. Null while it is on its way. */
  left: number | null;
}

/** Green on all sides of one junction, and the two cars that have believed it. */
export interface Wreck {
  id: string;
  /** Waiting for it to happen, or happened. */
  stage: 'open' | 'crashed';
  left: number;
  cars: Car[];
  /** Patrols that have to see to it. */
  called: Car[];
  /** Who is going to meet whom, and how far along their way that is. */
  pair?: { car: Car; next: Lane; at: number }[];
}

/** An orange car that is not ours. */
export interface Taxi {
  car: Car;
  /** The junction it has been ordered to, until it has been there. */
  to: string | null;
  /** Seconds until the patrol has read the papers of the driver. Null until one has stopped it. */
  check: number | null;
  by: Car | null;
  /** They have looked at it once. */
  known: boolean;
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
export const LASTS = { sign: 20, radio: 14, bridge: 14, power: 16, truck: 24, garage: 15, post: 10, tram: 14, camera: 16, crash: 22, taxi: 12 } as const;
const COSTS: Record<Exclude<Tool, 'light'>, number> = { sign: 6, radio: 8, bridge: 12, power: 14, truck: 5, garage: 3, post: 4, tram: 9, camera: 5, crash: 16, taxi: 6 };
/** How long a camera needs to know a car. */
const KNOWS = 0.5;
/** A recording is made of the seconds before it. With the car on it, it would be no help. */
export const TAPE = 4;
/** Behind the nose of a tram, in tiles. */
export const TRAM = 2.3;
const TRAM_REST = 3;
/** The dispatcher does not believe two reports in a row. */
const RADIO_REST = 10;
const POWER_REST = 12;
/** Seconds everybody has green. Without cars from both sides nothing happens in them. */
export const CLASH = 12;
const CRASH_REST = 15;
const TAXI_REST = 15;
/** As many patrols go to an accident. */
const CALLED = 2;
/** Two middles this close have met. */
const TOUCH = 0.72;
const BELL = 2;
/** A patrol this close sees where the car went. */
export const SEEN = 5;
/** Time in the garage after which the patrols leave. */
const LOST = 4;
/** Seconds from the garage door back to the street. */
export const LEAVING = 1.4;
/** Two lanes of one street are 0.8 apart: meeting head-on counts. */
const CATCH = 1.15;
/** In front of something shut the car has nowhere to go: a patrol behind it is enough. */
const NOWHERE = 1.4;
const HEAT_CHANGE = 9;
const HEAT_DECAY = 1.2;
/**
 * Orders to one junction that change nothing. A double click is forgiven; whoever goes on hammering fills the journal, and every
 * further order inside `within` steps costs more.
 */
const HAMMER = { within: 75, free: 1, from: 3, most: 8 };
/** With an accident on the screen they look at little else. */
const BUSY = 0.5;
/** The safe: length of the cable, how soon it stops sliding, and how close to it a patrol is hit. */
const TOW = { cable: 1.35, slides: 1.6, hits: 1.3, pace: 0.95, lies: 7 };
/** The lorry: its pace, and how close to its ramp the car gets on. */
const HAUL = { pace: 0.64, ramp: 1.5 };
/** In a jump the leaves rise by so much a second. Above `steep` nobody gets up them any more, below `flat` nobody notices. */
const JUMP = { rise: 0.24, steep: 0.78, flat: 0.06, run: 1.2, pace: 1.45 };
/** Seconds in the air. */
export const FLIGHT = 1.15;
const PATIENCE = 14;
const HEAT_WAITING = 0.6;
/** A police car on its beat: how often there is one, how far it sees a light change out of turn, and what that costs. */
export const SEES = 4.5;
const BEAT = { chance: 0.5, costs: 1.5, rest: 12 };
/** In a town where things happen: somebody breaks down about so often and stands for so long, in seconds. */
const BREAKS = { every: 22, more: 20, lasts: 32 };
/** Every so many seconds somebody may not look at the road. Mostly everybody does. */
const BUMPS = { every: 9, chance: 0.05 };
/** Refused requests make the operators suspicious, but for that alone nobody steps in. */
const SUSPECT = 60;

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
  wreck: Wreck | null = null;
  crashRest = 0;
  taxi: Taxi | null = null;
  taxiRest = 0;
  /** What has last made the operators look up, the latest first. */
  notes: { what: Tool | 'refused' | 'hammer'; id: string; amount: number; at: number }[] = [];
  /** A police car that happens to be in the town. */
  beat: Car | null = null;
  private beatRest = Infinity;
  private beatLuck: Rng;
  /** Whom the crew waits for, in this run. */
  prey: Prey | null = null;
  /** The car while it stands in the garage. */
  hidden: Car | null = null;
  /** The patrols have given up. */
  lost = false;
  /** Every light in the town is switched off. Only in the sandbox. */
  off = false;
  /** What hangs on the cable, and where it was a step ago. */
  safe: { x: number; y: number; px: number; py: number } | null = null;
  /** Patrols it has taken out in this run. */
  knocked = 0;
  /** The lorry with the ramp, and whether the car is on it. */
  hauler: Car | null = null;
  loaded = false;
  private hauled: Lane | null = null;
  /** Seconds left in the air, and the jumps of this run. */
  flying = 0;
  jumps = 0;
  /** What has helped in this run. */
  used = new Set<Tool>();
  /** Breakdowns and bumps come from a dice of their own, so the rest of the town stays as it was. */
  private luck: Rng | null = null;
  private breaks = 3;
  private bumps = BUMPS.every;
  /** What the operators are up to. */
  watchers: Watchers;
  /** 0: they never do anything of the kind. 1: they look at junctions. 2: they look for the player as well. */
  nerve: 0 | 1 | 2 = 0;
  heat = 0;
  run: Run = { state: 'idle', t: 0, at: '', peak: 0 };
  onRunEnd: (run: Run) => void = () => {};

  constructor(
    readonly map: CityMap,
    public route: string[],
    seed: number,
    readonly chase: Chase | null = null,
    /** Start, stops and finish. Without them the car crosses the whole map. */
    readonly places: Placed[] = [],
    readonly gear: Devices = noDevices(),
    /** Seconds the car may take. With a limit it may also stop. */
    readonly limit = Infinity,
    population = 70,
    /** Nobody sits in the control room: the sandbox. */
    private readonly empty = false,
    /** Steps before this town began: another attempt may meet a patrol where the first did not. */
    past = 0,
    readonly ambush: Ambush | null = null,
  ) {
    this.watchers = new Watchers(rng(seed * 29 + past));
    const rnd = rng(seed);
    for (const j of map.junctions) if (!j.round) this.signals.set(j.id, new Signal(6.5 + rnd() * 1.5, rnd() * 20));
    this.traffic = new Traffic(map, this.signals, rnd, population, [route[0], ...(gear.stunt?.kind === 'hauler' ? [gear.stunt.line[0]] : []), ...(chase?.patrols.map((p) => p.gate) ?? [])], new Set([...gear.shut.walks, ...gear.shut.rails]), gear.stops);
    if (gear.tram) this.bringTram(gear.tram, true);
    if (map.plan.mishaps) this.luck = rng(seed * 31 + 7);
    this.beatLuck = rng(seed * 17 + past);
    if (!chase && !empty && this.beatLuck() < BEAT.chance) this.beatRest = 1;
    // The jam is there before the player comes.
    if (gear.flood) for (let i = 0; i < 900; i++) this.step(1 / 30);
    this.ticks = 0;
  }

  /** A truck that has done its job may be ordered again. */
  get trucksLeft() {
    return this.gear.trucks - this.trucks.length;
  }

  get running() {
    return this.run.state === 'countdown' || this.run.state === 'luring' || this.run.state === 'driving';
  }

  /** The node the player's car is heading for. */
  get ahead(): string {
    const { car } = this;
    if (!car) return '';
    return car.inTurn && car.next ? car.next.to : car.lane.to;
  }

  /** `byHand`: an order of the player, who can be seen hammering. */
  force(id: string, axis: Axis, byHand = false): boolean {
    const signal = this.signals.get(id);
    if (!signal) return false;
    this.used.add('light');
    // Under a camera that shows a recording nobody sees the lights change.
    const changed = signal.force(axis);
    if (this.gear.cameras.some((c) => c.at === id && c.left)) return true;
    if (!changed) {
      if (byHand) this.hammer(id);
      return true;
    }
    this.orders.set(id, { at: this.ticks, idle: 0 });
    this.addHeat(HEAT_CHANGE * (this.chase ? CHASE_HEAT : 1) * (this.wreck?.stage === 'crashed' || this.bumped ? BUSY : 1) * (this.beatSees(id) ? BEAT.costs : 1) * this.watchers.price(id), 'light', id);
    return true;
  }

  /** The last order to each junction, and how many in a row have changed nothing. */
  private orders = new Map<string, { at: number; idle: number }>();

  private hammer(id: string) {
    const last = this.orders.get(id);
    // Many requests of one instant are one order.
    if (last?.at === this.ticks) return;
    const idle = last && this.ticks - last.at < HAMMER.within ? last.idle + 1 : 0;
    this.orders.set(id, { at: this.ticks, idle });
    if (idle > HAMMER.free) this.addHeat(Math.min(HAMMER.most, HAMMER.from + idle - HAMMER.free - 1), 'hammer', id);
  }

  /** Does the police car on its beat stand close enough to see this light? */
  beatSees(id: string): boolean {
    const n = this.map.nodes.get(id);
    if (!n || !this.beat) return false;
    const [x, y] = Traffic.pose(this.beat);
    return dist(x - n.x, y - n.y) < SEES;
  }

  private stepBeat(dt: number) {
    if (this.beat && !this.traffic.cars.includes(this.beat)) {
      this.beat = null;
      this.beatRest = BEAT.rest;
    }
    if (this.beat || (this.beatRest -= dt) > 0) return;
    const gates = this.map.gates.filter((g) => g.id !== this.route[0] && !this.gear.shut.walks.includes(this.map.lanesFrom.get(g.id)![0].key) && !this.gear.shut.rails.includes(this.map.lanesFrom.get(g.id)![0].key));
    this.beat = this.traffic.beat(gates[Math.floor(this.beatLuck() * gates.length)].id);
    this.beatRest = 1;
  }

  /** Everything but the lights. The id is a device, a junction or a street. */
  act(tool: Exclude<Tool, 'light'>, id: string): Outcome {
    const done = tool === 'taxi' ? this.ordered(id) : this[tool](id);
    if (done !== 'done') return done;
    this.used.add(tool);
    this.addHeat(COSTS[tool] * (this.chase ? CHASE_HEAT : 1), tool, id);
    return done;
  }

  private sign(id: string): Outcome {
    const sign = this.gear.signs.find((s) => s.id === id);
    if (!sign) return 'none';
    if (sign.left > 0) return 'busy';
    sign.left = LASTS.sign;
    this.traffic.rethink(sign.lane.key);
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

  /** A second press brings them up early. */
  private post(id: string): Outcome {
    const post = this.gear.posts.find((p) => p.id === id);
    if (!post || !this.gear.canPost) return 'none';
    post.left = post.left ? 0 : LASTS.post;
    return 'done';
  }

  private tram(id: string): Outcome {
    const { tram } = this.gear;
    if (tram?.id !== id) return 'none';
    if (tram.stage !== 'ready') return 'busy';
    tram.stage = 'rolling';
    return 'done';
  }

  private camera(id: string): Outcome {
    const camera = this.gear.cameras.find((c) => c.id === id);
    if (!camera || camera.sealed) return 'none';
    if (camera.left || camera.ago < TAPE) return 'busy';
    camera.left = LASTS.camera;
    return 'done';
  }

  private crash(id: string): Outcome {
    const signal = this.signals.get(id);
    if (!this.gear.crash || !signal) return 'none';
    if (this.wreck || this.crashRest) return 'busy';
    signal.clash = CLASH;
    this.wreck = { id, stage: 'open', left: CLASH, cars: [], called: [] };
    return 'done';
  }

  private ordered(id: string): Outcome {
    const n = this.map.nodes.get(id);
    if (!this.gear.taxi || !n || !this.signals.has(id)) return 'none';
    if (this.taxi || this.taxiRest) return 'busy';
    const taken = new Set([this.route[0], ...(this.chase?.patrols.map((p) => p.gate) ?? [])]);
    const gate = this.map.gates.filter((g) => !taken.has(g.id)).reduce((p, q) => (dist(q.x - n.x, q.y - n.y) < dist(p.x - n.x, p.y - n.y) ? q : p));
    const taxi: Taxi = { car: null!, to: id, check: null, by: null, known: false };
    taxi.car = this.traffic.addPatrol(
      gate.id,
      1,
      (at) => {
        const closed = new Set([...this.traffic.barriers.keys(), ...this.gear.shut.rails, ...this.gear.shut.walks]);
        if (taxi.to && at.to !== taxi.to) return toward(this.map, at, taxi.to, closed);
        // The fare was not there: on through the town and out on the other side.
        taxi.to = null;
        const far = this.map.gates.filter((g) => !taken.has(g.id)).reduce((p, q) => (dist(q.x - gate.x, q.y - gate.y) > dist(p.x - gate.x, p.y - gate.y) ? q : p));
        return toward(this.map, at, far.id, closed);
      },
      'taxi',
    );
    this.taxi = taxi;
    return 'done';
  }

  /** What nobody has ordered: a car that gives up at the kerb, or two that meet. */
  private stepLuck(luck: Rng, dt: number) {
    const { traffic, car } = this;
    if ((this.breaks -= dt) <= 0) {
      // Never at the door of the player, and never where there is no way round.
      const doors = new Set(this.map.routeLanes(this.route).filter((_, i, all) => !i || i === all.length - 1));
      this.breaks = traffic.breakDown(luck, BREAKS.lasts, doors) ? BREAKS.every + luck() * BREAKS.more : 1;
    }
    if ((this.bumps -= dt) > 0) return;
    this.bumps = BUMPS.every;
    if (luck() >= BUMPS.chance) return;
    // On a street with one lane it would be the end of the run, and nobody could do anything about it.
    const way = new Set(this.map.routeLanes(this.route).filter((l, i, all) => l.rows < 2 || !i || i === all.length - 1));
    if (car) way.add(car.lane);
    traffic.bump(luck, way);
  }

  /** Two cars have met without any help. */
  get bumped() {
    return this.traffic.trouble.some((c) => c.smashed);
  }

  private stepWreck(dt: number) {
    this.crashRest = Math.max(0, this.crashRest - dt);
    const { wreck, traffic } = this;
    if (!wreck) return;
    wreck.left = Math.max(0, wreck.left - dt);
    if (wreck.stage === 'open') {
      const inside = traffic.cars.filter((c) => c.inTurn && c.lane.to === wreck.id && (!c.kind || c.kind === 'taxi'));
      for (const [i, a] of inside.entries()) {
        for (const b of inside.slice(i + 1)) {
          const [[ax, ay], [bx, by]] = [Traffic.pose(a), Traffic.pose(b)];
          if (a.lane.axis === b.lane.axis || dist(ax - bx, ay - by) > TOUCH) continue;
          a.held = b.held = true;
          Object.assign(wreck, { stage: 'crashed', left: LASTS.crash, cars: [a, b] });
          this.signals.get(wreck.id)!.clash = 0;
          return;
        }
      }
      if (!wreck.left) this.clearWreck();
      else this.meet(wreck);
      return;
    }
    for (const lane of this.map.lanes.values()) if (lane.to === wreck.id) traffic.barriers.set(lane.key, lane.len - CAR / 2);
    wreck.called = wreck.called.filter((p) => traffic.cars.includes(p));
    const n = this.map.nodes.get(wreck.id)!;
    const far = (c: Car) => dist(Traffic.pose(c)[0] - n.x, Traffic.pose(c)[1] - n.y);
    const free = this.patrols.filter((p) => !wreck.called.includes(p) && p !== this.taxi?.by);
    if (free.length && wreck.called.length < CALLED) wreck.called.push(free.reduce((a, b) => (far(b) < far(a) ? b : a)));
    if (!wreck.left) this.clearWreck();
  }

  /**
   * Two drivers who both have green and do not look to the side. Left to chance they would miss each other
   * most of the time, so the first two that can be in the same place together get there at the same moment.
   */
  private meet(wreck: Wreck) {
    const { traffic } = this;
    const fit = (c: Car) => traffic.cars.includes(c) && c.lane.to === wreck.id;
    if (wreck.pair && !wreck.pair.every((p) => fit(p.car))) this.part(wreck);
    if (!wreck.pair) {
      const first = [...this.map.lanes.values()].flatMap((lane) => {
        if (lane.to !== wreck.id) return [];
        const line = traffic.cars.filter((c) => c.lane === lane && !c.inTurn && !c.lat && !c.stuck);
        const c = line.reduce<Car | null>((a, b) => (a && a.s > b.s ? a : b), null);
        if (!c || c === this.car || (c.kind && c.kind !== 'taxi')) return [];
        const ways = c.kind ? [c.next!] : this.map.lanesFrom.get(wreck.id)!.filter((l) => l.to !== lane.from && !this.gear.shut.rails.includes(l.key) && !this.gear.shut.walks.includes(l.key));
        return ways.filter(Boolean).map((next) => ({ car: c, next }));
      });
      let best = CLASH * 1.9;
      for (const [i, a] of first.entries()) {
        for (const b of first.slice(i + 1)) {
          if (a.car.lane.axis === b.car.lane.axis) continue;
          const [sa, sb] = crossing(a.car.lane, a.next, b.car.lane, b.next) ?? [Infinity, Infinity];
          const far = Math.max(sa - a.car.s, sb - b.car.s);
          if (far >= best || sa < a.car.s || sb < b.car.s) continue;
          best = far;
          wreck.pair = [{ ...a, at: sa }, { ...b, at: sb }];
        }
      }
      for (const p of wreck.pair ?? []) p.car.next = p.next;
    }
    if (!wreck.pair) return this.draw(wreck.id);
    const way = wreck.pair.map((p) => Math.max(0.01, p.at - p.car.s - (p.car.inTurn ? p.car.lane.len : 0)));
    const far = Math.max(...way);
    wreck.pair.forEach((p, i) => (p.car.pace = way[i] / far));
  }

  /** An empty street gets a car from the next junction, or from outside the town. */
  private draw(id: string) {
    const { traffic } = this;
    for (const lane of this.map.lanes.values()) {
      if (lane.to !== id || this.gear.shut.rails.includes(lane.key) || this.gear.shut.walks.includes(lane.key)) continue;
      if (traffic.cars.some((c) => c.lane === lane || c.next === lane)) continue;
      if (this.map.nodes.get(lane.from)!.gate) traffic.enter(lane);
      else {
        const near = traffic.cars.filter((c) => !c.kind && !c.plan && !c.inTurn && c.lane.to === lane.from && c.lane.from !== id);
        if (near.length) near.reduce((a, b) => (b.lane.len - b.s < a.lane.len - a.s ? b : a)).next = lane;
      }
    }
  }

  private part(wreck: Wreck) {
    for (const p of wreck.pair ?? []) p.car.pace = p.car.kind ? 1 : undefined;
    wreck.pair = undefined;
  }

  /** Towed away. */
  private clearWreck() {
    if (this.wreck) this.part(this.wreck);
    for (const c of this.wreck?.cars ?? []) if (c !== this.car) this.traffic.remove(c);
    // Nothing has happened, so nobody has to rest either.
    this.crashRest = this.wreck?.stage === 'crashed' ? CRASH_REST : 0;
    this.wreck = null;
  }

  private stepTaxi(dt: number) {
    this.taxiRest = Math.max(0, this.taxiRest - dt);
    const { taxi, traffic } = this;
    if (!taxi) return;
    if (!traffic.cars.includes(taxi.car)) {
      this.freeTaxi();
      this.taxi = null;
      this.taxiRest = TAXI_REST;
      return;
    }
    if (taxi.check === null) {
      const [x, y] = Traffic.pose(taxi.car);
      const by = this.patrols.find((p) => !this.wreck?.called.includes(p) && dist(Traffic.pose(p)[0] - x, Traffic.pose(p)[1] - y) < CATCH + 0.3);
      if (!by || taxi.car.held) return;
      Object.assign(taxi, { check: LASTS.taxi, by });
      taxi.car.held = by.held = true;
    } else if (taxi.check > 0) {
      taxi.check = Math.max(0, taxi.check - dt);
      if (!taxi.check) this.freeTaxi();
    }
  }

  private freeTaxi() {
    const { taxi } = this;
    if (!taxi) return;
    taxi.known = true;
    if (taxi.by) taxi.by.held = false;
    taxi.by = null;
    taxi.car.held = false;
  }

  /** Patrols that are after the car and not busy with something else. */
  private get free(): Car[] {
    return this.patrols.filter((p) => p !== this.taxi?.by && !(this.wreck?.stage === 'crashed' && this.wreck.called.includes(p)));
  }

  private stepPost(p: Post, dt: number) {
    p.left = Math.max(0, p.left - dt);
    const [barrier, over] = [p.lanes[0].len / 2 - 0.85, 0.95];
    // They do not come up under a car.
    const busy = !p.left && p.sunk > 0 && this.traffic.cars.some((c) => !c.inTurn && p.lanes.includes(c.lane) && Math.abs(c.s - c.lane.len / 2) < over);
    p.sunk = Math.min(1, Math.max(0, p.sunk + (p.left || busy ? dt : -dt) * 1.6));
    if (p.sunk < 1) for (const lane of p.lanes) this.traffic.barriers.set(lane.key, barrier);
  }

  /** At first it stands at the stop already. Later ones have to come in from the edge. */
  private bringTram(tram: Tram, there: boolean) {
    const from = there ? tram.line.indexOf(tram.stop) : 0;
    const halt = { lane: tram.stop, s: tram.stop.len - 0.7 };
    const car = this.traffic.addPlanned(tram.line.slice(from), there ? halt.s : 0);
    Object.assign(car, { kind: 'tram', long: TRAM, pace: 0.85, halt });
    if (there) car.v = 0;
    tram.car = car;
    tram.stage = there ? 'ready' : 'coming';
    const [x, y, a] = Traffic.pose(car);
    tram.trail = Array.from({ length: 60 }, (_, i) => [x - car.lane.dx * i * 0.06, y - car.lane.dy * i * 0.06, a]);
  }

  private stepTram(tram: Tram, dt: number) {
    const { car } = tram;
    const { traffic } = this;
    if (!car) {
      tram.left = Math.max(0, tram.left - dt);
      if (!tram.left) this.bringTram(tram, false);
      return;
    }
    const pose = Traffic.pose(car);
    if (dist(pose[0] - tram.trail[0][0], pose[1] - tram.trail[0][1]) > 0.05) tram.trail = [pose, ...tram.trail].slice(0, 70);
    if (!traffic.cars.includes(car)) {
      tram.car = null;
      tram.stage = 'away';
      tram.left = TRAM_REST;
      return;
    }
    if (tram.stage === 'coming') {
      if (car.lane === tram.stop && !car.inTurn && tram.stop.len - car.s < 0.8) tram.stage = 'ready';
      return;
    }
    if (tram.stage === 'ready') return;
    const crossing = car.lane === tram.stop;
    const clear = !crossing && car.s > TRAM * 0.8;
    if (tram.stage === 'leaving' && clear) {
      car.free = false;
      return;
    }
    // Everybody else waits in front of the junction.
    for (const lane of this.map.lanes.values()) if (lane.to === tram.at && lane !== tram.stop) traffic.barriers.set(lane.key, lane.len - CAR / 2);
    if (tram.stage === 'rolling' && car.halt) {
      const box = traffic.cars.some((c) => c !== car && c.lane.to === tram.at && (c.inTurn || c.s > c.lane.len - CAR / 2 + 0.05));
      if (box) return;
      car.halt = undefined;
      car.free = true;
    } else if (tram.stage === 'rolling' && car.inTurn && Traffic.part(car) > 0.62) {
      tram.stage = 'stuck';
      tram.left = LASTS.tram;
      car.held = true;
    } else if (tram.stage === 'stuck') {
      tram.left = Math.max(0, tram.left - dt);
      if (tram.left) return;
      car.held = false;
      tram.stage = 'leaving';
    }
  }

  /** The nearest the car comes to the middle of a picture that is not a recording. */
  private watch(dt: number): Camera | null {
    const at = this.car && !this.hidden ? Traffic.pose(this.car) : null;
    for (const c of this.gear.cameras) {
      c.left = Math.max(0, c.left - dt);
      const inView = !!at && dist(at[0] - c.x, at[1] - c.y) < c.view;
      c.ago = inView ? 0 : c.ago + dt;
      c.seen = inView && !c.left ? c.seen + dt : 0;
    }
    return this.empty ? null : (this.gear.cameras.find((c) => c.seen >= KNOWS) ?? null);
  }

  private stepGear(dt: number) {
    const { gear, traffic } = this;
    traffic.avoided.clear();
    for (const s of gear.signs) {
      s.left = Math.max(0, s.left - dt);
      if (s.left) traffic.avoided.add(s.lane.key);
    }
    const { stunt } = gear;
    // At such a bridge a board sends everybody round, and behind such a lorry nobody wants to drive.
    if (stunt?.kind === 'jump') for (const b of gear.bridges) for (const l of b.lanes) traffic.avoided.add(l.key);
    if (this.hauler) for (const l of [this.hauler.lane, this.hauler.next, this.hauler.plan?.[0]]) if (l) traffic.avoided.add(l.key);
    traffic.flooded.clear();
    if (gear.flood && !traffic.avoided.has(gear.flood)) traffic.flooded.add(gear.flood);

    if (this.decoy && (this.decoy.left -= dt) <= 0) {
      this.decoy = null;
      this.radioRest = RADIO_REST;
    }
    this.radioRest = Math.max(0, this.radioRest - dt);

    traffic.barriers.clear();
    for (const b of gear.bridges) this.stepBridge(b, dt);
    for (const p of gear.posts) this.stepPost(p, dt);
    if (gear.tram) this.stepTram(gear.tram, dt);
    if (gear.crash) this.stepWreck(dt);
    if (gear.taxi) this.stepTaxi(dt);

    traffic.dark.clear();
    if (this.off) for (const id of this.signals.keys()) traffic.dark.add(id);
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
      const busy = this.traffic.cars.some((c) => !c.inTurn && b.lanes.includes(c.lane) && this.along(b, c) < b.half + 0.5 + (c.long ?? 0));
      if (b.stage === 'bell' && !b.left && !busy) {
        b.stage = 'up';
        b.left = LASTS.bridge;
      } else if (b.stage === 'up' && !b.left) b.stage = 'down';
    }
    const rise = this.gear.stunt?.kind === 'jump' && b.stage === 'up' ? JUMP.rise : 1;
    b.open = Math.min(1, Math.max(0, b.open + (b.stage === 'up' ? dt * rise : -dt)));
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
    this.prey = null;
    if ([...this.signals.values()].some((s) => s.forced)) this.used.add('light');
    if (this.gear.signs.some((s) => s.left > 0)) this.used.add('sign');
    if (this.gear.bridges.some((b) => b.stage !== 'down')) this.used.add('bridge');
    if (this.gear.garage?.open) this.used.add('garage');
    if (this.gear.power?.out) this.used.add('power');
    if (this.decoy) this.used.add('radio');
    if (this.trucks.some((t) => t.left !== 0)) this.used.add('truck');
    if (this.gear.posts.some((p) => p.left)) this.used.add('post');
    if (this.gear.cameras.some((c) => c.left)) this.used.add('camera');
    if (this.wreck) this.used.add('crash');
    if (this.taxi) this.used.add('taxi');
    if (this.gear.tram && ['rolling', 'stuck', 'leaving'].includes(this.gear.tram.stage)) this.used.add('tram');
    let wait = COUNTDOWN;
    // A run is won by the player and not by the traffic: start when the town alone would stop the car.
    // In a chase the patrols do that, and the moment they come must not move.
    if (!this.chase && [...this.used].every((tool) => tool === 'light')) while (wait < COUNTDOWN + PATIENT && this.byItself(wait)) wait += LOOK;
    this.watchers.reset();
    this.run = { state: 'countdown', t: wait, at: '', peak: this.heat };
  }

  /** Plays the run to its end in a copy of the city, with nobody at the keys. */
  private byItself(wait: number): boolean {
    const copy: { -readonly [K in keyof World]: World[K] } & World = Object.assign(Object.create(World.prototype), this);
    copy.signals = new Map([...this.signals].map(([id, s]) => [id, s.copy()]));
    copy.traffic = this.traffic.copy(copy.signals);
    const { signs, bridges, power, garage, posts, cameras } = this.gear;
    // No mission with a tram ever asks.
    copy.gear = { ...this.gear, tram: null, posts: posts.map((p) => ({ ...p })), cameras: cameras.map((c) => ({ ...c })), signs: signs.map((s) => ({ ...s })), bridges: bridges.map((b) => ({ ...b })), power: power && { ...power }, garage: garage && { ...garage } };
    copy.luck = this.luck?.fork() ?? null;
    copy.patrols = [];
    // It drives on in the copy, but nobody looks out of it.
    copy.beat = null;
    copy.beatRest = Infinity;
    copy.used = new Set();
    copy.watchers = new Watchers(() => 0);
    copy.onRunEnd = () => {};
    copy.run = { state: 'countdown', t: wait, at: '', peak: 0 };
    for (let i = 0; copy.running && i < 5400; i++, this.looked++) copy.step(1 / 30);
    return copy.run.state === 'arrived';
  }

  step(dt: number) {
    this.ticks++;
    for (const s of this.signals.values()) s.step(dt);
    this.stepGear(dt);
    if (this.luck) this.stepLuck(this.luck, dt);
    this.stepBeat(dt);
    this.traffic.step(dt);
    this.patrols = this.patrols.filter((p) => this.traffic.cars.includes(p));
    const impatient = this.traffic.cars.filter((c) => c !== this.car && c.wait > PATIENCE && !this.traffic.troubled(c.lane)).length;
    this.heat = Math.max(0, this.heat - HEAT_DECAY * dt);
    // A jam they have made themselves does not surprise them.
    if (impatient && !this.gear.flood && this.wreck?.stage !== 'crashed' && !this.bumped) this.addHeat(impatient * HEAT_WAITING * dt);
    this.stepWatchers(dt);
    this.stepRun(dt);
  }

  /** Only while a car is out, and never in the sandbox. */
  private stepWatchers(dt: number) {
    const { run, car, watchers } = this;
    if (!this.nerve || (run.state !== 'driving' && run.state !== 'luring')) return;
    const at = car ? this.route.indexOf(car.lane.to, 1) : 0;
    const news = watchers.step(dt, this.gear.power?.out ? 0 : this.nerve > 1 ? this.heat : Math.min(this.heat, TRACE.from - 1), this.route.slice(Math.max(0, at)).filter((id) => this.signals.has(id)));
    if (news === 'keys') this.heat = Math.min(this.heat, KEYS.after);
    else if (news === 'found') {
      for (const s of this.signals.values()) s.release();
      this.heat = 0;
      this.end('traced');
    }
  }

  /** Nobody is on the way and nothing the player has done is still at work. */
  get calm(): boolean {
    const { signs, bridges, power, garage, posts, cameras, tram } = this.gear;
    return (
      posts.every((p) => !p.left && !p.sunk) && cameras.every((c) => !c.left) && (!tram || tram.stage === 'ready') && !this.wreck && !this.taxi &&
      !this.running && !this.decoy && !this.radioRest && !this.trucks.length && !garage?.open && !power?.out && !power?.rest &&
      signs.every((s) => !s.left) && bridges.every((b) => b.stage === 'down' && !b.open) && [...this.signals.values()].every((s) => !s.forced)
    );
  }

  /** Distance from the car to the closest patrol, as the crow flies. */
  get danger(): number {
    if (!this.car) return Infinity;
    const [x, y] = Traffic.pose(this.car);
    return Math.min(
      ...this.free.map((p) => {
        const [px, py] = Traffic.pose(p);
        return dist(px - x, py - y);
      }),
      Infinity,
    );
  }

  private note(what: Tool | 'refused' | 'hammer', id: string, amount: number) {
    this.notes = [{ what, id, amount, at: this.ticks }, ...this.notes].slice(0, 6);
  }

  private addHeat(amount: number, what?: Tool | 'hammer', id = '') {
    // Without power the control room sees nothing.
    if (this.gear.power?.out || this.empty) return;
    if (what) this.note(what, id, amount);
    this.heat += amount;
    this.run.peak = Math.max(this.run.peak, Math.min(100, this.heat));
    if (this.heat < 100) return;
    for (const s of this.signals.values()) s.release();
    // They have thrown the player out and go back to their tea.
    this.heat = 0;
    this.end('noticed');
  }

  /** Somebody is trying doors: a line in the journal of the service. */
  suspect(amount: number) {
    if (this.gear.power?.out || this.empty) return;
    this.note('refused', '', amount);
    this.heat = Math.max(this.heat, Math.min(SUSPECT, this.heat + amount));
    this.run.peak = Math.max(this.run.peak, Math.min(100, this.heat));
  }

  private stepRun(dt: number) {
    const run = this.run;
    const camera = this.watch(dt);
    if (run.state === 'countdown') {
      run.t -= dt;
      if (run.t > 0) return;
      run.t = 0;
      if (this.ambush) this.lure(this.ambush);
      else this.leave();
    } else if (run.state === 'luring' && this.prey) {
      this.stepPrey(this.prey, dt);
    } else if (run.state === 'driving' && this.car) {
      run.t += dt;
      if (this.gear.stunt) this.stepStunt(this.gear.stunt, this.car, dt);
      if (!this.car) return;
      if (run.t > this.limit) this.end('late');
      else if (camera) this.end('seen', camera.id);
      else if (this.wreck?.cars.includes(this.car)) this.end('crashed', this.wreck.id);
      else if (this.hidden) this.hide(this.hidden, dt);
      else if (this.isHome(this.car)) this.end(this.gear.stunt?.kind === 'hauler' ? 'missed' : this.alone ? 'arrived' : 'followed');
      else if (this.atGarage(this.car)) this.pullIn(this.car);
      else if (!this.chase) {
        if (this.limit === Infinity && !this.empty && this.car.wait > 0.4 && !this.atStop(this.car) && !this.car.lane.round) this.end('stopped');
      } else if (this.danger < (this.isShut(this.car) ? NOWHERE : CATCH)) this.end('caught');
      else this.sendPatrols(this.chase);
      if (this.car && !this.hidden && this.atStop(this.car)) this.board(dt);
    }
  }

  /** The orange car drives off. */
  private leave() {
    this.run.state = 'driving';
    this.car = this.traffic.addPlanned(this.map.routeLanes(this.route), this.places[0]?.s);
    this.lost = false;
    this.visited = 0;
    this.boarding = 0;
    this.sent = 0;
    this.nextStop();
    const { stunt } = this.gear;
    if (this.hauler) this.traffic.remove(this.hauler);
    this.hauler = null;
    this.hauled = null;
    this.loaded = false;
    this.safe = null;
    this.knocked = this.jumps = this.flying = 0;
    if (stunt?.kind !== 'tow') return;
    Object.assign(this.car, { long: TOW.cable, pace: TOW.pace });
    const [x, y] = Traffic.behind(this.car, TOW.cable);
    this.safe = { x, y, px: x, py: y };
  }

  private stepStunt(stunt: Stunt, car: Car, dt: number) {
    if (stunt.kind === 'tow') this.drag(car, dt);
    else if (stunt.kind === 'jump') this.leap(car, dt);
    else this.haul(stunt, car);
  }

  /** Has nobody been able to follow the car to its door? */
  private get alone(): boolean {
    const { stunt } = this.gear;
    return this.danger >= (this.chase?.unseen ?? 0) && (stunt?.kind !== 'jump' || this.jumps >= stunt.least);
  }

  /** The safe slides on the way it was going until the cable pulls it back. */
  private drag(car: Car, dt: number) {
    const { safe } = this;
    if (!safe) return;
    const keep = Math.max(0, 1 - TOW.slides * dt);
    let [x, y] = [safe.x + (safe.x - safe.px) * keep, safe.y + (safe.y - safe.py) * keep];
    const [cx, cy] = Traffic.pose(car);
    const far = dist(x - cx, y - cy);
    if (far > TOW.cable) [x, y] = [cx + ((x - cx) / far) * TOW.cable, cy + ((y - cy) / far) * TOW.cable];
    const v = dist(x - safe.x, y - safe.y) / dt;
    Object.assign(safe, { px: safe.x, py: safe.y, x, y });
    if (v < 0.7) return;
    for (const p of this.patrols) {
      const [px, py] = Traffic.pose(p);
      // Who keeps behind it on a straight street is safe there.
      if (dist(px - x, py - y) > TOW.hits || (!car.inTurn && p.lane === car.lane)) continue;
      Object.assign(p, { smashed: true, stuck: TOW.lies, steer: undefined });
      this.patrols = this.patrols.filter((c) => c !== p);
      this.knocked++;
    }
  }

  private leap(car: Car, dt: number) {
    this.flying = Math.max(0, this.flying - dt);
    const b = this.gear.bridges.find((x) => x.lanes.includes(car.lane));
    car.leaps = !!b && !car.inTurn && b.open < JUMP.steep && (car.v > JUMP.run || b.stage === 'bell');
    car.pace = this.flying ? JUMP.pace : 1;
    if (!b || car.inTurn || this.flying || b.open < JUMP.flat || this.along(b, car) > b.half + 0.35) return;
    const { lane, s } = car;
    const middle = Math.abs(b.x - lane.x0) * Math.abs(lane.dx) + Math.abs(b.y - lane.y0) * Math.abs(lane.dy);
    if (s > middle) return;
    this.flying = FLIGHT;
    this.jumps++;
  }

  private haul(stunt: Stunt & { kind: 'hauler' }, car: Car) {
    const { traffic, run } = this;
    if (!this.hauler) {
      if (run.t < stunt.after) return;
      this.hauler = traffic.addPlanned(this.map.routeLanes(stunt.line));
      Object.assign(this.hauler, { body: 'lorry', long: TRAILER, pace: HAUL.pace, paint: 3 });
    }
    const { hauler } = this;
    if (!traffic.cars.includes(hauler)) return this.end('missed');
    if (this.hauled !== hauler.lane) {
      this.hauled = hauler.lane;
      for (const l of [hauler.lane, hauler.next, hauler.plan?.[0]]) if (l) traffic.rethink(l.key);
    }
    const [x, y] = Traffic.pose(car);
    const [rx, ry] = Traffic.behind(hauler, TRAILER);
    if (car.lane !== hauler.lane || hauler.v < 0.4 || car.v < 0.4 || dist(x - rx, y - ry) > HAUL.ramp) return;
    this.loaded = true;
    this.end('arrived');
  }

  /** They come into the town and the crew waits. */
  private lure(plan: Ambush) {
    const [a, b] = plan.at.split(':');
    this.prey = { plan, lane: this.map.lanes.get(`${a}>${b}`)!, s: Math.max(0.7, this.places[0].s - 2.1), cars: [], left: ESCORT[plan.kind].cars.length, trail: [], stage: 'coming', t: 0, wait: TAKING };
    this.run.state = 'luring';
  }

  /** What they know to be shut: barriers, boards, a dustcart across the street. */
  private get preyShut(): Set<string> {
    const { traffic, gear } = this;
    const trucks = this.trucks.filter((t) => t.left).map((t) => t.street.replace(':', '>'));
    return new Set([...traffic.barriers.keys(), ...traffic.avoided, ...trucks, ...gear.shut.rails, ...gear.shut.walks]);
  }

  /** Where they want to go: a report on the radio can send them elsewhere for a while. */
  private get preyGoal(): string {
    return this.decoy?.id ?? this.ambush!.to;
  }

  /** The way they will take if nothing else happens, for the map. */
  get preyWay(): Lane[] {
    const { prey, ambush } = this;
    if (!ambush || (prey && prey.stage !== 'coming') || this.run.state === 'driving') return [];
    const first = prey?.cars[0];
    if (!first) return wayOf(this.map, this.map.lanesFrom.get(ambush.from)![0], this.preyGoal, this.preyShut);
    return wayOf(this.map, first.inTurn && first.next ? first.next : first.lane, this.preyGoal, this.preyShut);
  }

  private stepPrey(prey: Prey, dt: number) {
    const { traffic } = this;
    const { cars, main } = ESCORT[prey.plan.kind];
    prey.t += dt;
    const last = prey.cars[prey.cars.length - 1];
    if (prey.left && (!last || last.lane.from !== prey.plan.from || last.inTurn || last.s > 1.7)) {
      const n = prey.cars.length;
      const car: Car = traffic.addPatrol(prey.plan.from, PREY_PACE + (n ? 0.1 : 0), (at) => this.preyTurn(at, n), 'prey');
      car.body = cars[n];
      prey.cars.push(car);
      prey.left--;
    }
    const [first] = prey.cars;
    if (prey.trail[prey.trail.length - 1] !== first.lane) prey.trail.push(first.lane);
    const target = prey.cars[main];
    if (prey.stage === 'taken') {
      prey.wait -= dt;
      if (prey.wait > 0) return;
      prey.stage = 'gone';
      this.leave();
      return;
    }
    if (!target) return;
    if (!traffic.cars.includes(target)) return this.end('missed');
    if (target.lane !== prey.lane || target.inTurn) return;
    // Somebody stands across the street.
    if (!target.halt) target.halt = { lane: prey.lane, s: prey.s };
    if (target.halt.s - target.s > 0.05) return;
    prey.stage = 'taken';
    // Then they drive on, lighter than before.
    target.stuck = TAKING + 2;
  }

  /** The first one chooses, the others follow. */
  private preyTurn(at: Lane, n: number): Lane | null {
    const prey = this.prey!;
    const first = prey.cars[0];
    if (n && first) {
      const i = prey.trail.lastIndexOf(at);
      if (i >= 0 && i < prey.trail.length - 1) return prey.trail[i + 1];
      if (first.lane === at && first.next) return first.next;
    }
    if (this.map.nodes.get(at.to)!.gate) return null;
    return toward(this.map, at, this.preyGoal, this.preyShut);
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
    // All of them have driven past and out of the town, and the car stands at something shut: others come.
    if (this.sent === patrols.length && !this.patrols.length && this.car && this.car.wait > 3 && this.isShut(this.car)) this.sent = 0;
    const next = patrols[this.sent];
    if (!next || this.lost || this.run.t < next.after) return;
    this.sent++;
    this.patrols.push(this.traffic.addPatrol(next.gate, CHASE_PACE, (lane) => this.chooseWay(lane)));
    const own = this.patrols[this.patrols.length - 1];
    own.steer = (lane) => this.chooseWay(lane, own);
  }

  /** Is the street of the car shut in front of it? */
  private isShut(car: Car): boolean {
    const barrier = this.traffic.barriers.get(car.lane.key);
    return barrier !== undefined && !car.leaps && !car.inTurn && car.s <= barrier + 0.1;
  }

  private chooseWay(lane: Lane, patrol?: Car): Lane | null {
    // They know which bridges are up, but not where the lights are red.
    // A tram across the junction is news to them: they drive up to it and wait.
    const { tram } = this.gear;
    const known = [...this.traffic.barriers.keys()].filter((key) => ![tram?.at, this.wreck?.id].includes(this.map.lanes.get(key)!.to));
    const closed = new Set([...known, ...this.gear.shut.rails]);
    if (this.lost || !this.car) return toward(this.map, lane, exitFor(this.map, lane.x1, lane.y1), closed);
    const { car, taxi, wreck } = this;
    if (wreck?.stage === 'crashed' && patrol && wreck.called.includes(patrol)) return toward(this.map, lane, wreck.id, closed);
    if (this.decoy) return toward(this.map, lane, this.decoy.id, closed);
    if (taxi && !taxi.known && patrol) {
      // They follow whichever orange car is closer.
      const [x, y] = Traffic.pose(patrol);
      const far = (c: Car) => dist(Traffic.pose(c)[0] - x, Traffic.pose(c)[1] - y);
      if (far(taxi.car) < far(car)) return hunt(this.map, lane, taxi.car, closed);
    }
    if (this.isShut(car)) {
      // It stands in front of something shut and cannot go on: they come from behind.
      closed.delete(car.lane.key);
      return lane.to === car.lane.from ? car.lane : toward(this.map, lane, car.lane.from, closed);
    }
    return hunt(this.map, lane, this.car, closed);
  }

  /** Ends a run that is only being watched. */
  skip() {
    if (this.running) this.end('stopped');
  }

  private end(state: RunState, at = '') {
    this.watchers.reset();
    this.run.state = state;
    for (const p of this.patrols) this.traffic.remove(p);
    this.patrols = [];
    if (this.wreck) this.wreck.called = [];
    for (const c of this.prey?.cars ?? []) this.traffic.remove(c);
    this.freeTaxi();
    this.hidden = null;
    if (this.gear.garage) this.gear.garage.open = 0;
    if (this.car) {
      this.run.at = at || this.ahead;
      this.traffic.remove(this.car);
      this.car = null;
    }
    this.onRunEnd(this.run);
  }
}
