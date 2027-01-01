import { polyn } from './cities/polyn';
import { zarnitsa } from './cities/zarnitsa';
import type { Site } from './cities/types';
import { plots } from './city/places';
import { Dice } from './daily/dice';
import { holes } from './daily/holes';
import { assemble, PLACES, TOWNS } from './daily/shift';
import type { Mission, Place, PlaceKind } from './missions/types';
import { faultOf, type Fault } from './words';

/**
 * A mission made by a player. It is a handful of choices and two lines of text, never code: towns, holes and
 * buildings come from the game, so whoever plays it runs nothing that a stranger has written.
 */
export interface Level {
  title: string;
  brief: string;
  town: string;
  light: 'day' | 'dusk' | 'night';
  /** From gate to gate. */
  route: string[];
  from: PlaceKind;
  to: PlaceKind;
  hole: string;
  /** The same hole with other names, keys and addresses. */
  dice: number;
  traffic: number;
  patrols: { gate: string; after: number }[];
}

export const maps = [...TOWNS, zarnitsa, polyn];
export const LIGHTS = ['day', 'dusk', 'night'] as const;
export const SIZE = { title: [3, 40], brief: [10, 300], route: [6, 16], patrols: 3, after: [3, 30], dice: 999 } as const;

export const levelId = (slug: string) => `level-${slug}`;

export type LevelFault = 'title' | 'brief' | 'town' | 'route' | 'places' | 'hole' | 'patrols' | 'form';
/** What is wrong and, for a text, why. */
export interface Complaint {
  about: LevelFault;
  why?: Fault | 'short' | 'long';
}

const isInt = (v: unknown, [from, to]: readonly [number, number]): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to;

/** The text, or `!` and what is wrong with it. */
function readText(v: unknown, [min, max]: readonly [number, number]): string {
  const s = typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (s.length < min) return '!short';
  if (s.length > max) return '!long';
  const fault = faultOf(s);
  return fault ? `!${fault}` : s;
}

/** Is there such a way through the town? */
export function routeFault(town: string, route: unknown): boolean {
  const map = maps.find((m) => m.id === town)?.map;
  if (!map || !Array.isArray(route) || !isInt(route.length, SIZE.route) || !route.every((x) => typeof x === 'string' && map.nodes.has(x))) return true;
  if (new Set(route).size !== route.length) return true;
  if (!route.every((id, i) => map.nodes.get(id)!.gate === (i === 0 || i === route.length - 1))) return true;
  return route.slice(1).some((to, i) => !map.lanes.has(`${route[i]}>${to}`));
}

/** Reads a mission from the network or from the browser's own memory. Whatever is not named here is dropped. */
export function readLevel(raw: unknown): Level | Complaint {
  if (!raw || typeof raw !== 'object') return { about: 'form' };
  const r = raw as Record<string, unknown>;
  const title = readText(r.title, SIZE.title);
  if (title[0] === '!') return { about: 'title', why: title.slice(1) as Fault };
  const brief = readText(r.brief, SIZE.brief);
  if (brief[0] === '!') return { about: 'brief', why: brief.slice(1) as Fault };
  const town = maps.find((m) => m.id === r.town);
  if (!town) return { about: 'town' };
  if (routeFault(town.id, r.route)) return { about: 'route' };
  const route = r.route as string[];
  const kinds = PLACES.map(([k]) => k as unknown);
  if (!kinds.includes(r.from) || !kinds.includes(r.to)) return { about: 'places' };
  const hole = holes.find((h) => h.id === r.hole);
  if (!hole) return { about: 'hole' };
  if (!LIGHTS.includes(r.light as 'day') || !isInt(r.dice, [0, SIZE.dice]) || !isInt(r.traffic, [1, SIZE.dice])) return { about: 'form' };
  if (!Array.isArray(r.patrols) || r.patrols.length > SIZE.patrols) return { about: 'patrols' };
  const gates = new Set(town.map.gates.map((g) => g.id));
  const patrols = (r.patrols as unknown[]).map((p) => {
    const { gate, after } = (p ?? {}) as Record<string, unknown>;
    return typeof gate === 'string' && gates.has(gate) && gate !== route[0] && isInt(after, SIZE.after) ? { gate, after } : null;
  });
  if (patrols.some((p) => !p) || new Set(patrols.map((p) => p!.gate)).size !== patrols.length) return { about: 'patrols' };
  const level: Level = {
    title,
    brief,
    town: town.id,
    light: r.light as Level['light'],
    route: [...route],
    from: r.from as PlaceKind,
    to: r.to as PlaceKind,
    hole: hole.id,
    dice: r.dice,
    traffic: r.traffic,
    patrols: patrols as Level['patrols'],
  };
  try {
    // Both buildings need room next to their street.
    plots(siteFor(level), { route, from: placeOf(level.from), to: placeOf(level.to) } as Mission);
  } catch {
    return { about: 'places' };
  }
  return level;
}

export const isLevel = (x: Level | Complaint): x is Level => 'title' in x;

const placeOf = (kind: PlaceKind): Place => ({ kind, name: PLACES.find(([k]) => k === kind)![1] });

function siteFor({ town, light }: Level): Site {
  const { id, name, map, look } = maps.find((m) => m.id === town)!;
  return { id, name, map, look: { ...look, light } };
}

/** The same mission in every browser and on the server. */
export function missionOf(level: Level, slug: string): Mission {
  const both = (s: string) => ({ en: s, ru: s });
  const d = new Dice(level.dice + 50000);
  const m = assemble({
    d,
    id: levelId(slug),
    sub: 'lights',
    site: siteFor(level),
    route: level.route,
    from: placeOf(level.from),
    to: placeOf(level.to),
    hole: holes.find((h) => h.id === level.hole)!,
    seed: () => level.traffic,
    title: both(level.title),
    brief: both(level.brief),
  });
  return { ...m, level: slug, ...(level.patrols.length && { chase: { patrols: level.patrols } }) };
}
