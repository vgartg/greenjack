import { junctions, routeLanes, type Axis } from './map';
import { rng } from './rng';
import { Signal } from './signal';
import { Traffic, type Car } from './traffic';

export type RunState = 'idle' | 'countdown' | 'driving' | 'arrived' | 'stopped' | 'noticed';

export interface Run {
  state: RunState;
  t: number;
  /** Junction the car got stuck in front of. */
  at: string;
  peak: number;
}

export const COUNTDOWN = 3;
const HEAT_CHANGE = 9;
const HEAT_DECAY = 1.2;
const PATIENCE = 14;
const HEAT_WAITING = 0.6;

/** The city: signals, traffic, the player's car and how nervous the operators are. */
export class World {
  signals = new Map<string, Signal>();
  traffic: Traffic;
  car: Car | null = null;
  heat = 0;
  run: Run = { state: 'idle', t: 0, at: '', peak: 0 };
  onRunEnd: (run: Run) => void = () => {};

  constructor(
    readonly route: string[],
    seed: number,
    population = 70,
  ) {
    const rnd = rng(seed);
    for (const j of junctions) this.signals.set(j.id, new Signal(6.5 + rnd() * 1.5, rnd() * 20));
    this.traffic = new Traffic(this.signals, rnd, population, route[0]);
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
    if (signal.force(axis)) this.addHeat(HEAT_CHANGE);
    return true;
  }

  launch() {
    if (this.running) return;
    this.run = { state: 'countdown', t: COUNTDOWN, at: '', peak: this.heat };
  }

  step(dt: number) {
    for (const s of this.signals.values()) s.step(dt);
    this.traffic.step(dt);
    const impatient = this.traffic.cars.filter((c) => c !== this.car && c.wait > PATIENCE).length;
    this.heat = Math.max(0, this.heat - HEAT_DECAY * dt);
    if (impatient) this.addHeat(impatient * HEAT_WAITING * dt);
    this.stepRun(dt);
  }

  private addHeat(amount: number) {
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
      this.car = this.traffic.addPlanned(routeLanes(this.route));
    } else if (run.state === 'driving' && this.car) {
      run.t += dt;
      if (!this.traffic.cars.includes(this.car)) this.end('arrived');
      else if (this.car.wait > 0.4) this.end('stopped');
    }
  }

  private end(state: RunState) {
    this.run.state = state;
    if (this.car) {
      this.run.at = this.ahead;
      this.traffic.remove(this.car);
      this.car = null;
    }
    this.onRunEnd(this.run);
  }
}
