import { gromada } from '../cities/gromada';
import { polyn } from '../cities/polyn';
import type { City, Site } from '../cities/types';
import { zarnitsa } from '../cities/zarnitsa';
import { zaton } from '../cities/zaton';
import { zlatov } from '../cities/zlatov';
import type { Mission, Place } from '../missions/types';
import { cookies, json, notFound, text } from '../net/http';
import { got } from '../missions/steps';
import { dateOf, mondayOf, thisWeek, weekId } from './days';
import { deal, Dice } from './dice';
import { holes } from './holes';
import { locks, OFFICE } from './locks';
import { assemble, findRoute, PLACES } from './shift';

/** The bigger towns, with wide streets. */
const TOWNS: City[] = [zarnitsa, zlatov, gromada, zaton, polyn];
const made = new Map<number, Mission>();

/** The mission of a week: two holes one behind the other, a big town and a patrol on the road. The same for everybody. */
export function weeklyOf(week: number): Mission {
  let m = made.get(week);
  if (!m) made.set(week, (m = make(week)));
  return m;
}

function make(week: number): Mission {
  const d = new Dice(week + 900000);
  const city = TOWNS[deal(week, TOWNS.length, 11)];
  const hole = holes[deal(week, holes.length, 53)];
  const lock = locks[deal(week, locks.length, 91)];
  const site: Site = { id: city.id, name: city.name, map: city.map, look: { ...city.look, light: d.pick(['dusk', 'night'] as const) } };
  const [from, to] = d.shuffle(PLACES).map(([kind, name]): Place => ({ kind, name }));
  const route = findRoute(site, d, from, to);
  const date = dateOf(mondayOf(week));
  const inner = assemble({
    d,
    id: weekId(week),
    sub: 'crew',
    site,
    route,
    from,
    to,
    hole,
    seed: () => d.int(1, 9999),
    title: { en: `Mission of the week, from ${date.en}`, ru: `Миссия недели с ${date.ru}` },
    brief: {
      en: 'The crew site switches every light in town and lets in nobody without a pass. Passes come from an office next door. Two holes, one after the other, and a patrol that knows the orange car. There is time until Monday.',
      ru: 'Сайт бригады переключает все светофоры города и без пропуска никого не пускает. Пропуска выдаёт бюро по соседству. Две дыры, одна за другой, и патруль, который знает оранжевую машину. Времени до понедельника.',
    },
  });
  const [host, office] = [`crew.${site.id}.test`, `office.${site.id}.test`];
  const base = `http://${office}`;
  const pass = d.hex(10);
  const { page, start, hints } = lock.build(d, base, pass);
  // From behind: whoever comes the other way meets the car head-on, and no light helps against that.
  const [door, goal] = [route[0], route[route.length - 1]].map((id) => site.map.nodes.get(id)!);
  const far = (g: { x: number; y: number }, n: { x: number; y: number }) => Math.hypot(g.x - n.x, g.y - n.y);
  const way = route.slice(1).map((id) => site.map.nodes.get(id)!);
  const behind = (g: { x: number; y: number }) => far(g, goal) - far(g, door);
  const all = site.map.gates.filter((g) => far(g, door) > 7).sort((a, b) => behind(b) - behind(a));
  // Nor may it come out of a side street right beside the way.
  const clear = all.filter((g) => behind(g) > 0 && way.every((n) => far(g, n) > 6));
  const gates = (clear.length ? clear : all).slice(0, 3).map((g) => g.id);
  return {
    ...inner,
    week,
    chain: [lock.weakness, hole.weakness],
    chase: { patrols: [{ gate: d.pick(gates), after: d.int(4, 9) }] },
    known: [
      { en: `The crew site: {{http://${host}/}}`, ru: `Сайт бригады: {{http://${host}/}}` },
      { en: 'Nobody gets in there without a pass', ru: 'Без пропуска туда не пускают' },
    ],
    hints: [
      {
        en: `The crew site refuses you and says who gives out passes: {{curl http://${host}/}}. Have a look at the office: {{curl ${base}/}}`,
        ru: `Сайт бригады тебя не пускает, но говорит, кто выдаёт пропуска: {{curl http://${host}/}}. Загляни в бюро: {{curl ${base}/}}`,
        done: got(new RegExp(OFFICE.replace(/[[\]]/g, '\\$&'))),
      },
      ...hints,
      ...inner.hints,
    ],
    lesson: { en: `${lock.lesson.en} ${hole.lesson.en}`, ru: `${lock.lesson.ru} ${hole.lesson.ru}` },
    create: () => {
      const crew = inner.create().hosts[host];
      const ask = start();
      return {
        hosts: {
          [office]: (req, ctx) => (req.path === '/' && !req.headers['x-original-url'] && !req.headers['x-rewrite-url'] ? text(200, [OFFICE, ...page].join('\n')) : (ask(req, ctx) ?? notFound())),
          [host]: (req, ctx) => (cookies(req).pass === pass ? crew(req, ctx) : json(401, { error: 'crew only, show your pass', passes: `${base}/` })),
        },
      };
    },
  };
}

let shown: { week: number; city: City } | null = null;

/** The week as if it were a city with one mission. */
export function weekly(week = thisWeek()): City {
  if (shown?.week !== week) {
    const m = weeklyOf(week);
    shown = {
      week,
      city: {
        ...m.site!,
        id: 'weekly',
        name: { en: 'Mission of the week', ru: 'Миссия недели' },
        about: {
          en: 'One hard mission for everybody, from Monday to Monday. Two holes have to be found one after the other, and then the car has to get away from a patrol. Time does not matter, arrive any day before Monday.',
          ru: 'Одна сложная миссия на всех, с понедельника по понедельник. Надо найти две дыры подряд, а потом уйти от патруля. Время не важно, доехать можно в любой день до понедельника.',
        },
        missions: [m],
      },
    };
  }
  return shown.city;
}
