import type { CityMap } from '../city/map';
import type { Point } from '../city/shapes';
import type { Mission } from '../missions/types';
import type { Text } from '../ui/i18n';

/** Hue, saturation, lightness. */
export type Hsl = readonly [number, number, number];
export type Kind = 'water' | 'park' | 'field' | 'sand' | 'paved' | 'mountain';
/** What stands in a quarter: terraces, houses with gardens, slabs, offices, sheds, container yards, nothing. */
export type Style = 'old' | 'houses' | 'slabs' | 'offices' | 'towers' | 'sheds' | 'boxes' | 'empty';

export interface Area {
  kind: Kind;
  shape: Point[];
}

export type LandmarkKind =
  | 'stadium'
  | 'church'
  | 'bank'
  | 'theatre'
  | 'station'
  | 'ferris'
  | 'crane'
  | 'ship'
  | 'boat'
  | 'tanks'
  | 'chimney'
  | 'shaft'
  | 'plane'
  | 'runway'
  | 'terminal'
  | 'fountain'
  | 'hospital'
  | 'salt'
  | 'lighthouse'
  | 'police'
  | 'skyscraper';

/** Room to keep free, width and height in tiles before turning. */
export const FOOTPRINT: Record<LandmarkKind, [number, number]> = {
  stadium: [5.4, 4.2],
  church: [3, 2.2],
  bank: [4.4, 2.6],
  theatre: [3.6, 2.6],
  station: [4.5, 2.2],
  ferris: [3, 3],
  crane: [1.6, 3],
  ship: [7, 2],
  boat: [2, 1],
  tanks: [3.4, 2],
  chimney: [2, 2],
  shaft: [3, 2.6],
  plane: [3, 3],
  runway: [20, 3],
  terminal: [10, 1.8],
  fountain: [2, 2],
  hospital: [3.6, 2.6],
  salt: [5, 3.8],
  lighthouse: [1.4, 1.4],
  police: [3.6, 2.4],
  skyscraper: [3.2, 3.2],
};

export interface Landmark {
  kind: LandmarkKind;
  /** The middle, in tiles. */
  x: number;
  y: number;
  /** Quarter turns clockwise. */
  turn?: number;
  paint?: string;
}

/** Sails along a line from one edge of the board to the other, again and again. */
export interface Ship {
  kind: 'ship' | 'boat';
  paint?: string;
  line: Point[];
  /** Where on the line it is at first, 0 to 1. */
  start: number;
}

/** How a place looks from above. */
export interface Look {
  light: 'day' | 'dusk' | 'night';
  /** Colour of the open ground. */
  land: Hsl;
  snow?: boolean;
  areas: Area[];
  style: Style;
  /** Quarters built differently from the rest: x0, y0, x1, y1. */
  zones?: { box: [number, number, number, number]; style: Style }[];
  landmarks: Landmark[];
  ships?: Ship[];
  labels: { x: number; y: number; text: Text }[];
  /** Seed for the houses and trees. */
  seed: number;
}

/** Streets and their picture. Most missions share the one of their city, some have their own. */
export interface Site {
  id: string;
  name: Text;
  map: CityMap;
  look: Look;
  /** Streets for people on foot, shut by posts in the middle. */
  walks?: { id: string; street: string }[];
  /** A street of grass and rails from edge to edge, and the junctions where a tram can turn off it. */
  rails?: { line: string[]; points: { id: string; at: string; to: string }[] };
}

export interface City extends Site {
  about: Text;
  /** Opens after some missions of this city. The first one is always open. */
  after?: string;
  missions: Mission[];
}
