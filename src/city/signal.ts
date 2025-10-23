import type { Axis } from './map';

export type Stage = 'green' | 'yellow' | 'red';
export type Light = 'green' | 'yellow' | 'red';

export const YELLOW = 1.2;
export const ALL_RED = 0.8;

const other = (a: Axis): Axis => (a === 'NS' ? 'EW' : 'NS');

/**
 * Two-phase signal head. The order green, yellow, all red, green is wired in,
 * so both streets never get it at once.
 */
export class Signal {
  axis: Axis;
  stage: Stage = 'green';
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

  light(axis: Axis): Light {
    return axis === this.axis ? this.stage : 'red';
  }

  step(dt: number) {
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
