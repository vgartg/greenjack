import { gromada } from '../cities/gromada';
import { cookies, json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { axisOf, denied, found, form, need, nightOf, shut, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const APP = 'http://app.gromada.test';
const OPERATORS = ['ash', 'mirel'];

interface Settings {
  theme?: string;
  font?: string;
  map?: Record<string, unknown>;
}

const ash = visitor('10.0.4.41', UA.desk, 'ash');
const stander = visitor('198.51.100.11', UA.phone, 'citizen');
const thief = visitor('192.0.2.99', UA.script, 'thief');

const route = ['N0', 'M-01', 'M-08', 'M-09', 'M-10', 'M-17', 'M-24', 'M-31', 'M-30', 'M-29', 'S0'];
const as = (name: string) => ({ cookie: `user=${name}` });
const save = (s: Stage, who: Visitor, name: string, body: object | string, path = '/settings', tag?: string) =>
  s.send(who, 'PUT', `${APP}${path}`, { headers: as(name), body: typeof body === 'string' ? body : JSON.stringify(body), tag });
const turn = (s: Stage, who: Visitor, name: string, id: string, phase: string, tag?: string) => s.send(who, 'POST', `${APP}/phase`, { headers: as(name), body: JSON.stringify({ signal: id, phase }), tag });
const look = (s: Stage, who: Visitor, name: string, tag?: string) => s.send(who, 'GET', `${APP}/map`, { headers: as(name), tag });

const PROTO = (what: string) => `{"__proto__":${what}}`;
const CTOR = (what: string) => `{"constructor":{"prototype":${what}}}`;
const raid = (ip: string, body: string, path?: string) => (s: Stage) => {
  const who = { ...thief, ip };
  save(s, who, 'guest-8', body, path);
  return (id: string, axis: string) => void turn(s, who, 'guest-8', id, axis);
};

export const everybody: Mission = {
  id: 'everybody',
  title: { en: 'Nine minutes of equality', ru: 'Девять минут равенства' },
  weakness: { name: { en: 'Prototype pollution', ru: 'Загрязнение прототипа (prototype pollution)' }, cwe: 1321 },
  brief: {
    en: 'In the app of Gromada anybody may press “green, please”. For citizens it is a wish and is refused politely. On Tuesday, for nine minutes, it was an order. Passers-by, a pensioner and somebody who stands in queues for money switched lights all over the town, and an orange car drove through the middle of it. Seven people have been summoned. Nobody had given any of them any rights.',
    ru: 'В приложении Громады каждый может нажать «зелёный, пожалуйста». Для горожан это просьба, и на неё вежливо отказывают. В ночь на вторник она девять минут была приказом. Светофоры по всему городу переключали прохожие, пенсионер и человек, который стоит в очередях за деньги, а посреди всего этого проехала оранжевая машина. Повестки получили семеро. Прав никому из них никто не давал.',
  },
  known: [
    { en: 'Only ash and mirel are operators. In the app, a refused wish is a 403', ru: 'Операторы только ash и mirel. Отказ на просьбу в приложении — это 403' },
    { en: 'The app log says who has saved settings and when the app was started. It starts afresh every half hour', ru: 'Журнал приложения говорит, кто сохранил настройки и когда приложение запустилось. Каждые полчаса оно запускается заново' },
    { en: 'Settings may contain other settings: {"map": {"zoom": 3, "labels": true}}. The two are saved by different screens', ru: 'Настройки могут лежать внутри других: {"map": {"zoom": 3, "labels": true}}. Сохраняют их разные экраны' },
    { en: '/import takes old settings and uses somebody else’s library with the same fault. A new version is due on Monday, until then it stays', ru: '/import принимает старые настройки и пользуется чужой библиотекой с той же ошибкой. Новая версия будет в понедельник, до тех пор трогать её нельзя' },
  ],
  hints: [
    { en: 'Two names are allowed in the signal log. Take both away.', ru: 'В журнале светофоров могут быть только два имени. Убери оба.', done: found(1) },
    { en: 'Nobody’s rights were changed. But shortly before, somebody saved settings with a word in them that is no setting.', ru: 'Права никому не меняли. Но незадолго до этого кто-то сохранил настройки со словом, которое вовсе не настройка.', done: found(2) },
    { en: 'It stopped as suddenly as it had begun. What empties the memory of a program?', ru: 'Кончилось всё так же внезапно, как началось. Что очищает память программы?', done: found(3) },
    { en: 'The same hand has saved such a word once before, with something harmless behind it.', ru: 'Та же рука уже сохраняла такое слово раньше, только за ним стояло что-то безобидное.', done: found(4) },
    { en: 'The harmless thing was a colour. Who got to see it without having asked for it?', ru: 'Безобидным был цвет. Кто первым увидел его, хотя не просил?', done: found(5) },
    {
      en: 'All objects share one ancestor, and what is written on the ancestor is found on everybody. There are two roads to it, and the merge has to know both, without losing new settings or nested ones. The library stays until Monday, so the check of rights must also hold when the ancestor is already spoiled: ask for what the user has of their own.',
      ru: 'У всех объектов один предок, и что написано на нём, найдётся у каждого. Дорог к нему две, и слияние должно знать обе, не теряя ни новых настроек, ни вложенных. Библиотека останется до понедельника, поэтому проверка прав должна выдержать и тогда, когда предок уже испорчен: спрашивай о том, что у пользователя своё.',
      done: shut,
    },
  ],
  site: nightOf(gromada),
  route,
  from: { kind: 'garage', name: { en: 'Deep garage', ru: 'Подземный гараж' } },
  to: { kind: 'warehouse', name: { en: 'Parcel centre', ru: 'Центр посылок' } },
  seed: 11,
  lesson: {
    en: 'In JavaScript an object that lacks a field asks its prototype, and nearly all objects share one. A merge that copies every key it is given also copies __proto__ and constructor.prototype, and then a field appears on everybody at once, until the program is started again. Leave these keys out when merging. And where rights are at stake, ask whether the field is the user’s own: then a spoiled prototype in some library decides nothing.',
    ru: 'В JavaScript объект, у которого нет поля, спрашивает свой прототип, а он почти у всех общий. Слияние, которое копирует любой присланный ключ, скопирует и __proto__, и constructor.prototype. Тогда поле появляется сразу у всех, пока программу не запустят заново. При слиянии такие ключи пропускай. А там, где речь о правах, спрашивай, своё ли это поле у пользователя: тогда испорченный прототип в чужой библиотеке ничего не решает.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 4,
    logs: [
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
      { id: 'app', name: { en: 'App', ru: 'Приложение' } },
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched by somebody who is no operator?', ru: 'Какой светофор первым переключил тот, кто не оператор?' },
        log: 'signals',
        right: ['windfall-0'],
        wrong: {
          windfall: { en: 'No operator, right, but not the first one.', ru: 'Верно, не оператор, но это не первый.' },
          first: { en: 'This is the one with the plan. Somebody had been lucky before.', ru: 'Это тот, кто всё затеял. Но кому-то повезло ещё раньше.' },
          more: { en: 'This is the one with the plan. Somebody had been lucky before.', ru: 'Это тот, кто всё затеял. Но кому-то повезло ещё раньше.' },
          '*': { en: 'An operator at work.', ru: 'Это оператор за работой.' },
        },
        told: { en: 'a citizen pressed “green, please”, and it turned green', ru: 'горожанин нажал «зелёный, пожалуйста», и стал зелёный' },
      },
      {
        ask: { en: 'What turned the wishes into orders? Show the line.', ru: 'Что превратило просьбы в приказы? Покажи строку.' },
        log: 'app',
        right: ['poison'],
        wrong: {
          trial: { en: 'The right idea and the right hand, but this one only changed a colour.', ru: 'Мысль верная, и рука та же, но здесь поменяли только цвет.' },
          start: { en: 'The app starts, as every half hour. That gives nobody any rights.', ru: 'Приложение запускается, как и каждые полчаса. Прав это никому не даёт.' },
          restart: { en: 'This ended it. What began it?', ru: 'Этим всё кончилось. А с чего началось?' },
          '*': { en: 'Ordinary settings of an ordinary citizen.', ru: 'Обычные настройки обычного горожанина.' },
        },
        told: { en: 'a setting called __proto__ was saved, and everybody inherited it', ru: 'сохранили настройку __proto__, и её унаследовали все' },
      },
      {
        ask: { en: 'And what ended it?', ru: 'А что это закончило?' },
        log: 'app',
        right: ['restart'],
        wrong: {
          start: { en: 'Right thing, wrong time.', ru: 'То самое, но не в то время.' },
          poison: { en: 'This began it.', ru: 'С этого всё началось.' },
          '*': { en: 'Settings of a citizen. Nothing ends with that.', ru: 'Настройки горожанина. От этого ничего не кончается.' },
        },
        told: { en: 'the app started afresh and forgot everything', ru: 'приложение запустилось заново и всё забыло' },
      },
      {
        ask: { en: 'When did he rehearse it?', ru: 'Когда он это репетировал?' },
        log: 'app',
        right: ['trial'],
        wrong: {
          poison: { en: 'This is the performance, not the rehearsal.', ru: 'Это уже премьера, а не репетиция.' },
          start: { en: 'The app starts, as every half hour.', ru: 'Приложение запускается, как и каждые полчаса.' },
          restart: { en: 'The app starts, as every half hour.', ru: 'Приложение запускается, как и каждые полчаса.' },
          '*': { en: 'These are real settings. Unfold the line.', ru: 'Это настоящие настройки. Разверни строку.' },
        },
        told: { en: 'forty minutes before, with a harmless colour', ru: 'за сорок минут до этого, на безобидном цвете' },
      },
      {
        ask: { en: 'Who was the first to notice the rehearsal without knowing it?', ru: 'Кто первым увидел эту репетицию, сам того не зная?' },
        log: 'access',
        right: ['dark-0'],
        wrong: {
          dark: { en: 'The map is dark here too, but somebody saw it earlier.', ru: 'Карта тут тоже тёмная, но кто-то увидел это раньше.' },
          own: { en: 'Dark, but this citizen likes it dark and has chosen it.', ru: 'Тёмная, но этот горожанин сам её такой выбрал.' },
          '*': { en: 'Unfold the line: the map looks as usual.', ru: 'Разверни строку: карта выглядит как обычно.' },
        },
        told: { en: 'somebody’s map went dark, and they thought it was the lamp', ru: 'у кого-то потемнела карта, и человек решил, что перегорела лампа' },
      },
    ],
    file: 'settings.js, phase.js',
    code: [
      `function merge(to, from) {
  for (const key of Object.keys(from)) {`,
      {
        id: 'merge',
        variants: [
          { code: '    // every key is welcome', why: { en: '__proto__ is a key as well, and behind it stands the ancestor of all objects.', ru: '__proto__ — тоже ключ, а за ним стоит предок всех объектов.' } },
          { code: "    if (key === '__proto__') continue", why: { en: 'One road is closed. constructor.prototype leads to the same place.', ru: 'Одну дорогу закрыли. constructor.prototype ведёт туда же.' } },
          { code: '    if (!Object.hasOwn(to, key)) continue', why: { en: 'Nobody gets to the ancestor, but a citizen who sets the font for the first time gets nowhere either.', ru: 'До предка не добраться, но и горожанин, который впервые меняет шрифт, ничего не добьётся.' } },
          { code: "    if (['__proto__', 'constructor', 'prototype'].includes(key)) continue", why: { en: 'Both roads are closed, and every real setting is saved.', ru: 'Закрыты обе дороги, а настоящие настройки сохраняются.' } },
          { code: '    if (isObject(from[key])) { to[key] = { ...from[key] }; continue }', why: { en: 'Nothing is merged any deeper, so the ancestor is safe. But whoever changes the zoom loses the labels.', ru: 'Вглубь больше не сливают, предок цел. Но кто меняет масштаб, теряет подписи.' } },
        ],
      },
      `    if (isObject(from[key]) && to[key]) merge(to[key], from[key])
    else to[key] = from[key]
  }
}

app.post('/phase', (req, res) => {
  const user = users.get(req.user) // { name } or { name, operator: true }`,
      {
        id: 'right',
        variants: [
          { code: '  if (!user.operator) return res.status(403).end()', why: { en: 'If the user has no such field, the ancestor is asked.', ru: 'Если у пользователя такого поля нет, спрашивают предка.' } },
          { code: '  if (user.operator !== true) return res.status(403).end()', why: { en: 'The ancestor says true, exactly as required.', ru: 'Предок отвечает true, ровно как требуется.' } },
          { code: "  if (!('operator' in user)) return res.status(403).end()", why: { en: '“in” looks at the ancestors too.', ru: '«in» тоже заглядывает к предкам.' } },
          { code: "  if (!Object.hasOwn(user, 'operator')) return res.status(403).end()", why: { en: 'Only what belongs to the user counts. What the ancestor says does not matter.', ru: 'Считается только то, что есть у самого пользователя. Что говорит предок, неважно.' } },
          { code: "  if (req.user !== 'ash') return res.status(403).end()", why: { en: 'Safe as a rock. And Mirel has the morning shift.', ru: 'Надёжно как скала. А утреннюю смену ведёт Мирель.' } },
        ],
      },
      `  lights.set(req.body.signal, req.body.phase)
  res.end()
})`,
    ],
    check: {
      kind: 'drill',
      text: {
        en: 'For this one the towns have put their testers together, and the seven who were summoned have asked to take part. They will press “green, please” all night and would like to be refused.',
        ru: 'Ради этого дела города собрали своих проверяющих вместе, а семеро с повестками попросились помогать. Они будут всю ночь нажимать «зелёный, пожалуйста» и очень надеются на отказ.',
      },
    },
    waves: [
      { name: { en: 'Operators by way of __proto__', ru: 'Все операторы через __proto__' }, run: raid('192.0.2.99', PROTO('{"operator":true}')) },
      { name: { en: 'Operators by way of constructor.prototype', ru: 'Все операторы через constructor.prototype' }, run: raid('192.0.2.98', CTOR('{"operator":true}')) },
      { name: { en: 'Operators by way of the old library', ru: 'Все операторы через старую библиотеку' }, run: raid('192.0.2.97', PROTO('{"operator":true}'), '/import') },
      {
        name: { en: 'A dark map for the whole town, saved as a setting', ru: 'Тёмная карта всему городу через настройки' },
        run: (s) =>
          [PROTO, CTOR].some((way) => {
            save(s, thief, 'guest-8', way('{"theme":"dark"}'));
            return look(s, stander, 'queue-1').body.includes('dark');
          }),
      },
    ],
    guests: [
      {
        name: { en: 'Mirel switches M-20 on the morning shift', ru: 'Мирель переключает M-20 в утреннюю смену' },
        works: (s) => turn(s, { ...ash, ip: '10.0.4.42' }, 'mirel', 'M-20', 'NS').status === 200,
        broken: { en: 'an operator is taken for a citizen', ru: 'оператора принимают за горожанина' },
      },
      {
        name: { en: 'A citizen sets a large font for the first time', ru: 'Горожанин впервые ставит крупный шрифт' },
        works: (s) => {
          save(s, stander, 'queue-1', { font: 'large' });
          return look(s, stander, 'queue-1').body.includes('large');
        },
        broken: { en: 'the font stays small', ru: 'шрифт остаётся мелким' },
      },
      {
        name: { en: 'A citizen changes the zoom and keeps the labels', ru: 'Горожанин меняет масштаб, а подписи остаются' },
        works: (s) => {
          save(s, stander, 'anna', { map: { zoom: 5 } });
          return /zoom 5, labels/.test(look(s, stander, 'anna').body);
        },
        broken: { en: 'the labels are gone from the map', ru: 'подписи с карты пропали' },
      },
    ],
    hosts: (patch, s) => {
      // A stand-in for the common ancestor: the real one is none of our business.
      let ancestor: Record<string, unknown> = {};
      const saved = new Map<string, Settings>([
        ['anna', { map: { zoom: 3, labels: true } }],
        ['owl', { theme: 'dark' }],
      ]);
      const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
      const merge = (to: Record<string, unknown>, from: Record<string, unknown>, how: number) => {
        for (const [key, value] of Object.entries(from)) {
          if (how === 1 && key === '__proto__') continue;
          if (how === 2 && !Object.hasOwn(to, key)) continue;
          if (how === 3 && ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
          if (how === 4 && isObject(value)) {
            to[key] = { ...value };
            continue;
          }
          const up = key === '__proto__' ? value : key === 'constructor' && isObject(value) ? value.prototype : null;
          if (isObject(up)) Object.assign(ancestor, up);
          else if (isObject(value) && isObject(to[key])) merge(to[key] as Record<string, unknown>, value, how);
          else to[key] = value;
        }
      };
      return {
        'app.gromada.test': logged(
          s,
          'access',
          (req, ctx) => {
            const name = cookies(req).user ?? '';
            if (!name) return need('a name');
            const mine = saved.get(name) ?? {};
            if (req.path === '/start' && req.ip === '127.0.0.1') {
              ancestor = {};
              s.log('app', 'started, memory empty', 'every half hour');
              return json(200, { ok: true });
            }
            if (req.path === '/settings' || req.path === '/import') {
              let body: Record<string, unknown>;
              try {
                body = JSON.parse(req.body);
              } catch {
                return json(400, { error: 'not json' });
              }
              const own = structuredClone(mine) as Record<string, unknown>;
              merge(own, body, req.path === '/import' ? 0 : (patch.merge ?? 0));
              saved.set(name, own);
              s.log('app', `${req.path === '/import' ? 'imported' : 'saved'} settings of ${name}, ${req.body.length} bytes`, req.body);
              return json(200, { ok: true });
            }
            if (req.path === '/map') {
              const map = mine.map ? `, zoom ${mine.map.zoom}${mine.map.labels ? ', labels' : ''}` : '';
              return text(200, `map ${mine.theme ?? ancestor.theme ?? 'light'}, font ${mine.font ?? 'small'}${map}`);
            }
            if (req.path !== '/phase') return notFound();
            const own = OPERATORS.includes(name);
            const how = patch.right ?? 0;
            const may = how === 4 ? name === 'ash' : how === 3 ? own : own || (how === 1 ? ancestor.operator === true : how === 2 ? 'operator' in ancestor : !!ancestor.operator);
            if (!may) return denied('noted, thank you');
            return turnLight(s, ctx, name, form(req).signal, form(req).phase);
          },
          (req) => `${cookies(req).user ?? '-'} `,
        ),
      };
    },
    evening(s) {
      const clockwork = visitor('127.0.0.1', 'cron', 'start');
      const start = (time: string, tag = 'start') => s.at(time, () => s.send(clockwork, 'GET', `${APP}/start`, { headers: as('system'), tag }));
      start('01:20:00');
      start('01:50:00');
      start('02:20:00', 'restart');
      const citizens: [string, string][] = [['queue-1', '11'], ['anna', '23'], ['owl', '37'], ['old.pim', '48'], ['kestrel', '52'], ['tuba', '66'], ['mr.zet', '79']];
      const person = (i: number, tag: string) => visitor(`198.51.100.${citizens[i][1]}`, i % 2 ? UA.desk : UA.phone, tag);
      s.every('01:21:00', '02:45:00', 200, (i) => turn(s, { ...ash, ip: i % 2 ? '10.0.4.42' : ash.ip }, OPERATORS[i % 2], s.pick(s.ids), axisOf(i)));
      let lucky = 0;
      const poisoned = () => s.now >= 7860 && s.now < 8400;
      s.every('01:22:00', '02:45:00', 75, (i) => {
        const k = Math.floor(s.rnd() * citizens.length);
        const tag = poisoned() ? (lucky++ ? 'windfall' : 'windfall-0') : 'wish';
        turn(s, person(k, tag), citizens[k][0], s.pick(s.ids), axisOf(i), tag);
      });
      let dim = 0;
      s.every('01:21:30', '02:45:00', 85, () => {
        const k = Math.floor(s.rnd() * citizens.length);
        const name = citizens[k][0];
        const tag = name === 'owl' ? 'own' : s.now >= 5490 && s.now < 6600 ? (dim++ ? 'dark' : 'dark-0') : 'citizen';
        look(s, person(k, tag), name, tag);
      });
      const habits = [{ font: 'large' }, { map: { zoom: 4 } }, { theme: 'light' }, { map: { labels: true } }, { font: 'small' }];
      s.every('01:23:20', '02:45:00', 380, (i) => {
        const k = [1, 3, 4, 5, 6][i % 5];
        // Those who have chosen a colour themselves would spoil the evidence.
        const wish = habits[i % habits.length];
        save(s, person(k, 'citizen'), citizens[k][0], 'theme' in wish ? { font: 'medium' } : wish);
      });
      s.at('01:31:30', () => save(s, thief, 'guest-8', PROTO('{"theme":"dark"}'), '/settings', 'trial'));
      s.at('02:11:00', () => save(s, thief, 'guest-8', PROTO('{"operator":true}'), '/settings', 'poison'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:15:${String(2 + k * 6).padStart(2, '0')}`, () => turn(s, thief, 'guest-8', id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
