import { rng } from '../city/rng';
import type { Spot } from './types';

/** The order in which the variants are shown: what runs today comes first, the others are shuffled, the same way for everybody. */
export function shown(mission: string, spot: Spot): number[] {
  let seed = 11;
  for (const c of mission + spot.id) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  const rnd = rng(seed);
  for (let i = 0; i < 5; i++) rnd();
  const rest = spot.variants.map((_, i) => i).slice(1);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [0, ...rest];
}
