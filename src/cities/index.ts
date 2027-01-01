import { watch } from '../cases';
import type { Mission } from '../missions/types';
import { gromada } from './gromada';
import { kremen } from './kremen';
import { polyn } from './polyn';
import { solonets } from './solonets';
import type { City, Site } from './types';
import { veresk } from './veresk';
import { yasen } from './yasen';
import { zarnitsa } from './zarnitsa';
import { zaton } from './zaton';
import { zlatov } from './zlatov';

export { gromada, kremen, polyn, solonets, veresk, watch, yasen, zarnitsa, zaton, zlatov };

export const cities: City[] = [veresk, solonets, kremen, zlatov, zaton, zarnitsa, polyn, yasen, gromada, watch];

export const missions: Mission[] = cities.flatMap((c) => c.missions);

/** Missions in which the player is at the wheel. */
export const drives: Mission[] = missions.filter((m) => !m.case);

export const cityOf = (mission: Mission): City => cities.find((c) => c.missions.includes(mission))!;

export const cityBefore = (city: City) => cities.find((c) => c.id === city.after);

/** Where a mission is played: a place of its own or the city around it. */
export const siteOf = (mission: Mission): Site => mission.site ?? cityOf(mission);

/** Missions of a city that have to be driven before the next one opens. */
export const toOpen = (before: City) => Math.min(5, Math.ceil(before.missions.length * 0.6));

/** The first city is always open, the others wait for another one. */
export function isOpen(city: City, solved: (id: string) => boolean): boolean {
  const before = cityBefore(city);
  if (!before || city.missions.some((m) => solved(m.id))) return true;
  return before.missions.filter((m) => solved(m.id)).length >= toOpen(before);
}
