import { logsOf } from '../src/cases/night';
import type { Patch } from '../src/cases/types';
import { siteOf } from '../src/cities';
import type { Mission } from '../src/missions/types';

/** Spoilers: every patch that holds. */
export const good: Record<string, Patch[]> = {
  loud: [{ check: 3 }],
  spray: [{ guard: 3 }],
  surname: [{ query: 4 }],
  clocks: [{ address: 3, hops: 0 }, { address: 3, hops: 1 }],
  twins: [{ cookie: 0, session: 0, show: 2 }, { cookie: 1, session: 0, show: 2 }],
  forged: [{ line: 3, door: 3 }],
};

/** One right line for each question, and one patch. */
export function caseRows(m: Mission): { lines: number[]; patch: Patch } {
  const logs = logsOf(m, siteOf(m).map.junctions.map((j) => j.id));
  return { lines: m.case!.questions.map((q) => logs[q.log].findIndex((r) => q.right.includes(r.tag))), patch: good[m.id][0] };
}
