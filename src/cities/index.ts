import { watch } from '../cases';
import type { Mission } from '../missions/types';
import type { Text } from '../ui/i18n';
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

/** Towns by what a player should know already. The first one of every level is open from the start. */
export const grades: { name: Text; knows: Text; cities: City[] }[] = [
  {
    name: { en: 'From scratch', ru: 'С нуля' },
    knows: { en: 'No experience needed. One simple hole per mission, and every step has a hint.', ru: 'Опыт не нужен. Одна простая дыра на миссию, и к каждому шагу есть подсказка.' },
    cities: [veresk],
  },
  {
    name: { en: 'I know HTTP and curl', ru: 'Знаю HTTP и curl' },
    knows: { en: 'Headers, cookies, status codes and JSON are no news to you. Less obvious holes and the first chains.', ru: 'Заголовки, cookie, коды ответов и JSON тебе знакомы. Дыры менее заметны, появляются первые цепочки.' },
    cities: [solonets, kremen],
  },
  {
    name: { en: 'I have solved such tasks', ru: 'Уже решаю такие задачи' },
    knows: { en: 'You have met injections, tokens and access checks before. Patrols are after the car, and bridges and road boards are online too.', ru: 'Инъекции, токены и проверки доступа тебе уже встречались. За машиной погоня, а к сети подключены ещё мосты и табло.' },
    cities: [zlatov, zaton],
  },
  {
    name: { en: 'Security is my job', ru: 'Работаю в безопасности' },
    knows: { en: 'Races, cache poisoning, deserialization, signatures. Little is explained, and the towns are big.', ru: 'Гонки, отравление кэша, десериализация, подписи. Объясняют мало, города большие.' },
    cities: [zarnitsa, polyn, yasen, gromada],
  },
];
/** The other side is for those who have been through the first town. */
export const gradeOf = (city: City) => Math.max(city === watch ? 1 : 0, grades.findIndex((g) => g.cities.includes(city)));

export const missions: Mission[] = cities.flatMap((c) => c.missions);

/** Missions in which the player is at the wheel. */
export const drives: Mission[] = missions.filter((m) => !m.case);

export const cityOf = (mission: Mission): City => cities.find((c) => c.missions.includes(mission))!;

export const cityBefore = (city: City) => cities.find((c) => c.id === city.after);

/** Where a mission is played: a place of its own or the city around it. */
export const siteOf = (mission: Mission): Site => mission.site ?? cityOf(mission);

/** Missions of a city that have to be driven before the next one opens. */
export const toOpen = (before: City) => Math.min(5, Math.ceil(before.missions.length * 0.6));

/** The first city of every level is always open, the others wait for the one before. */
export function isOpen(city: City, solved: (id: string) => boolean): boolean {
  const before = cityBefore(city);
  if (!before || city.missions.some((m) => solved(m.id))) return true;
  return before.missions.filter((m) => solved(m.id)).length >= toOpen(before);
}
