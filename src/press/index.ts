import { cityOf } from '../cities';
import type { Mission } from '../missions/types';
import { gromada } from './gromada';
import { kremen } from './kremen';
import { papers } from './papers';
import { polyn } from './polyn';
import { solonets } from './solonets';
import type { News, Paper } from './types';
import { veresk } from './veresk';
import { watch } from './watch';
import { yasen } from './yasen';
import { zarnitsa } from './zarnitsa';
import { zaton } from './zaton';
import { zlatov } from './zlatov';

/** Loaded with the newspaper page only: the game itself does without these texts. */
export const press: Record<string, Record<string, News>> = { veresk, solonets, kremen, zlatov, zaton, zarnitsa, polyn, yasen, gromada, watch };

export const newsOf = (m: Mission): News | undefined => press[cityOf(m).id]?.[m.id];
export const paperOf = (m: Mission): Paper => papers[cityOf(m).id];

const DAY = 864e5;
/** One number a day since the first issue the game tells about. */
export function numberOfIssue(m: Mission): number {
  const first = Math.min(...Object.values(press[cityOf(m).id]).map((n) => Date.parse(n.date)));
  return paperOf(m).first + (Date.parse(newsOf(m)!.date) - first) / DAY;
}
