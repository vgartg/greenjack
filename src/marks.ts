import type { Tool } from './city/gear';
import type { Mission, Way } from './missions/types';
import type { Text } from './ui/i18n';

/** What a player has done in one mission. */
export interface Mark {
  solved: boolean;
  /** Lowest attention peak of a finished run, in percent. */
  quiet: number;
  hints: number;
  /** Which hints are open, one bit each: with steps already taken they do not open in a row. */
  seen?: number;
  /** The hole was closed at the first try. On the other side this is the second lamp, elsewhere it only counts for an award. */
  fixed: boolean;
  /** The first try was wrong. The lamp can only come back with a new run from memory. */
  missed?: boolean;
  /** Solved before any hint was opened. */
  alone: boolean;
  /** Missions with several ways: hints opened and driven or not, for each. */
  ways?: Record<string, WayMark>;
}

export interface WayMark {
  hints: number;
  seen?: number;
  done: boolean;
}

export type Marks = Record<string, Mark>;

export const empty = (): Mark => ({ solved: false, quiet: 100, hints: 0, fixed: false, alone: false });

const number = (v: unknown, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : or;

const bits = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 256 ? { seen: v } : {});

/** Open hints as bits. Older saves only have their number. */
export const opened = ({ hints, seen = 0 }: { hints: number; seen?: number }) => seen || (1 << Math.min(hints, 7)) - 1;

const joinSeen = (a: { seen?: number }, b: { seen?: number }) => (a.seen || b.seen ? { seen: (a.seen ?? 0) | (b.seen ?? 0) } : {});

/** Reads marks from storage or from the network, where anything may arrive. */
export function clean(raw: unknown, known: (id: string) => boolean): Marks {
  const out: Marks = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, m] of Object.entries(raw)) {
    if (!known(id) || !m || typeof m !== 'object') continue;
    const v = m as Record<string, unknown>;
    const solved = v.solved === true;
    const hints = number(v.hints, 0);
    out[id] = {
      solved,
      quiet: number(v.quiet, 100),
      hints,
      ...bits(v.seen),
      fixed: solved && v.fixed === true,
      ...(v.missed === true && { missed: true }),
      // Saves from before there was such a field.
      alone: solved && (typeof v.alone === 'boolean' ? v.alone : hints === 0),
    };
    const ways = cleanWays(v.ways);
    if (ways) out[id].ways = ways;
  }
  return out;
}

function cleanWays(raw: unknown): Mark['ways'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const list = Object.entries(raw).filter(([id, w]) => /^[a-z]{1,12}$/.test(id) && w && typeof w === 'object');
  if (!list.length) return undefined;
  return Object.fromEntries(list.slice(0, 6).map(([id, w]) => [id, { hints: number(w.hints, 0), ...bits(w.seen), done: w.done === true }]));
}

function mergeWays(a: Mark['ways'], b: Mark['ways']): Mark['ways'] {
  if (!a || !b) return a ?? b;
  const out = { ...a };
  for (const [id, y] of Object.entries(b)) {
    const x = out[id];
    out[id] = x ? { hints: Math.max(x.hints, y.hints), ...joinSeen(x, y), done: x.done || y.done } : y;
  }
  return out;
}

/** Joins two histories. The order does not matter and nothing earned is ever lost. */
export function merge(a: Marks, b: Marks): Marks {
  const out: Marks = { ...a };
  for (const [id, y] of Object.entries(b)) {
    const x = out[id];
    const ways = mergeWays(x?.ways, y.ways);
    out[id] = x
      ? {
          solved: x.solved || y.solved,
          quiet: Math.min(x.quiet, y.quiet),
          hints: Math.max(x.hints, y.hints),
          ...joinSeen(x, y),
          fixed: x.fixed || y.fixed,
          ...((x.missed || y.missed) && { missed: true }),
          alone: x.alone || y.alone,
          ...(ways && { ways }),
        }
      : y;
  }
  return out;
}

/** One more hint is open. */
/** The car is home and nobody has said yet how to close the hole. */
export const isOwed = (mission: Mission, mark: Mark) => !!mission.fix && mark.solved && !mark.fixed && !mark.missed;

export function hinted(mark: Mark, index: number, way?: string): Partial<Mark> {
  const was = way ? (mark.ways?.[way] ?? { hints: 0, done: false }) : mark;
  if (opened(was) & (1 << index)) return {};
  const change = { hints: was.hints + 1, seen: opened(was) | (1 << index) };
  return way ? { hints: mark.hints + 1, ways: { ...mark.ways, [way]: { done: false, ...was, ...change } } } : change;
}

/** What a finished run adds: which ways it has taken and whether any was found without its hints. */
export function finished(mission: Mission, mark: Mark, used: ReadonlySet<Tool>): { found: Way[]; change: Partial<Mark> } {
  if (!mission.ways) return { found: [], change: { alone: mark.alone || (!mark.solved && !mark.hints) } };
  const found = mission.ways.filter((w) => w.tools.every((tool) => used.has(tool)));
  const ways = { ...mark.ways };
  // The lesson and the fix only appear afterwards, so a way is new until it is done.
  const fresh = found.some((w) => !ways[w.id]?.done && !ways[w.id]?.hints);
  for (const w of found) ways[w.id] = { ...(ways[w.id] ?? { hints: 0 }), done: true };
  const own = !found.length && !mark.solved && !mark.hints;
  return { found, change: { ways, alone: mark.alone || fresh || own } };
}

/** What an answer about the hole is worth: the lamp is for the first one. `again`: on a new run from memory. */
export function answered(mark: Mark, right: boolean, first: boolean, again = false): Partial<Mark> {
  if (mark.fixed || !first || (mark.missed && !again)) return {};
  return right ? { fixed: true } : { missed: true };
}

/**
 * Up to here the operators do not look up. Lights are seen by everybody in the street, so they may cost more;
 * a bridge or a camera is one line in a journal, and with those a run can be very quiet.
 */
export const quietLine = ({ gear, chase }: Pick<Mission, 'gear' | 'chase'>) => (gear?.stunt ? 45 : gear && !gear.detour ? 15 : chase ? 30 : 45);

/** The three lamps of a mission: driven through, nobody has noticed, no hints. On the other side the second one is for the closed hole. */
export const lamps = (m: Mark, mission: Pick<Mission, 'gear' | 'chase' | 'case'>): [boolean, boolean, boolean] => [
  m.solved,
  m.solved && (mission.case ? m.fixed : m.quiet <= quietLine(mission)),
  m.solved && m.alone,
];

/** Lamps needed for each rank. */
export const RANKS: { from: number; name: Text }[] = [
  { from: 0, name: { en: 'Trainee', ru: 'Стажёр' } },
  { from: 6, name: { en: 'Observer', ru: 'Наблюдатель' } },
  { from: 15, name: { en: 'Dispatcher', ru: 'Диспетчер' } },
  { from: 30, name: { en: 'Shift lead', ru: 'Старший смены' } },
  { from: 54, name: { en: 'Signal engineer', ru: 'Инженер светофоров' } },
  { from: 92, name: { en: 'Chief engineer', ru: 'Главный инженер' } },
  { from: 297, name: { en: 'Greenjacker', ru: 'Хозяин города' } },
];

export const rankOf = (count: number) => RANKS.findLast((r) => count >= r.from)!;
