import type { Site } from '../cities/types';
import type { Text } from '../ui/i18n';
import type { Lane } from './map';
import type { Placed } from './places';
import { inside } from './shapes';

/** Everything in a city that can be taken over. */
export type Tool = 'light' | 'sign' | 'radio' | 'bridge' | 'power' | 'truck' | 'garage';

/** What a mission puts on the map besides the traffic lights. */
export interface Gear {
  /** Boards over a street, from one junction to the next. */
  signs?: { id: string; street: string }[];
  /** The road department sends the whole town down this street until a board says otherwise. */
  flood?: string;
  radio?: boolean;
  bridges?: { id: string; street: string }[];
  /** A substation next to a street and the junctions it feeds. */
  power?: { id: string; street: string; feeds: string[] };
  /** Rubbish trucks that may be ordered. */
  trucks?: number;
  /** A garage on the route where the car can wait until the patrols give up. */
  garage?: { id: string; after: string; name: Text };
}

export interface Bridge {
  id: string;
  lanes: Lane[];
  /** Middle, and half the length of the part that opens. */
  x: number;
  y: number;
  half: number;
  axis: Lane['axis'];
  stage: 'down' | 'bell' | 'up';
  left: number;
  /** 0 is flat, 1 is wide open. */
  open: number;
}

export interface Sign {
  id: string;
  lane: Lane;
  x: number;
  y: number;
  left: number;
}

export interface Power {
  id: string;
  plot: Placed;
  feeds: string[];
  /** Seconds without light, then seconds until the breaker can be thrown again. */
  out: number;
  rest: number;
}

export interface Garage {
  id: string;
  plot: Placed;
  open: number;
  /** Seconds the car has been inside. */
  inside: number;
  /** Seconds until the car is back at the street, 0 while it stays. */
  leaving: number;
}

/** What the player can use in a mission. Without gear it is the lights alone. */
export function toolsOf({ gear, ways }: { gear?: Gear; ways?: { tools: Tool[] }[] }): Tool[] {
  if (!gear) return ['light'];
  const out: Tool[] = ways?.some((w) => w.tools.includes('light')) ? ['light'] : [];
  if (gear.signs) out.push('sign');
  if (gear.radio) out.push('radio');
  if (gear.bridges) out.push('bridge');
  if (gear.power) out.push('power');
  if (gear.trucks) out.push('truck');
  if (gear.garage) out.push('garage');
  return out;
}

/** Splits `M-04:M-05`. */
export const ends = (street: string): [string, string] => street.split(':') as [string, string];

export function findLane({ map }: Site, street: string): Lane {
  const [a, b] = ends(street);
  const lane = map.lanes.get(`${a}>${b}`);
  if (!lane) throw new Error(`no street ${street}`);
  return lane;
}

/** The part of a street that crosses water becomes the drawbridge. */
export function placeBridge(site: Site, { id, street }: { id: string; street: string }): Bridge {
  const [a, b] = ends(street);
  const lane = findLane(site, street);
  const back = findLane(site, `${b}:${a}`);
  const wet = site.look.areas.filter((z) => z.kind === 'water');
  const over: number[] = [];
  for (let s = 0; s <= lane.len; s += 0.1) {
    const [x, y] = [lane.x0 + lane.dx * s, lane.y0 + lane.dy * s];
    if (wet.some((z) => inside(z.shape, x, y))) over.push(s);
  }
  if (!over.length) throw new Error(`${street} does not cross water`);
  const middle = (over[0] + over[over.length - 1]) / 2;
  return {
    id,
    lanes: [lane, back],
    x: (lane.x0 + back.x1) / 2 + lane.dx * middle,
    y: (lane.y0 + back.y1) / 2 + lane.dy * middle,
    half: Math.min(1.7, Math.max(1, (over[over.length - 1] - over[0]) / 2)),
    axis: lane.axis,
    stage: 'down',
    left: 0,
    open: 0,
  };
}

export function placeSign(site: Site, { id, street }: { id: string; street: string }): Sign {
  const lane = findLane(site, street);
  // On the pavement to the right, where the street begins.
  return { id, lane, x: lane.x0 - lane.dy * 1.15 + lane.dx * 0.9, y: lane.y0 + lane.dx * 1.15 + lane.dy * 0.9, left: 0 };
}
