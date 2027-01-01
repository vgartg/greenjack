import type { Axis } from './map';

export type Stage = 'green' | 'yellow' | 'red';
export type Light = 'green' | 'yellow' | 'red';

export const YELLOW = 1.2;
export const ALL_RED = 0.8;
export const HOLD = 12;

const other = (a: Axis): Axis => (a === 'NS' ? 'EW' : 'NS');

/**
 * Two-phase signal head. The order green, yellow, all red, green is wired in,
 * so no command can show green to both streets at once. A small guard beside the
 * controller watches over that as well, and only where the guard itself can be
 * switched off does `clash` mean anything.
 */
export class Signal {
  axis: Axis;
  stage: Stage = 'green';
  forced = false;
  hold = 0;
  /** Seconds in which the guard is off and everybody has green. */
  clash = 0;
  private next: Axis;
  private timer: number;

  constructor(
    readonly green: number,
    offset: number,
  ) {
    const half = green + YELLOW + ALL_RED;
    const at = offset % (half * 2);
    this.axis = at < half ? 'NS' : 'EW';
    this.next = other(this.axis);
    this.timer = Math.max(0.1, green - (at % half));
  }

  /** Seconds until this stage ends by itself. */
  get rest() {
    return this.timer;
  }

  copy(): Signal {
    return Object.assign(Object.create(Signal.prototype), this);
  }

  light(axis: Axis): Light {
    return this.clash ? 'green' : axis === this.axis ? this.stage : 'red';
  }

  /** Returns true if the lights have to change to obey. */
  force(axis: Axis): boolean {
    this.forced = true;
    this.hold = HOLD;
    if (this.stage === 'green') {
      if (this.axis === axis) return false;
      this.stage = 'yellow';
      this.timer = YELLOW;
      this.next = axis;
      return true;
    }
    const changed = this.next !== axis;
    this.next = axis;
    return changed;
  }

  release() {
    if (!this.forced) return;
    this.forced = false;
    this.hold = 0;
    if (this.stage === 'green') {
      this.timer = 1;
      this.next = other(this.axis);
    }
  }

  step(dt: number) {
    this.clash = Math.max(0, this.clash - dt);
    if (this.stage === 'green' && this.forced) {
      this.hold -= dt;
      if (this.hold <= 0) this.release();
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.stage === 'green') {
      this.stage = 'yellow';
      this.timer = YELLOW;
      this.next = other(this.axis);
    } else if (this.stage === 'yellow') {
      this.stage = 'red';
      this.timer = ALL_RED;
    } else {
      this.axis = this.next;
      this.stage = 'green';
      this.timer = this.green;
      this.next = other(this.axis);
    }
  }
}
