import { dist, ROW, STEP, turn, type CityMap, type Lane } from './map';
import type { Rng } from './rng';
import type { Signal } from './signal';

export const CAR = 0.85;
const GAP = 0.35;
/** A trailer. */
export const TRAILER = 1.25;
/** What a bus has behind its middle. */
export const BUS = 0.8;
/** What comes along, again and again in this order. Chance has no part in it, or every town would change. */
const STREAM = ['', 'moto', 'taxi', 'van', '', 'bus', 'lorry', '', 'moto', '', 'taxi', '', 'van', '', '', 'ambulance', 'moto', 'bus', '', 'van', 'taxi', '', 'lorry', ''] as const;
/** In its bay a bus is beside the street and nobody has to wait for it. In rows, like everything across a street. */
export const BAY = -0.9;
const ASIDE = -0.62;
/** Seconds at a stop, and how long a driver waits for a gap after that. */
const STOPS = 4;
/** Without lights the right hand goes first, but nobody lets the others wait longer than this. */
const WAVED = 9;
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
  kind?: 'patrol' | 'truck' | 'tram' | 'taxi' | 'prey';
  /** What it pulls behind it, in tiles. */
  long?: number;
  /** Anything but a car. Only a lorry is longer. */
  body?: 'van' | 'moto' | 'lorry' | 'bus' | 'taxi' | 'ambulance' | 'police' | 'cash' | 'prison' | 'escort' | 'limousine';
  /** The street it has come from: a trailer is still there. */
  from?: Lane;
  /** The signals wait for it and not the other way round. */
  free?: boolean;
  /** Does not stop at a raised bridge. */
  leaps?: boolean;
  /** Cannot move at all. */
  held?: boolean;
  /** The row it wants to be in, and where between the rows it is. Everywhere but on avenues both are 0. */
  row: number;
  lat: number;
  /** In a turn: the row it comes out in. */
  out: number;
  /** Seconds it still stands there broken or bent, and which of the two it is. */
  stuck: number;
  smashed: boolean;
  /** Does not look at the road: the next car will stop it. */
  rams: boolean;
  /** A bus at its stop: seconds it still stands there, or below zero how long it has been looking for a gap. */
  rest: number | null;
}

/** How fast a car changes to the next row, in rows a second at full speed. */
const SWERVE = 1.6;
/** How far ahead a driver sees that nothing moves in this row any more. */
const SEES = 3.2;
/** A broken car has rolled a little onto the pavement. */
export const KERB = -0.3;
/** Two cars closer than this across the street are in each other's way, in rows. */
const BESIDE = 0.6;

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
  /** Who is on a junction. */
  private inBox = new Map<string, Car[]>();
  private spawnIn = 0;
  /** Cars that do not move for a while, on any street. */
  private wrecks: Car[] = [];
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
    /** Where buses stop, by street. */
    private stops: ReadonlyMap<string, number> = new Map(),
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
    copy.inBox = new Map();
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
      row: 0,
      lat: 0,
      out: 0,
      stuck: 0,
      smashed: false,
      rams: false,
      rest: null,
    };
    this.cars.push(car);
    return car;
  }

  /** A patrol enters through a gate. */
  addPatrol(gate: string, pace: number, steer: (lane: Lane) => Lane | null, kind: Car['kind'] = 'patrol'): Car {
    const lane = this.map.lanesFrom.get(gate)![0];
    const car: Car = { lane, next: steer(lane), inTurn: false, s: 0, v: SPEED * pace, wait: 0, paint: 0, plan: null, steer, pace, kind, row: 0, lat: 0, out: 0, stuck: 0, smashed: false, rams: false, rest: null };
    // It stands across all of the street.
    if (kind === 'truck') car.row = car.lat = (lane.rows - 1) / 2;
    this.cars.push(car);
    return car;
  }

  remove(car: Car) {
    this.cars = this.cars.filter((c) => c !== car);
  }

  /** Position of the middle of the car and its heading, or where it was so many seconds ago. */
  static pose(car: Car, ago = 0, even = false): [number, number, number] {
    const { lane, next, lat } = car;
    let s = ago ? Math.max(0, car.s - car.v * ago) : car.s;
    if (car.inTurn && next) {
      const way = turn(lane, next);
      if (even && way.even) s = way.even(s);
      return lat ? Traffic.beside(way.at(s), way.at(Math.max(0, s - 0.1)), way.at(Math.min(way.len, s + 0.1)), lat) : way.at(s);
    }
    const [x, y] = [lane.x0 + lane.dx * s, lane.y0 + lane.dy * s];
    const angle = Math.atan2(lane.dy, lane.dx);
    if (!lat) return [x, y, angle];
    // It points to where it goes.
    const between = lat - Math.floor(lat);
    const lean = between && !car.stuck && !car.rest ? Math.sign((car.halt && car.body ? BAY : car.row) - lat) * between * (1 - between) * 1.1 : 0;
    return [x + lane.dy * lat * ROW, y - lane.dx * lat * ROW, angle - lean];
  }

  /** The same point, so many rows further to the left. */
  private static beside([x, y, a]: [number, number, number], [px, py]: [number, number, number], [qx, qy]: [number, number, number], lat: number): [number, number, number] {
    const far = dist(qx - px, qy - py) || 1;
    return [x + ((qy - py) / far) * lat * ROW, y - ((qx - px) / far) * lat * ROW, a];
  }

  /** A point behind the middle of a car, on the way it has come. */
  static behind(car: Car, d: number): [number, number, number] {
    const { lane, next, from, s } = car;
    if (car.inTurn && next && s >= d) return turn(lane, next).at(s - d);
    const on = car.inTurn ? lane.len + s - d : s - d;
    if (on >= 0 || !from) return [lane.x0 + lane.dx * on + lane.dy * car.lat * ROW, lane.y0 + lane.dy * on - lane.dx * car.lat * ROW, Math.atan2(lane.dy, lane.dx)];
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
    const near = this.cars.some((c) => !c.inTurn && c.lane === car.lane && c.lat > ASIDE && c.s > car.s - 2.2 && c.s < car.s + 1.4 + (c.long ?? 0));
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
      // Whoever has nobody on the right goes first. When all have, or somebody has waited too long, one is waved through.
      const patient = (a: Car, b: Car) => (b.wait > a.wait ? b : a);
      const free = waiting.filter((c) => !waiting.some((o) => o.lane.dx === c.lane.dy && o.lane.dy === -c.lane.dx));
      if (waiting.length) this.turns.set(id, waiting.find((c) => c.wait > WAVED) ?? (free.length ? free : waiting).reduce(patient));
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
      if (barrier !== undefined && !car.leaps && !car.inTurn && car.s <= barrier + 0.05) d = Math.min(d, Math.max(0, barrier - car.s));
      if (car.held || car.smashed) d = 0;
      const safe = Math.sqrt(2 * BRAKE * Math.max(0, d));
      car.v = d < 0.02 ? 0 : Math.min(car.v + ACCEL * dt, SPEED * (car.pace ?? 1) * (this.crawls(car) ? 0.18 : 1), safe);
      car.s += Math.min(car.v * dt, Math.max(0, d));
      // Passengers getting on are nobody's jam.
      car.wait = car.v < 0.15 && car.rest === null ? car.wait + dt : 0;
      if (car.body === 'bus') this.serve(car, dt);
      if (car.stuck) this.mend(car, dt);
      else if (car.rams && car.v < 0.05) Object.assign(car, { rams: false, smashed: true, stuck: this.towed });
      if (car.lane.rows > 1 || car.lat || car.rest !== null) this.keepRow(car, dt);
    }
    this.cars = this.cars.filter((car) => this.advance(car));
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.cars.length < this.population) {
      this.spawnIn = 0.4;
      this.spawn();
    }
  }

  /** Seconds until two bent cars are towed away. */
  towed = 20;

  /** Somebody of the town stops at the kerb of an avenue and blinks. False if nobody is at the right place. */
  breakDown(rnd: Rng, seconds: number, not: ReadonlySet<Lane>): boolean {
    const fit = this.cars.filter((c) => !c.kind && !c.plan && !c.steer && !c.inTurn && !c.body && c.lane.rows > 1 && c.row === 0 && !c.lat && !c.rams && c.v > 1 && c.s > 1 && c.s < c.lane.len - 2 && !not.has(c.lane) && !this.wrecks.some((w) => w.lane === c.lane));
    if (!fit.length) return false;
    const car = fit[Math.floor(rnd() * fit.length)];
    car.stuck = seconds;
    car.halt = { lane: car.lane, s: car.s + 0.9 };
    return true;
  }

  /** Somebody does not look at the road and drives into the car in front. */
  bump(rnd: Rng, not: ReadonlySet<Lane>): boolean {
    const town = (c: Car) => !c.kind && !c.plan && !c.steer && !c.inTurn && c.body !== 'lorry' && c.body !== 'bus' && !c.stuck && !c.rams && c.lat === c.row && c.v > 1.2;
    const pairs = this.cars.flatMap((c) => {
      if (!town(c) || not.has(c.lane) || c.s < 1 || this.wrecks.some((w) => w.lane === c.lane)) return [];
      const front = this.cars.find((o) => o !== c && o.lane === c.lane && town(o) && o.row === c.row && o.s > c.s && o.s - c.s < 2.4 && o.s < c.lane.len - 0.9);
      return front ? [[c, front]] : [];
    });
    if (!pairs.length) return false;
    const [car, front] = pairs[Math.floor(rnd() * pairs.length)];
    car.rams = true;
    Object.assign(front, { smashed: true, stuck: this.towed });
    return true;
  }

  /** A police car on its beat. It drives like everybody else. */
  beat(gate: string): Car | null {
    const lane = this.map.lanesFrom.get(gate)![0];
    const last = this.tail(lane);
    if (last && last.s < 2 + (last.long ?? 0)) return null;
    const car = this.addPlanned([lane]);
    Object.assign(car, { plan: null, body: 'police', next: this.choose(lane) });
    return car;
  }

  /** Is there something on this street that does not move? */
  troubled(lane: Lane) {
    return this.wrecks.some((w) => w.lane === lane);
  }

  /** Two that have met, or one that has given up: where it is and what it is. */
  get trouble(): readonly Car[] {
    return this.wrecks;
  }

  private mend(car: Car, dt: number) {
    car.stuck = Math.max(0, car.stuck - dt);
    if (car.stuck) return;
    // A bent one goes on the hook, a broken one starts again.
    if (car.smashed) this.remove(car);
    car.halt = undefined;
  }

  /** Into the bay, four seconds, and out again when there is a gap. */
  private serve(car: Car, dt: number) {
    const { lane } = car;
    if (car.inTurn || car.stuck || car.rams) return;
    if (car.rest === null) {
      const at = this.stops.get(lane.key);
      if (at === undefined || car.row || car.s > at - 1.6) return;
      car.halt = { lane, s: at };
      car.rest = STOPS;
      return;
    }
    if (!car.halt) {
      if (!car.lat) car.rest = null;
      return;
    }
    if (car.halt.s - car.s > 0.05) return;
    car.rest -= dt;
    if (car.rest > 0) return;
    const busy = this.cars.some((c) => c !== car && !c.inTurn && c.lane === lane && c.lat < BESIDE && c.lat > ASIDE && c.s > car.s - 3.4 && c.s < car.s + CAR + GAP + (c.long ?? 0));
    if (!busy) car.halt = undefined;
  }

  /** Beside the street, in a bay. */
  private static aside(c: Car): boolean {
    return c.lat < ASIDE && !!c.halt;
  }

  /** The row in which a car comes out of the junction in front of it. */
  private rowAfter(car: Car): number {
    const { lane, next } = car;
    if (!next || next.rows < 2) return 0;
    const last = next.rows - 1;
    if (car.kind === 'truck') return last / 2;
    const straight = lane.dx === next.dx && lane.dy === next.dy;
    const left = next.dx === lane.dy && next.dy === -lane.dx;
    // Coming from a smaller street nobody crosses more rows than necessary.
    const row = straight ? Math.min(car.row, last) : left ? last : 0;
    const shut = (n: number) => this.wrecks.some((w) => w.lane === next && !w.inTurn && w.row === n);
    // Nobody drives up to a car that blinks with all its lights.
    return shut(row) ? (row < last && !shut(row + 1) ? row + 1 : row && !shut(row - 1) ? row - 1 : row) : row;
  }

  /** Something in this row that will not move, close in front. */
  private blocked(car: Car, row: number): boolean {
    return this.wrecks.some((w) => w !== car && !w.inTurn && w.lane === car.lane && w.row === row && w.s > car.s - 0.9 && w.s - car.s < SEES);
  }

  /** Where this car has to be before the junction, or where it gets on. One row at a time. */
  private wants(car: Car): number {
    const { lane, next } = car;
    const now = car.row;
    const last = lane.rows - 1;
    if (this.blocked(car, now)) return [now + 1, now - 1].find((n) => n >= 0 && n <= last && !this.blocked(car, n)) ?? now;
    let to = now;
    // At its door, at a stop, in front of a right turn and of a roundabout it has to be at the kerb, in front of a left turn in the middle.
    if (car.halt?.lane === lane || (car.plan && !next) || lane.round) to = 0;
    else if (next && next.axis !== lane.axis) to = next.dx === lane.dy && next.dy === -lane.dx ? last : 0;
    // Who is after somebody takes the middle and sees both sides.
    else if (car.kind === 'patrol') to = last;
    const step = now + Math.sign(to - now);
    return step !== now && this.blocked(car, step) ? now : step;
  }

  private keepRow(car: Car, dt: number) {
    const { lane } = car;
    if (car.stuck) {
      if (!car.smashed) car.lat = Math.max(KERB, car.lat - dt * 0.5);
      return;
    }
    if (car.kind === 'truck') return;
    if (car.rest !== null && car.halt && car.halt.s - car.s < 1.5) {
      car.lat = Math.max(BAY, car.lat - 1.3 * dt);
      return;
    }
    if (!car.inTurn && lane.rows > 1 && car.lat === car.row) {
      const to = this.wants(car);
      if (to !== car.row && this.mayChange(car, to)) car.row = to;
    }
    const aim = car.inTurn ? car.out : car.row;
    if (car.lat === aim) return;
    const step = SWERVE * dt * Math.min(1, (car.v / SPEED) * 1.4 + 0.1);
    car.lat = car.lat < aim ? Math.min(aim, car.lat + step) : Math.max(aim, car.lat - step);
  }

  /** Is there a gap in the other row? */
  private mayChange(car: Car, to: number): boolean {
    for (const c of this.onLane.get(car.lane.key) ?? []) {
      if (c === car || c.inTurn || Traffic.aside(c) || (c.kind !== 'truck' && c.row !== to && Math.abs(c.lat - to) >= BESIDE)) continue;
      const ahead = c.s - car.s;
      if (ahead >= 0 ? ahead < CAR + 0.15 + (c.long ?? 0) : -ahead < CAR + 0.1 + (car.long ?? 0) + Math.max(0, c.v - car.v) * 0.5) return false;
    }
    return true;
  }

  /** Does `c` take up the row this car drives in? */
  private static inWay(car: Car, c: Car): boolean {
    return c.kind === 'truck' || Math.abs(c.lat - car.row) < BESIDE || Math.abs(c.lat - car.lat) < BESIDE || Math.abs(c.row - car.row) < BESIDE;
  }

  private index() {
    this.onLane.clear();
    this.inBox.clear();
    this.wrecks = this.cars.filter((c) => c.stuck > 0);
    for (const car of this.cars) {
      const list = this.onLane.get(car.lane.key);
      if (list) list.push(car);
      else this.onLane.set(car.lane.key, [car]);
      if (!car.inTurn) continue;
      const box = this.inBox.get(car.lane.to);
      if (box) box.push(car);
      else this.inBox.set(car.lane.to, [car]);
    }
  }

  /** The last car of a street, or of one row of it. */
  private tail(lane: Lane, row?: number): Car | null {
    let last: Car | null = null;
    for (const c of this.onLane.get(lane.key) ?? []) {
      if (!c.inTurn && !Traffic.aside(c) && (!last || c.s < last.s) && (row === undefined || c.kind === 'truck' || lane.rows < 2 || Math.abs(c.lat - row) < BESIDE || Math.abs(c.row - row) < BESIDE)) last = c;
    }
    return last;
  }

  /** How far the car may roll before it has to stand still. */
  private freeAhead(car: Car): number {
    const { lane, next } = car;
    const mates = this.onLane.get(lane.key) ?? [];
    const need = car.rams ? CAR * 0.92 : CAR + GAP;
    const many = lane.rows > 1;
    if (car.inTurn && next) {
      let d = lane.round ? this.ringAhead(car) : Infinity;
      for (const c of mates) {
        if (!lane.round && c !== car && c.inTurn && c.next === next && c.s > car.s && (!many || Math.abs(c.out - car.out) < BESIDE)) d = Math.min(d, c.s - car.s - need - (c.long ?? 0));
      }
      if (!lane.round) {
        // From another side into the same row: whoever is further goes first.
        const rest = turn(lane, next).len - car.s;
        for (const c of this.inBox.get(lane.to) ?? []) {
          if (c.lane === lane || !c.inTurn || c.next !== next || (many && Math.abs(c.out - car.out) >= BESIDE)) continue;
          const left = turn(c.lane, next).len - c.s;
          if (left < rest || (left === rest && c.lane.key < lane.key)) d = Math.min(d, Math.max(0, rest - left - need - (c.long ?? 0)));
        }
      }
      const last = this.tail(next, car.out);
      if (last) d = Math.min(d, turn(lane, next).len - car.s + last.s - need - (last.long ?? 0));
      return d;
    }

    let lead: Car | null = null;
    let inBox: Car | null = null;
    for (const c of mates) {
      if (c === car || (Traffic.aside(c) && !c.inTurn)) continue;
      if (many && !Traffic.inWay(car, c)) {
        // Somebody who cannot go on in the next row is let in.
        if (c.inTurn || c.wait < 0.5 || c.stuck || Math.abs(c.row - car.row) > 1 || c.s < car.s + CAR || !(lane.round ? c.row > car.row : this.blocked(c, c.row))) continue;
      }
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
    // Only the row at the kerb leads round the island.
    if (lane.round && !past && (car.lat > 0.3 || !this.mayEnter(car))) return Math.max(0, toLine);

    const box = turn(lane, next).len;
    const last = this.tail(next, next.rows > 1 ? this.rowAfter(car) : undefined);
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
      car.out = this.rowAfter(car);
      car.inTurn = true;
      return true;
    }
    const len = turn(car.lane, car.next!).len;
    if (car.s < len) return true;
    car.s -= len;
    car.inTurn = false;
    car.from = car.lane;
    car.lane = car.next!;
    car.row = car.out;
    car.next = car.steer ? car.steer(car.lane) : car.plan ? (car.plan.shift() ?? null) : this.choose(car.lane, car.row);
    return true;
  }

  /** Who was about to turn into this street and is still on the way there looks for another one. */
  rethink(key: string) {
    this.avoided.add(key);
    for (const car of this.cars) if (!car.inTurn && !car.plan && !car.steer && !car.halt && car.next?.key === key) car.next = this.choose(car.lane, car.row);
  }

  /** Straight or right where possible, so opposing flows never cross. */
  private choose(lane: Lane, row = 0): Lane | null {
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
    // From the middle row nobody turns across the one at the kerb.
    if (row && straight) return straight;
    if (straight && right) return this.rnd() < 0.78 ? straight : right;
    return straight ?? right ?? out[0];
  }

  private make(lane: Lane, s: number): Car {
    const next = STREAM[this.made++ % STREAM.length];
    const body = (next === 'lorry' && !this.map.plan.lorries ? 'van' : next) || undefined;
    const row = body === 'lorry' || body === 'bus' ? 0 : this.made % lane.rows;
    // All of them with the same fields: the engine reads cars of one shape much faster.
    return {
      body,
      long: body === 'lorry' ? TRAILER : body === 'bus' ? BUS : undefined,
      from: undefined,
      lane,
      next: this.choose(lane, row),
      inTurn: false,
      s,
      v: SPEED,
      wait: 0,
      paint: 1 + Math.floor(this.rnd() * 5),
      plan: null,
      row,
      lat: row,
      out: 0,
      stuck: 0,
      smashed: false,
      rams: false,
      rest: null,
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
