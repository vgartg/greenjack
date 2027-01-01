import { cities, missions, watch } from './cities';
import type { Tool } from './city/gear';
import type { Proofs } from './deeds';
import { lamps } from './marks';
import { missionsOf, skills } from './skills';
import type { Text } from './ui/i18n';

/** All of it seen by the server itself. */
export interface Career {
  proofs: Proofs;
  /** Finished shifts of the day, the latest first. */
  days: number[];
  /** The fastest shift without hints, in seconds. */
  sprint: number | null;
  /** Missions of the week, and those of them without a hint. */
  weeks: number;
  pure: number;
  /** How many others have got through a mission this player has made. */
  guests: number;
  /** Missions of other players this one has got through. */
  visits: number;
}

export interface Award {
  id: string;
  name: Text;
  how: Text;
  /** How far the player is: done and needed. */
  count(r: Career): [done: number, need: number];
}

const solved = (r: Career, id: string) => !!r.proofs[id]?.solved;
const lampsOf = (r: Career) => missions.filter((m) => solved(r, m.id)).map((m) => lamps(r.proofs[m.id], m));

/** The longest row of days without a gap. */
export function streakOf(days: number[]): number {
  let best = 0;
  let row = 0;
  days.forEach((d, i) => {
    row = i && days[i - 1] === d + 1 ? row + 1 : 1;
    best = Math.max(best, row);
  });
  return best;
}

/** What the award asks for. Later devices do not count, or it would be given for other things than it says. */
const TOOLS: Tool[] = ['light', 'sign', 'radio', 'bridge', 'power', 'truck', 'garage'];
export const SPRINT = 300;

const city = (id: string, name: Text): Award => {
  const c = cities.find((x) => x.id === id)!;
  return {
    id,
    name,
    how: { en: `Get through every mission of ${c.name.en}.`, ru: `Пройди все миссии города ${c.name.ru}.` },
    count: (r) => [c.missions.filter((m) => solved(r, m.id)).length, c.missions.length],
  };
};

export const awards: Award[] = [
  {
    id: 'first',
    name: { en: 'First green', ru: 'Первый зелёный' },
    how: { en: 'Bring the car home in any mission.', ru: 'Доведи машину в любой миссии.' },
    count: (r) => [Math.min(1, lampsOf(r).length), 1],
  },
  city('veresk', { en: 'Veresk is yours', ru: 'Вереск пройден' }),
  city('solonets', { en: 'Solonets is yours', ru: 'Солонец пройден' }),
  city('kremen', { en: 'Kremen is yours', ru: 'Кремень пройден' }),
  city('zlatov', { en: 'Zlatov is yours', ru: 'Златов пройден' }),
  city('zaton', { en: 'Zaton is yours', ru: 'Затон пройден' }),
  city('zarnitsa', { en: 'Zarnitsa is yours', ru: 'Зарница пройдена' }),
  city('polyn', { en: 'Polyn is yours', ru: 'Полынь пройдена' }),
  city('yasen', { en: 'Yasen is yours', ru: 'Ясень пройден' }),
  city('gromada', { en: 'Gromada is yours', ru: 'Громада пройдена' }),
  {
    id: 'watch',
    name: { en: 'Night watch', ru: 'Ночной дозор' },
    how: { en: 'Close every case on the other side.', ru: 'Закрой все дела на обратной стороне.' },
    count: (r) => [watch.missions.filter((m) => r.proofs[m.id]?.solved && lamps(r.proofs[m.id], m)[1]).length, watch.missions.length],
  },
  {
    id: 'blind',
    name: { en: 'No map needed', ru: 'Без карты' },
    how: { en: 'Get through ten missions without a hint.', ru: 'Пройди десять миссий без подсказок.' },
    count: (r) => [lampsOf(r).filter((l) => l[2]).length, 10],
  },
  {
    id: 'mechanic',
    name: { en: 'Right the first time', ru: 'С первого раза' },
    how: { en: 'Close twenty holes at the first try.', ru: 'Закрой двадцать дыр с первой попытки.' },
    count: (r) => [missions.filter((m) => solved(r, m.id) && r.proofs[m.id].fixed).length, 20],
  },
  {
    id: 'silent',
    name: { en: 'Nobody noticed', ru: 'Никто не заметил' },
    how: { en: 'Get through fifteen missions without the operators noticing.', ru: 'Пройди пятнадцать миссий так, чтобы операторы ничего не заметили.' },
    count: (r) => [missions.filter((m) => !m.case && solved(r, m.id) && lamps(r.proofs[m.id], m)[1]).length, 15],
  },
  {
    id: 'tail',
    name: { en: 'Lost the tail', ru: 'Хвост сброшен' },
    how: { en: 'Get away from the patrols in eight missions.', ru: 'Уйди от погони в восьми миссиях.' },
    count: (r) => [missions.filter((m) => m.chase && solved(r, m.id)).length, 8],
  },
  {
    id: 'toolbox',
    name: { en: 'The whole toolbox', ru: 'Весь инструмент' },
    how: { en: 'Get through with lights, a board, the radio, a bridge, a substation, a truck and a garage.', ru: 'Проведи машину светофорами, табло, рацией, мостом, подстанцией, мусоровозом и гаражом.' },
    count: (r) => [new Set(Object.values(r.proofs).flatMap((p) => p.tools ?? []).filter((x) => TOOLS.includes(x))).size, TOOLS.length],
  },
  {
    id: 'ways',
    name: { en: 'Every way round', ru: 'Все пути' },
    how: { en: 'Find every way through the missions that have several.', ru: 'Найди все пути в миссиях, где их несколько.' },
    count: (r) => {
      const all = missions.flatMap((m) => (m.ways ?? []).map((w) => !!r.proofs[m.id]?.ways?.[w.id]?.done));
      return [all.filter(Boolean).length, all.length];
    },
  },
  {
    id: 'kinds',
    name: { en: 'One of each', ru: 'Каждой твари' },
    how: { en: 'Get through at least one mission for every kind of hole.', ru: 'Пройди хотя бы по одной миссии на каждый вид дыр.' },
    count: (r) => [skills.filter((s) => missionsOf(s).some((m) => solved(r, m.id))).length, skills.length],
  },
  {
    id: 'shift',
    name: { en: 'Signed the log', ru: 'Запись в журнале' },
    how: { en: 'Finish your first shift of the day.', ru: 'Закрой первую смену дня.' },
    count: (r) => [Math.min(1, r.days.length), 1],
  },
  {
    id: 'shifts',
    name: { en: 'On the staff', ru: 'В штате' },
    how: { en: 'Finish ten shifts of the day.', ru: 'Закрой десять смен дня.' },
    count: (r) => [r.days.length, 10],
  },
  {
    id: 'week',
    name: { en: 'Seven days running', ru: 'Семь дней подряд' },
    how: { en: 'Finish the shift of the day seven days in a row.', ru: 'Закрой смену дня семь дней подряд.' },
    count: (r) => [streakOf(r.days), 7],
  },
  {
    id: 'month',
    name: { en: 'A month of shifts', ru: 'Месяц смен' },
    how: { en: 'Finish thirty shifts of the day.', ru: 'Закрой тридцать смен дня.' },
    count: (r) => [r.days.length, 30],
  },
  {
    id: 'sprint',
    name: { en: 'Five minutes flat', ru: 'За пять минут' },
    how: { en: 'Finish a shift of the day within five minutes and without a hint.', ru: 'Закрой смену дня за пять минут и без подсказок.' },
    count: (r) => [r.sprint !== null && r.sprint <= SPRINT ? 1 : 0, 1],
  },
  {
    id: 'star',
    name: { en: 'With an asterisk', ru: 'Со звёздочкой' },
    how: { en: 'Get through a mission of the week before Monday.', ru: 'Пройди миссию недели до понедельника.' },
    count: (r) => [Math.min(1, r.weeks), 1],
  },
  {
    id: 'pure',
    name: { en: 'The hard way', ru: 'Своим умом' },
    how: { en: 'Get through a mission of the week without a hint.', ru: 'Пройди миссию недели без подсказок.' },
    count: (r) => [Math.min(1, r.pure), 1],
  },
  {
    id: 'stars',
    name: { en: 'Constellation', ru: 'Созвездие' },
    how: { en: 'Get through five missions of the week.', ru: 'Пройди пять миссий недели.' },
    count: (r) => [r.weeks, 5],
  },
  {
    id: 'guest',
    name: { en: 'In other people’s towns', ru: 'По чужим городам' },
    how: { en: 'Get through five missions made by other players.', ru: 'Пройди пять миссий, которые сделали другие игроки.' },
    count: (r) => [r.visits, 5],
  },
  {
    id: 'maker',
    name: { en: 'Town planner', ru: 'Градостроитель' },
    how: { en: 'Make missions that ten other players get through.', ru: 'Сделай миссии, которые пройдут десять других игроков.' },
    count: (r) => [r.guests, 10],
  },
  {
    id: 'all',
    name: { en: 'Every lamp', ru: 'Все лампы' },
    how: { en: 'Light every lamp of every mission.', ru: 'Зажги все лампы во всех миссиях.' },
    count: (r) => [lampsOf(r).flat().filter(Boolean).length, missions.length * 3],
  },
];

/** What is earned by now: an award once given stays, with its date. */
export function given(r: Career, before: Record<string, number>, now: number): Record<string, number> {
  const out = { ...before };
  for (const a of awards) {
    const [n, need] = a.count(r);
    if (!(a.id in out) && n >= need) out[a.id] = now;
  }
  return out;
}
