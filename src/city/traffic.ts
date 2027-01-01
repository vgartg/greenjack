import { STEP, turn, type CityMap, type Lane } from './map';
import type { Rng } from './rng';
import type { Signal } from './signal';

export const CAR = 0.85;
const GAP = 0.35;
/** A trailer. */
export const TRAILER = 1.25;
/** What comes along, again and again in this order. Chance has no part in it, or every town would change. */
const STREAM = ['', 'moto', '', 'van', '', '', 'lorry', '', 'moto', '', 'van', '', ''] as const;
/** On a roundabout: how far behind somebody has to be to let a car in, in sixteenths of the ring. */
const YIELD = 5;
const SPEED = 2.2;
const ACCEL = 2.6;
const BRAKE = 4;

export interface Car {
  lane: Lane;
  /** Lane it will take after the junction, or null when it leaves the map. */
  next: Lane | null;
  inTurn: boolean;
  s: number;
  v: number;
  wait: number;
  paint: number;
  /** Remaining lanes of a fixed route. Ambient cars pick as they go. */
  plan: Lane[] | null;
  /** Chooses the next lane again and again: a patrol after a moving target. */
  steer?: (lane: Lane) => Lane | null;
  /** How fast it goes compared to the others. */
  pace?: number;
  /** Has to stop here for a while: somebody gets in. */
  halt?: { lane: Lane; s: number };
  kind?: 'patrol' | 'truck' | 'tram' | 'taxi';
  /** What it pulls behind it, in tiles. */
  long?: number;
  /** Anything but a car. Only a lorry is longer. */
  body?: 'van' | 'moto' | 'lorry';
  /** The street it has come from: a trailer is still there. */
  from?: Lane;
  /** The signals wait for it and not the other way round. */
  free?: boolean;
  /** Cannot move at all. */
  held?: boolean;
}

export class Traffic {
  cars: Car[] = [];
  /** Streets the town keeps away from, because a board says so. */
  avoided = new Set<string>();
  /** Streets the town is sent down. */
  flooded = new Set<string>();
  /** Lanes shut by a raised bridge, and where the barrier is. */
  barriers = new Map<string, number>();
  /** Junctions without power. Cars pass them one at a time. */
  dark = new Set<string>();
  /** Who may go next at a dark junction. */
  private turns = new Map<string, Car>();
  private onLane = new Map<string, Car[]>();
  private spawnIn = 0;
  /** How many have come so far. */
  private made = 0;

  constructor(
    private map: CityMap,
    private signals: Map<string, Signal>,
    private rnd: Rng,
    private population: number,
    /** Gates kept free for the player's car and the patrols. */
    private reserved: string[],
    /** Lanes the town never uses. */
    private shut: ReadonlySet<string> = new Set(),
  ) {
    for (let i = 0; i < population; i++) this.scatter();
    this.index();
  }

  /** The same cars with the same future, for looking ahead. Only for cars that are not steered from outside. */
  copy(signals: Map<string, Signal>): Traffic {
    const twin = new Map(this.cars.map((c) => [c, { ...c, plan: c.plan && [...c.plan] }]));
    const copy: Traffic = Object.assign(Object.create(Traffic.prototype), this);
    copy.cars = [...twin.values()];
    copy.signals = signals;
    copy.rnd = this.rnd.fork();
    copy.avoided = new Set(this.avoided);
    copy.flooded = new Set(this.flooded);
    copy.barriers = new Map(this.barriers);
    copy.dark = new Set(this.dark);
    copy.turns = new Map([...this.turns].flatMap(([id, c]) => (twin.has(c) ? [[id, twin.get(c)!]] : [])));
    copy.onLane = new Map();
    return copy;
  }

  addPlanned(route: Lane[], s = 0): Car {
    const car: Car = {
      lane: route[0],
      next: route[1] ?? null,
      inTurn: false,
      s,
      v: SPEED / 2,
      wait: 0,
      paint: 0,
      plan: route.slice(2),
    };
    this.cars.push(car);
    return car;
  }

  /** A patrol enters through a gate. */
  addPatrol(gate: string, pace: number, steer: (lane: Lane) => Lane | null, kind: Car['kind'] = 'patrol'): Car {
    const lane = this.map.lanesFrom.get(gate)![0];
    const car: Car = { lane, next: steer(lane), inTurn: false, s: 0, v: SPEED * pace, wait: 0, paint: 0, plan: null, steer, pace, kind };
    this.cars.push(car);
    return car;
  }

  remove(car: Car) {
    this.cars = this.cars.filter((c) => c !== car);
  }

  /** Position of the middle of the car and its heading. */
  static pose(car: Car): [number, number, number] {
    const { lane, next, s } = car;
    if (car.inTurn && next) return turn(lane, next).at(s);
    return [lane.x0 + lane.dx * s, lane.y0 + lane.dy * s, Math.atan2(lane.dy, lane.dx)];
  }

  /** A point behind the middle of a car, on the way it has come. */
  static behind(car: Car, d: number): [number, number, number] {
    const { lane, next, from, s } = car;
    if (car.inTurn && next && s >= d) return turn(lane, next).at(s - d);
    const on = car.inTurn ? lane.len + s - d : s - d;
    if (on >= 0 || !from) return [lane.x0 + lane.dx * on, lane.y0 + lane.dy * on, Math.atan2(lane.dy, lane.dx)];
    const t = turn(from, lane);
    if (on + t.len >= 0) return t.at(on + t.len);
    const far = from.len + t.len + on;
    return [from.x0 + from.dx * far, from.y0 + from.dy * far, Math.atan2(from.dy, from.dx)];
  }

  /** How far round the corner it is, 0 to 1. */
  static part(car: Car): number {
    return car.inTurn && car.next ? car.s / turn(car.lane, car.next).len : 0;
  }

  /** Where everybody has been sent, everybody looks for a place to park. */
  private crawls(car: Car): boolean {
    return !car.plan && !car.inTurn && this.flooded.has(car.lane.key);
  }

  /** Puts a car that was off the street back into its lane. False while there is no gap. */
  rejoin(car: Car): boolean {
    const near = this.cars.some((c) => !c.inTurn && c.lane === car.lane && c.s > car.s - 2.2 && c.s < car.s + 1.4 + (c.long ?? 0));
    if (near) return false;
    car.v = SPEED / 2;
    car.wait = 0;
    this.cars.push(car);
    return true;
  }

  private stepDark() {
    for (const id of this.turns.keys()) if (!this.dark.has(id)) this.turns.delete(id);
    for (const id of this.dark) {
      const inBox = this.cars.some((c) => c.inTurn && c.lane.to === id);
      const chosen = this.turns.get(id);
      if (inBox || (chosen && this.cars.includes(chosen) && chosen.lane.to === id)) continue;
      const waiting = this.cars.filter((c) => !c.inTurn && c.lane.to === id && c.next && c.lane.len - CAR / 2 - c.s < 0.5);
      if (waiting.length) this.turns.set(id, waiting.reduce((a, b) => (b.wait > a.wait ? b : a)));
      else this.turns.delete(id);
    }
  }

  step(dt: number) {
    this.index();
    this.stepDark();
    for (const car of this.cars) {
      // Until the stop line a patrol may still change its mind.
      if (car.steer && !car.inTurn && car.s < car.lane.len - 2) car.next = car.steer(car.lane) ?? car.next;
      let d = this.freeAhead(car);
      if (car.halt?.lane === car.lane && !car.inTurn) d = Math.min(d, car.halt.s - car.s);
      const barrier = this.barriers.get(car.lane.key);
      if (barrier !== undefined && !car.inTurn && car.s <= barrier + 0.05) d = Math.min(d, Math.max(0, barrier - car.s));
      if (car.held) d = 0;
      const safe = Math.sqrt(2 * BRAKE * Math.max(0, d));
      car.v = d < 0.02 ? 0 : Math.min(car.v + ACCEL * dt, SPEED * (car.pace ?? 1) * (this.crawls(car) ? 0.18 : 1), safe);
      car.s += Math.min(car.v * dt, Math.max(0, d));
      car.wait = car.v < 0.15 ? car.wait + dt : 0;
    }
    this.cars = this.cars.filter((car) => this.advance(car));
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.cars.length < this.population) {
      this.spawnIn = 0.4;
      this.spawn();
    }
  }

  private index() {
    this.onLane.clear();
    for (const car of this.cars) {
      const list = this.onLane.get(car.lane.key);
      if (list) list.push(car);
      else this.onLane.set(car.lane.key, [car]);
    }
  }

  private tail(lane: Lane): Car | null {
    let last: Car | null = null;
    for (const c of this.onLane.get(lane.key) ?? []) {
      if (!c.inTurn && (!last || c.s < last.s)) last = c;
    }
    return last;
  }

  /** How far the car may roll before it has to stand still. */
  private freeAhead(car: Car): number {
    const { lane, next } = car;
    const mates = this.onLane.get(lane.key) ?? [];
    const need = CAR + GAP;
    if (car.inTurn && next) {
      let d = lane.round ? this.ringAhead(car) : Infinity;
      for (const c of mates) {
        if (!lane.round && c !== car && c.inTurn && c.next === next && c.s > car.s) d = Math.min(d, c.s - car.s - need - (c.long ?? 0));
      }
      const last = this.tail(next);
      if (last) d = Math.min(d, turn(lane, next).len - car.s + last.s - need - (last.long ?? 0));
      return d;
    }

    let lead: Car | null = null;
    let inBox: Car | null = null;
    for (const c of mates) {
      if (c === car) continue;
      if (c.inTurn) {
        if (!inBox || c.s < inBox.s) inBox = c;
      } else if (c.s > car.s && (!lead || c.s < lead.s)) lead = c;
    }
    if (lead) return lead.s - car.s - need - (lead.long ?? 0);
    if (!next) return Infinity;

    // First in line: the stop line decides.
    const toLine = lane.len - CAR / 2 - car.s;
    const light = car.free || lane.round ? 'green' : this.dark.has(lane.to)
      ? this.turns.get(lane.to) === car
        ? 'green'
        : 'red'
      : this.signals.get(lane.to)!.light(lane.axis);
    const cannotStop = (car.v * car.v) / (2 * BRAKE) > toLine + 0.05;
    const past = toLine < -0.05;
    if (light === 'red' && !past) return Math.max(0, toLine);
    if (light === 'yellow' && !cannotStop && !past) return Math.max(0, toLine);
    if (lane.round && !past && !this.mayEnter(car)) return Math.max(0, toLine);

    const box = turn(lane, next).len;
    const last = this.tail(next);
    // Do not enter the junction without room on the far side.
    if (last && last.s < need + (last.long ?? 0) + (car.long ?? 0) && last.v < 0.5 && !past) return Math.max(0, toLine);
    let d = Infinity;
    if (inBox && !lane.round) d = lane.len - car.s + inBox.s - need - (inBox.long ?? 0);
    if (last) d = Math.min(d, lane.len - car.s + box + last.s - need - (last.long ?? 0));
    return d;
  }

  /** Where on the ring a car is, in sixteenths and falling, and where it leaves. */
  private static place(c: Car) {
    const { from, to, start } = turn(c.lane, c.next!).ring!;
    return { at: from - (c.s - start) / STEP, to };
  }

  /** Nobody turns into a car that is already going round. */
  private mayEnter(car: Car): boolean {
    const { from } = turn(car.lane, car.next!).ring!;
    const tight = (CAR + GAP) / STEP;
    for (const c of this.cars) {
      if (c === car || !c.inTurn || c.lane.to !== car.lane.to || !c.next) continue;
      const { at, to } = Traffic.place(c);
      const behind = (((at - from) % 16) + 16) % 16;
      // It goes off before it gets here.
      const comes = behind <= at - to + 0.5;
      if (comes && behind < YIELD + tight) return false;
      // It has just gone by, or its trailer has not yet.
      if (16 - behind < tight + (c.long ?? 0) / STEP) return false;
    }
    return true;
  }

  /** Room to whoever goes round in front. */
  private ringAhead(car: Car): number {
    const me = Traffic.place(car);
    let d = Infinity;
    for (const c of this.cars) {
      if (c === car || !c.inTurn || c.lane.to !== car.lane.to || !c.next) continue;
      const ahead = (((me.at - Traffic.place(c).at) % 16) + 16) % 16;
      if (ahead > me.at - me.to + 1) continue;
      d = Math.min(d, ahead * STEP - CAR - GAP - (c.long ?? 0));
    }
    return Math.max(0, d);
  }

  private advance(car: Car): boolean {
    if (!car.inTurn) {
      if (car.s < car.lane.len) return true;
      if (!car.next) return false;
      car.s -= car.lane.len;
      car.inTurn = true;
      return true;
    }
    const len = turn(car.lane, car.next!).len;
    if (car.s < len) return true;
    car.s -= len;
    car.inTurn = false;
    car.from = car.lane;
    car.lane = car.next!;
    car.next = car.steer ? car.steer(car.lane) : car.plan ? (car.plan.shift() ?? null) : this.choose(car.lane);
    return true;
  }

  /** Straight or right where possible, so opposing flows never cross. */
  private choose(lane: Lane): Lane | null {
    if (this.map.nodes.get(lane.to)!.gate) return null;
    const any = this.map.lanesFrom.get(lane.to)!.filter((l) => l.to !== lane.from);
    const open = any.filter((l) => !this.shut.has(l.key));
    const all = open.length ? open : any;
    const free = all.filter((l) => !this.avoided.has(l.key));
    const out = free.length ? free : all;
    const sent = out.find((l) => this.flooded.has(l.key));
    if (sent) return sent;
    const straight = out.find((l) => l.dx === lane.dx && l.dy === lane.dy);
    const right = out.find((l) => l.dx === -lane.dy && l.dy === lane.dx);
    if (straight && right) return this.rnd() < 0.78 ? straight : right;
    return straight ?? right ?? out[0];
  }

  private make(lane: Lane, s: number): Car {
    const next = STREAM[this.made++ % STREAM.length];
    const body = (next === 'lorry' && !this.map.plan.lorries ? 'van' : next) || undefined;
    // All of them with the same fields: the engine reads cars of one shape much faster.
    return {
      body,
      long: body === 'lorry' ? TRAILER : undefined,
      from: undefined,
      lane,
      next: this.choose(lane),
      inTurn: false,
      s,
      v: SPEED,
      wait: 0,
      paint: 1 + Math.floor(this.rnd() * 5),
      plan: null,
    };
  }

  private spawn() {
    const gate = this.map.gates[Math.floor(this.rnd() * this.map.gates.length)];
    this.enter(this.map.lanesFrom.get(gate.id)![0]);
  }

  /** One more car comes into town by this street, if it may. */
  enter(lane: Lane) {
    if (this.reserved.includes(lane.from)) return;
    if (this.shut.has(lane.key)) return;
    const last = this.tail(lane);
    if (last && last.s < 2 + (last.long ?? 0)) return;
    this.cars.push(this.make(lane, 0));
  }

  private scatter() {
    const all = [...this.map.lanes.values()];
    const lane = all[Math.floor(this.rnd() * all.length)];
    if (this.reserved.includes(lane.from) || this.shut.has(lane.key)) return;
    const s = this.rnd() * (lane.len - 1);
    if (this.cars.some((c) => c.lane === lane && Math.abs(c.s - s) < 1.4 + (this.map.plan.lorries ? TRAILER : 0))) return;
    this.cars.push(this.make(lane, s));
  }
}
