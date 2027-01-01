import { kremen } from '../cities/kremen';
import { solonets } from '../cities/solonets';
import type { City, Site } from '../cities/types';
import { veresk } from '../cities/veresk';
import { zaton } from '../cities/zaton';
import { zlatov } from '../cities/zlatov';
import type { CityMap } from '../city/map';
import { plots } from '../city/places';
import type { Mission, Place, PlaceKind } from '../missions/types';
import { notFound, text, type Req } from '../net/http';
import type { Text } from '../ui/i18n';
import { dateOf, dayId } from './days';
import { deal, Dice } from './dice';
import { door, signOf } from './doors';
import { holes } from './holes';

const TOWNS: City[] = [veresk, solonets, kremen, zlatov, zaton];

const PLACES: [PlaceKind, Text][] = [
  ['hotel', { en: 'Hotel', ru: 'Гостиница' }],
  ['bank', { en: 'Bank', ru: 'Банк' }],
  ['office', { en: 'Office', ru: 'Контора' }],
  ['warehouse', { en: 'Warehouse', ru: 'Склад' }],
  ['market', { en: 'Market', ru: 'Рынок' }],
  ['museum', { en: 'Museum', ru: 'Музей' }],
  ['hospital', { en: 'Clinic', ru: 'Клиника' }],
  ['villa', { en: 'Villa', ru: 'Вилла' }],
  ['depot', { en: 'Depot', ru: 'Депо' }],
  ['petrol', { en: 'Petrol station', ru: 'Заправка' }],
  ['scrapyard', { en: 'Scrapyard', ru: 'Свалка' }],
  ['garage', { en: 'Garage', ru: 'Гараж' }],
];

/** Somebody has put a page on the net again. */
const OWNERS: { sub: string; brief: Text }[] = [
  {
    sub: 'works',
    brief: {
      en: 'The road works office has a page of its own for switching lights near a building site. It was made in one evening, and it shows.',
      ru: 'У конторы дорожных работ есть своя страница, чтобы переключать светофоры возле стройки. Сделали её за один вечер, и это видно.',
    },
  },
  {
    sub: 'parade',
    brief: {
      en: 'For a parade the town opened a helper to hold the lights. The parade is over, the helper is still there.',
      ru: 'Ради парада город завёл помощника, который держит светофоры. Парад прошёл, а помощник остался.',
    },
  },
  {
    sub: 'snow',
    brief: {
      en: 'The snow service asked for green lights for its ploughs. The winter is taking its time, and the page is waiting.',
      ru: 'Снегоуборщики попросили зелёный для своих машин. Зима не торопится, а страница уже ждёт.',
    },
  },
  {
    sub: 'bus',
    brief: {
      en: 'The bus drivers wanted priority and got a small service for it. Nobody has asked who else may use it.',
      ru: 'Водители автобусов хотели приоритет и получили маленький сервис. Кто ещё сможет им пользоваться, никто не спросил.',
    },
  },
  {
    sub: 'film',
    brief: {
      en: 'A film crew is shooting a chase and has been lent the lights for a week. Its assistant has set up the page.',
      ru: 'Киношники снимают погоню, и им на неделю одолжили светофоры. Страницу настроил ассистент режиссёра.',
    },
  },
  {
    sub: 'school',
    brief: {
      en: 'The school crossing got a button for the teacher on duty. The button turned out to reach every light in town.',
      ru: 'Для перехода у школы дежурному учителю сделали кнопку. Оказалось, что она достаёт до любого светофора в городе.',
    },
  },
  {
    sub: 'lab',
    brief: {
      en: 'Students are testing smart lights on a real town. The professor has promised that the test bench is closed to strangers.',
      ru: 'Студенты испытывают умные светофоры на настоящем городе. Профессор обещал, что стенд закрыт от чужих.',
    },
  },
];

/** The shortest way between two gates if every street had a length of its own today. */
function way(map: CityMap, d: Dice, from: string, to: string): string[] | null {
  const cost = new Map<string, number>([[from, 0]]);
  const back = new Map<string, string>();
  const length = new Map([...map.lanes.values()].map((l) => [l.key, l.len * d.int(4, 20)]));
  const open = new Set([from]);
  while (open.size) {
    const at = [...open].reduce((a, b) => (cost.get(b)! < cost.get(a)! ? b : a));
    open.delete(at);
    if (at === to) {
      const out = [to];
      while (out[0] !== from) out.unshift(back.get(out[0])!);
      return out;
    }
    for (const lane of map.lanesFrom.get(at)!) {
      // Gates are ends, not crossings.
      if (map.nodes.get(lane.to)!.gate && lane.to !== to) continue;
      const total = cost.get(at)! + length.get(lane.key)!;
      if (total >= (cost.get(lane.to) ?? Infinity)) continue;
      cost.set(lane.to, total);
      back.set(lane.to, at);
      open.add(lane.to);
    }
  }
  return null;
}

/** Not too short, not too long, with a corner or two and room for both buildings. */
function findRoute(site: Site, d: Dice, from: Place, to: Place): string[] {
  for (let i = 0; i < 400; i++) {
    const [a, b] = d.shuffle(site.map.gates.map((g) => g.id));
    const route = way(site.map, d, a, b);
    if (!route || route.length < 8 || route.length > 11) continue;
    const lanes = site.map.routeLanes(route);
    const corners = lanes.filter((l, k) => k && l.axis !== lanes[k - 1].axis).length;
    if (corners < 2 || corners > 5) continue;
    try {
      plots(site, { route, from, to } as Mission);
      return route;
    } catch {
      /* no room there, look elsewhere */
    }
  }
  throw new Error(`no route in ${site.id}`);
}

const made = new Map<number, Mission>();

/** The mission of a day. The same day gives the same one in every browser and on the server. */
export function shiftOf(day: number): Mission {
  let m = made.get(day);
  if (!m) made.set(day, (m = make(day)));
  return m;
}

function make(day: number): Mission {
  const d = new Dice(day);
  const city = TOWNS[deal(day, TOWNS.length, 5)];
  const hole = holes[deal(day, holes.length, 31)];
  const owner = OWNERS[deal(day, OWNERS.length, 77)];
  const site: Site = { id: city.id, name: city.name, map: city.map, look: { ...city.look, light: d.pick(['day', 'dusk', 'night'] as const) } };
  const [from, to] = d.shuffle(PLACES).map(([kind, name]): Place => ({ kind, name }));
  const route = findRoute(site, d, from, to);
  const host = `${owner.sub}.${city.id}.test`;
  const base = `http://${host}`;
  const { area, pages, hint } = door(d, base);
  const first = city.map.routeNeeds(route)[0];
  const { page, start, hints } = hole.build({ d, url: base + area, area, id: first.id, axis: first.axis });
  const date = dateOf(day);
  const service = text(200, [signOf(area), ...page].join('\n'));
  return {
    id: dayId(day),
    day,
    title: { en: `The shift of ${date.en}`, ru: `Смена за ${date.ru}` },
    weakness: hole.weakness,
    brief: owner.brief,
    known: [
      { en: `The site: {{${base}/}}`, ru: `Сайт: {{${base}/}}` },
      { en: 'Somewhere on it is a service page that explains itself', ru: 'Где-то на нём есть служебная страница, и она сама всё о себе расскажет' },
    ],
    hints: [hint, ...hints],
    site,
    route,
    from,
    to,
    seed: d.int(1, 9999),
    lesson: hole.lesson,
    fix: { ask: hole.ask, options: d.shuffle(hole.options) },
    create: () => {
      const handle = start();
      return {
        hosts: {
          [host]: (req: Req, ctx) => {
            if (Object.hasOwn(pages, req.path)) return pages[req.path];
            const path = req.path.replace(/\/$/, '');
            if (path === area) return service;
            return (path.startsWith(`${area}/`) && handle(req, path.slice(area.length), ctx)) || notFound();
          },
        },
      };
    },
  };
}
