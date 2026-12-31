export interface Rng {
  (): number;
  /** One that goes on with the same numbers from here. */
  fork(): Rng;
}

/** mulberry32: small, seedable, good enough for traffic. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, { fork: () => rng(a) });
}
