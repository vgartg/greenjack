import { toward } from './hunt';
import type { CityMap, Lane } from './map';
import type { Car } from './traffic';
import type { Text } from '../ui/i18n';

/** Somebody the crew waits for: they have a way of their own and the player has to spoil it. */
export interface Ambush {
  kind: 'cash' | 'vip' | 'prison';
  name: Text;
  /** Where they come into the town and where they want to leave it. */
  from: string;
  to: string;
  /** What is at the end of their way. */
  goal: Text;
  /** The side of a street where the crew waits. The orange car leaves from there, so the route begins with it. */
  at: string;
}

/** The cars of one drive, the first one in front. */
export const ESCORT: Record<Ambush['kind'], { cars: Car['body'][]; main: number }> = {
  cash: { cars: ['cash'], main: 0 },
  vip: { cars: ['escort', 'limousine', 'escort'], main: 1 },
  prison: { cars: ['prison', 'police'], main: 0 },
};

export interface Prey {
  plan: Ambush;
  lane: Lane;
  /** Where on that street they are stopped. */
  s: number;
  cars: Car[];
  /** How many are still to come. */
  left: number;
  /** The streets the first one has taken. */
  trail: Lane[];
  stage: 'coming' | 'taken' | 'gone';
  /** Seconds since they came, and seconds until the orange car leaves. */
  t: number;
  wait: number;
}

/** Seconds from the stop to the moment when the orange car drives off. */
export const TAKING = 5;
export const PREY_PACE = 0.82;

/** All the streets from here to the goal, as they would be taken now. */
export function wayOf(map: CityMap, lane: Lane, goal: string, closed: ReadonlySet<string>): Lane[] {
  const out = [lane];
  for (let at: Lane | null = lane; at && at.to !== goal && out.length < 40; ) {
    at = toward(map, at, goal, closed);
    if (!at || out.includes(at)) break;
    out.push(at);
  }
  return out;
}
