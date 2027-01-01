import type { Site } from '../cities/types';
import type { Text } from '../ui/i18n';
import { halfOf, type Lane } from './map';
import type { Placed } from './places';
import type { Car } from './traffic';
import { inside } from './shapes';

/** Everything in a city that can be taken over. */
export type Tool = 'light' | 'sign' | 'radio' | 'bridge' | 'power' | 'truck' | 'garage' | 'post' | 'tram' | 'camera' | 'crash' | 'taxi';

/**
 * What makes a big job different from any other drive.
 * `tow`: a safe on a cable behind the car. On a corner it swings out and takes whoever is close with it.
 * `hauler`: the car has to get onto a lorry that is driving through the town.
 * `jump`: the leaves of a bridge rise slowly, and for a few seconds they are a ramp. With fewer than `least` jumps somebody sees where the car hides.
 */
export type Stunt = { kind: 'tow' } | { kind: 'hauler'; line: string[]; after: number } | { kind: 'jump'; least: number };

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
  /** The posts of the city may be lowered. */
  posts?: boolean;
  /** The number of the points that may be thrown. */
  tram?: string;
  /** Cameras over a junction or over the middle of a street. They know the orange car. A sealed one is on no network. */
  cameras?: { id: string; at?: string; on?: string; sealed?: boolean }[];
  /** The guard against green on all sides can be switched off at any junction. */
  crash?: boolean;
  /** The lights obey as well, next to the devices. */
  lights?: boolean;
  /** An orange taxi may be sent to any junction. From behind nobody can tell it from the car. */
  taxi?: boolean;
  /** The car may take another way: the player shuts streets on the map and it goes round them. */
  detour?: boolean;
  stunt?: Stunt;
  /** Nobody has written down where the cameras hang. */
  unmarked?: boolean;
}

/** A row of posts across a street for people on foot. */
export interface Post {
  id: string;
  lanes: Lane[];
  x: number;
  y: number;
  axis: Lane['axis'];
  /** Seconds until they come up again. */
  left: number;
  /** 0 is up, 1 is level with the ground. */
  sunk: number;
}

export interface Tram {
  id: string;
  /** The junction it can be left standing on. */
  at: string;
  /** All of its way, from edge to edge, and the street with the stop in front of the points. */
  line: Lane[];
  stop: Lane;
  car: Car | null;
  stage: 'coming' | 'ready' | 'rolling' | 'stuck' | 'leaving' | 'away';
  left: number;
  /** Where its nose has been, the latest first: the cars behind follow it. */
  trail: [x: number, y: number, angle: number][];
}

export interface Camera {
  id: string;
  /** The junction or the street below, its middle, and how far from there it knows a car. */
  at: string;
  x: number;
  y: number;
  view: number;
  sealed: boolean;
  /** Seconds of the recording still to run. */
  left: number;
  /** How long it has been looking at the car, and how long ago that was. */
  seen: number;
  ago: number;
}

export interface Bridge {
  id: string;
  lanes: Lane[];
  /** Middle, and half the length of the part that opens. */
  x: number;
  y: number;
  half: number;
  /** Half the width of its street. */
  wide: number;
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
  const out: Tool[] = gear.detour || gear.lights || ways?.some((w) => w.tools.includes('light')) ? ['light'] : [];
  if (gear.signs) out.push('sign');
  if (gear.radio) out.push('radio');
  if (gear.bridges) out.push('bridge');
  if (gear.power) out.push('power');
  if (gear.trucks) out.push('truck');
  if (gear.garage) out.push('garage');
  if (gear.cameras?.some((c) => !c.sealed)) out.push('camera');
  if (gear.posts) out.push('post');
  if (gear.tram) out.push('tram');
  if (gear.crash) out.push('crash');
  if (gear.taxi) out.push('taxi');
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
    wide: halfOf(site.map.nodes.get(a)!, site.map.nodes.get(b)!),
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

export function placePost(site: Site, { id, street }: { id: string; street: string }): Post {
  const [a, b] = ends(street);
  const lanes = [findLane(site, street), findLane(site, `${b}:${a}`)];
  const [p, q] = [a, b].map((n) => site.map.nodes.get(n)!);
  return { id, lanes, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, axis: lanes[0].axis, left: 0, sunk: 0 };
}

/** Lanes no car of the town ever takes. */
export function shutLanes({ walks = [], rails }: Site): { walks: string[]; rails: string[] } {
  const both = (street: string) => {
    const [a, b] = ends(street);
    return [`${a}>${b}`, `${b}>${a}`];
  };
  const line = rails?.line ?? [];
  return { walks: walks.flatMap((w) => both(w.street)), rails: line.slice(1).flatMap((to, i) => both(`${line[i]}:${to}`)) };
}

/** Down the green street to the points, round the corner and straight on to the edge of the town. */
export function tramLine(site: Site, id: string): { at: string; stop: number; lanes: Lane[] } {
  const { line, points } = site.rails!;
  const { at, to } = points.find((p) => p.id === id)!;
  const nodes = [...line.slice(0, line.indexOf(at) + 1), to];
  const lanes = site.map.routeLanes(nodes);
  const stop = lanes.length - 2;
  for (let last = lanes[lanes.length - 1]; !site.map.nodes.get(last.to)!.gate; lanes.push(last)) {
    const on = site.map.lanesFrom.get(last.to)!.find((l) => l.dx === last.dx && l.dy === last.dy);
    if (!on) throw new Error(`the tram ${id} has no way out`);
    last = on;
  }
  return { at, stop, lanes };
}

export function placeTram(site: Site, id: string): Tram {
  const { at, stop, lanes } = tramLine(site, id);
  return { id, at, line: lanes, stop: lanes[stop], car: null, stage: 'away', left: 0, trail: [] };
}

/** How far from the middle of its junction a camera knows a car. Over a street it must not see what crosses at the next corner. */
const VIEW = { at: 2.3, on: 1.7 };

export function placeCamera({ map }: Site, { id, at, on, sealed = false }: { id: string; at?: string; on?: string; sealed?: boolean }): Camera {
  const nodes = (at ? [at] : ends(on!)).map((n) => map.nodes.get(n)!);
  const [x, y] = [nodes.reduce((n, p) => n + p.x, 0) / nodes.length, nodes.reduce((n, p) => n + p.y, 0) / nodes.length];
  return { id, at: at ?? on!, x, y, view: at ? VIEW.at : VIEW.on, sealed, left: 0, seen: 0, ago: Infinity };
}
