import { cityOf } from '../cities';
import type { Mission } from '../missions/types';
import { gromada } from './gromada';
import { kremen } from './kremen';
import { polyn } from './polyn';
import { solonets } from './solonets';
import type { Chapter, Story } from './types';
import { veresk } from './veresk';
import { watch } from './watch';
import { yasen } from './yasen';
import { zarnitsa } from './zarnitsa';
import { zaton } from './zaton';
import { zlatov } from './zlatov';

export const chapters: Record<string, Chapter> = { veresk, solonets, kremen, zlatov, zaton, zarnitsa, polyn, yasen, gromada, watch };

/** Shifts of the day, missions of players and the sandbox have none. */
export const storyOf = (m: Mission): Story | null => (m.day || m.week || m.level ? null : (chapters[cityOf(m).id]?.missions[m.id] ?? null));
export const chapterOf = (m: Mission): Chapter | null => (m.day || m.week || m.level ? null : (chapters[cityOf(m).id] ?? null));
