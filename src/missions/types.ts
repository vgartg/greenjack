import type { Axis } from '../city/map';
import type { Site } from '../cities/types';
import type { Gear, Tool } from '../city/gear';
import type { Ambush } from '../city/prey';
import type { Chase, Outcome } from '../city/world';
import type { Req, Res } from '../net/http';
import type { Text } from '../ui/i18n';
import type { Hint } from './steps';
import type { Case } from '../cases/types';

/** What a simulated server may do to the city. */
export interface Ctx {
  /** Returns false if there is no such junction. */
  force(id: string, axis: Axis): boolean;
  has(id: string): boolean;
  /** Seconds since the mission was opened. */
  now(): number;
  /** Boards, radio, bridges, power, trucks and the garage. */
  act(tool: Exclude<Tool, 'light'>, id: string): Outcome;
}

export type Host = (req: Req, ctx: Ctx) => Res;

export interface Bus {
  sniff(): string;
  send(frame: number[], ctx: Ctx): string;
  /** Rewrites a frame that worked so that it addresses another junction. */
  aim(frame: number[], id: string, axis: Axis): number[];
}

export interface Backend {
  hosts: Record<string, Host>;
  bus?: Bus;
}

export interface Option {
  code: string;
  ok?: boolean;
  why: Text;
}

export interface Weakness {
  name: Text;
  cwe: number;
}

/** What the building looks like from above. */
export type PlaceKind =
  | 'garage'
  | 'depot'
  | 'bank'
  | 'hospital'
  | 'villa'
  | 'market'
  | 'office'
  | 'warehouse'
  | 'petrol'
  | 'museum'
  | 'scrapyard'
  | 'hotel'
  | 'substation'
  | 'hideout'
  | 'yard'
  | 'pier';

export interface Place {
  kind: PlaceKind;
  name: Text;
}

/** One of several ways through a mission, with hints of its own. */
export interface Way {
  id: string;
  /** Says where to look, not what to do. */
  name: Text;
  tools: Tool[];
  weakness: Weakness;
  hints: Hint[];
}

export interface Mission {
  id: string;
  title: Text;
  /** Name of the weakness. The UI keeps it hidden until the mission is solved. */
  weakness?: Weakness;
  /** In a chain, every link in the order it is used. */
  chain?: Weakness[];
  brief: Text;
  /** Facts the player starts with. */
  known: Text[];
  hints: Hint[];
  /** With several ways the hints live there and `hints` stays empty. */
  ways?: Way[];
  /** Junctions the player controls legitimately. */
  own?: string[];
  /** A place of its own instead of the map of the city. */
  site?: Site;
  route: string[];
  /** The car leaves from a door on the first street and hides behind one on the last. */
  from: Place;
  to: Place;
  /** Stops on the way, on the street that begins at `after`. */
  via?: { after: string; place: Place }[];
  seed: number;
  /** The car is followed. It may stop, but it must not be caught. */
  chase?: Chase;
  /** Somebody has to be stopped first. Then the car leaves. */
  ambush?: Ambush;
  /** Seconds the car may take. It may stop on the way. */
  limit?: number;
  gear?: Gear;
  lesson: Text;
  fix?: { ask: Text; options: Option[] };
  /** The other side: read the logs and close the hole instead of using it. */
  case?: Case;
  /** A big job at the end of a town: what has to be done, in this order. The car comes after it. */
  big?: { plan: Hint[] };
  /** A mission made for one day, counted from 1970. */
  day?: number;
  /** The hard one, made for a whole week. */
  week?: number;
  /** Made by a player: the end of its address. `free` is the sandbox. */
  level?: string;
  /** Everything obeys at once and nothing is counted. */
  free?: boolean;
  /** Cars in the town, if not as many as usual. */
  traffic?: number;
  create(): Backend;
}
