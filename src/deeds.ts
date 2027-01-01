import { Desk } from './cases/desk';
import { spend } from './cases/night';
import { spotsOf, type Patch } from './cases/types';
import type { Tool } from './city/gear';
import type { Site } from './cities/types';
import { answered, empty, finished, hinted, type Mark } from './marks';
import type { Mission } from './missions/types';
import { replay, type Entry, type Verdict } from './trace';

/**
 * What the player has done, in the order it was done. The browser only ever reports these and never a lamp:
 * what they are worth is worked out on the server.
 */
export type Deed =
  | { do: 'hint'; id: string; i: number; way?: string }
  /** Starts once more from memory. */
  | { do: 'again'; id: string }
  | { do: 'drive'; id: string; trace: Entry[] }
  | { do: 'answer'; id: string; i: number }
  /** The lines of the logs pointed at, one for each question. */
  | { do: 'lines'; id: string; lines: number[] }
  | { do: 'night'; id: string; patch: Patch };

/** What the server knows for sure about one mission. */
export interface Proof extends Mark {
  /** A run from memory that is under way: hints opened in it, by way. */
  again?: { seen: Record<string, number>; done: boolean; /** Its one answer about the hole has been given. */ tried?: boolean };
  /** Everything that has ever helped to get through here. */
  tools?: Tool[];
}

export type Proofs = Record<string, Proof>;

/** What came of looking into a deed, which takes time. */
export type Finding = { drive: Verdict } | { traced: true } | { quiet: boolean } | null;

const small = (v: unknown, below: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < below;

/** Reads what has arrived. Null if the game would never have sent it. */
export function readDeed(raw: unknown, mission: (id: string) => Mission | undefined): Deed | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const m = typeof d.id === 'string' ? mission(d.id) : undefined;
  if (!m) return null;
  const { id } = m;
  switch (d.do) {
    case 'hint': {
      const way = m.ways?.find((w) => w.id === d.way);
      if (m.ways ? !way : d.way !== undefined) return null;
      return small(d.i, (way ?? m).hints.length) ? { do: 'hint', id, i: d.i, ...(way && { way: way.id }) } : null;
    }
    case 'again':
      return { do: 'again', id };
    case 'drive':
      return !m.case && Array.isArray(d.trace) ? { do: 'drive', id, trace: d.trace } : null;
    case 'answer':
      return m.fix && small(d.i, m.fix.options.length) ? { do: 'answer', id, i: d.i } : null;
    case 'lines':
      return m.case && Array.isArray(d.lines) && d.lines.length === m.case.questions.length && d.lines.every((n) => small(n, 1e5)) ? { do: 'lines', id, lines: d.lines } : null;
    case 'night': {
      const { patch } = d;
      if (!m.case || !patch || typeof patch !== 'object') return null;
      const spots = spotsOf(m.case);
      const p = patch as Patch;
      if (!spots.every((s) => Object.hasOwn(p, s.id) && small(p[s.id], s.variants.length))) return null;
      return { do: 'night', id, patch: Object.fromEntries(spots.map((s) => [s.id, p[s.id]])) };
    }
  }
  return null;
}

/** Does it all over again. Null means it did not happen. Slow, and runs on what strangers have sent. */
export function examine(mission: Mission, site: Site, deed: Deed): Finding {
  const ids = site.map.junctions.map((j) => j.id);
  if (deed.do === 'drive') {
    const drive = replay(mission, site, deed.trace);
    return drive?.won ? { drive } : null;
  }
  if (deed.do === 'lines') {
    const desk = new Desk(mission, ids);
    const right = deed.lines.every((n) => {
      const row = desk.question && desk.logs[desk.question.log][n];
      return !!row && desk.answer(row);
    });
    return right && !desk.question ? { traced: true } : null;
  }
  // A night without a patch proves nothing.
  if (deed.do === 'night') return Object.values(deed.patch).some(Boolean) ? { quiet: spend(mission, ids, deed.patch).quiet } : null;
  return null;
}

/** What has to be looked into first. */
export const isSlow = (d: Deed) => d.do === 'drive' || d.do === 'lines' || d.do === 'night';

/** The same rules as on the page, from what the server has seen itself. */
export function settle(mission: Mission, before: Proof | undefined, deed: Deed, finding: Finding): Proof {
  const p: Proof = before ?? empty();
  const { again } = p;
  switch (deed.do) {
    case 'again':
      return p.solved ? { ...p, again: { seen: {}, done: false } } : p;
    case 'hint': {
      const way = deed.way ?? '';
      if (again) return { ...p, again: { ...again, seen: { ...again.seen, [way]: (again.seen[way] ?? 0) | (1 << deed.i) } } };
      return { ...p, ...hinted(p, deed.i, deed.way) };
    }
    case 'drive': {
      const { used, peak } = (finding as { drive: Verdict }).drive;
      const { found, change } = finished(mission, p, new Set(used));
      if (again && unaided(again.seen, found.map((w) => w.id))) change.alone = true;
      return {
        ...p,
        ...change,
        solved: true,
        quiet: Math.min(p.quiet, peak),
        tools: [...new Set([...(p.tools ?? []), ...used])],
        ...(again && { again: { ...again, done: true } }),
      };
    }
    case 'answer':
      if (!p.solved || (again && !again.done)) return p;
      return { ...p, ...answered(p, !!mission.fix!.options[deed.i].ok, !again?.tried, !!again), ...(again && { again: { ...again, tried: true } }) };
    case 'lines':
      return { ...p, solved: true, ...(again && { again: { ...again, done: true } }) };
    case 'night': {
      if (!p.solved || (again && !again.done)) return p;
      const { quiet } = finding as { quiet: boolean };
      const change = answered(p, quiet, !again?.tried, !!again);
      if (quiet) change.alone = p.alone || (again ? !Object.keys(again.seen).length : !p.hints);
      return { ...p, ...change, ...(again && { again: { ...again, tried: true } }) };
    }
  }
}

/** Driven from memory without opening a hint again. */
export const unaided = (seen: Record<string, number>, found: string[]) => (found.length ? found.some((id) => !seen[id]) : !Object.keys(seen).length);
