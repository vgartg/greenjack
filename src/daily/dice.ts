import { rng } from '../city/rng';

/** Chance that falls the same way for everybody. */
export class Dice {
  private next: () => number;
  constructor(seed: number) {
    this.next = rng(Math.imul(seed + 1, 0x9e3779b1));
    this.next();
  }
  /** A whole number, both ends included. */
  int = (from: number, to: number) => from + Math.floor(this.next() * (to - from + 1));
  pick = <T>(list: readonly T[]): T => list[Math.floor(this.next() * list.length)];
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  hex = (n: number) => Array.from({ length: n }, () => this.int(0, 15).toString(16)).join('');
}

/** Card number `n` of an endless row of shuffled packs, never the same card twice running. */
export function deal(n: number, size: number, salt: number): number {
  const pack = (p: number) => new Dice(p * 97 + salt).shuffle(Array.from({ length: size }, (_, i) => i));
  const now = pack(Math.floor(n / size));
  // Swapped further in the pack, so that the last card stays the last one.
  if (now[0] === pack(Math.floor(n / size) - 1)[size - 1]) [now[0], now[1]] = [now[1], now[0]];
  return now[n % size];
}
