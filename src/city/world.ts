import { junctions, routeLanes, type Axis } from './map';
import { rng } from './rng';
import { Signal } from './signal';
import { Traffic, type Car } from './traffic';

export type RunState = 'idle' | 'countdown' | 'driving' | 'arrived' | 'stopped';

export interface Run {
  state: RunState;
  t: number;
  /** Junction the car got stuck in front of. */
  at: string;
}

export const COUNTDOWN = 3;

/** The city: signals, traffic and the player's car. */
export class World {
  signals = new Map<string, Signal>();
  traffic: Traffic;
  car: Car | null = null;
  run: Run = { state: 'idle', t: 0, at: '' };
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

  force(id: string, axis: Axis): boolean {
    const signal = this.signals.get(id);
    signal?.force(axis);
    return !!signal;
  }

  launch() {
    if (this.running) return;
    this.run = { state: 'countdown', t: COUNTDOWN, at: '' };
  }

  step(dt: number) {
    for (const s of this.signals.values()) s.step(dt);
    this.traffic.step(dt);
    this.stepRun(dt);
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
      this.run.at = this.car.lane.to;
      this.traffic.remove(this.car);
      this.car = null;
    }
    this.onRunEnd(this.run);
  }
}
