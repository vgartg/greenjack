import { veresk } from '../cities/veresk';
import { json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, denied, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const API = 'http://control.veresk.test';
const WIKI = 'http://wiki.veresk.test';
/** `here` is missing for machines: they are not on the staff list. */
const KEYS: Record<string, { name: string; here?: boolean; reads?: boolean }> = {
  'hugo-12': { name: 'hugo', here: false },
  'rita-03': { name: 'rita', here: false },
  'anton-21': { name: 'anton', here: true },
  'field-07': { name: 'field.crew', here: true },
  'board-01': { name: 'bus-board', reads: true },
};

const anton = visitor('10.0.4.19', UA.desk, 'anton');
const field = visitor('198.51.100.24', 'RoadCrew/3.4 (tablet)', 'field');
const board = visitor('10.0.6.2', UA.board, 'board');
const thief = visitor('192.0.2.5', UA.desk, 'thief');

const route = ['S5', 'M-34', 'M-33', 'M-26', 'M-19', 'M-18', 'M-17', 'M-16', 'M-15', 'M-08', 'W1'];
const turn = (s: Stage, who: Visitor, key: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'PUT', `${API}/signals/${id}`, { headers: auth(key), body: JSON.stringify({ phase }), tag });
const read = (s: Stage, who: Visitor, id: string, key: string) => s.send(who, 'GET', `${API}/signals/${id}`, { headers: auth(key) });
const raid = (ip: string, key: string) => (s: Stage) => (id: string, axis: string) => void turn(s, { ...thief, ip }, key, id, axis);

export const farewell: Mission = {
  id: 'farewell',
  title: { en: 'Worked there until lunch', ru: 'До обеда там работал' },
  weakness: { name: { en: 'Access is not withdrawn when somebody leaves', ru: 'Доступ не отзывают, когда человек уходит' }, cwe: 613 },
  brief: {
    en: 'Hugo was dismissed at lunch on Monday and handed in the badge, the mug and the umbrella. At twenty past two that night Hugo’s key switched nine lights. Everybody is sure it was revenge. Hugo was at a birthday party, with forty witnesses and a cake.',
    ru: 'Гуго уволили в понедельник в обед. Пропуск, кружку и зонт вернули по описи. В двадцать минут третьего той же ночью ключ Гуго переключил девять светофоров. Все уверены, что это месть. Но в это время Гуго был на дне рождения, есть сорок свидетелей и торт.',
  },
  known: [
    { en: 'Signals: what was switched and by whom', ru: 'Светофоры: что переключали и кто' },
    { en: 'Staff: the nightly check of the staff list against the keys', ru: 'Кадры: ночная сверка списка сотрудников с ключами' },
    { en: 'Web server: the control page and the staff wiki', ru: 'Веб-сервер: пульт и внутренняя вики' },
  ],
  hints: [
    {
      en: 'The name in the signal log tells you enough: {{by hugo}}.',
      ru: 'В журнале светофоров хватит имени: {{by hugo}}.',
      done: found(1),
    },
    {
      en: 'The staff office knew since noon. Filter by {{left}} and read to the end of the line.',
      ru: 'Отдел кадров знал об этом с полудня. Отфильтруй по {{left}} и дочитай строку до конца.',
      done: found(2),
    },
    {
      en: 'Where do keys lie about? Look who read the wiki from outside: {{/wiki -10.0.}}',
      ru: 'Где обычно валяются ключи? Посмотри, кто читал вики снаружи: {{/wiki -10.0.}}',
      done: found(3),
    },
    {
      en: 'Hugo is not the only one who has left. So ask the staff list at every request. But the boards at the bus stops have keys too, and nobody has ever employed them.',
      ru: 'Гуго не единственный, кто ушёл. Поэтому сверяйся со списком при каждом запросе. Но ключи есть и у табло на остановках, а их на работу никто не принимал.',
      done: shut,
    },
  ],
  site: nightOf(veresk),
  route,
  from: { kind: 'hotel', name: { en: 'Party hall', ru: 'Банкетный зал' } },
  to: { kind: 'depot', name: { en: 'Tram depot', ru: 'Трамвайное депо' } },
  seed: 11,
  lesson: {
    en: 'A badge is handed in, a key is not: it goes on working until somebody withdraws it. That must not depend on anybody remembering. Tie every key to a person and look at every request whether that person still works here. Keys of machines need an owner and a list of their own. And a key that has been written on a wiki page is no longer a secret.',
    ru: 'Пропуск сдают, а ключ нет: он работает, пока его не отзовут. И это не должно зависеть от чьей-то памяти. Привяжи каждый ключ к человеку и при каждом запросе смотри, работает ли он ещё здесь. Ключам машин нужны свой хозяин и свой список. А ключ, записанный на странице вики, уже не секрет.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'staff', name: { en: 'Staff', ru: 'Кадры' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which light was the first to obey Hugo’s key?', ru: 'Какой светофор первым послушался ключа Гуго?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'Hugo’s key, but not the first light.', ru: 'Ключ тот, но светофор уже не первый.' },
          '*': { en: 'Somebody who still works here.', ru: 'Это тот, кто здесь ещё работает.' },
        },
        told: { en: 'the key worked fourteen hours after the dismissal', ru: 'ключ работал спустя четырнадцать часов после увольнения' },
      },
      {
        ask: { en: 'Which line says that this should not have been possible?', ru: 'Какая строка говорит, что так быть не должно?' },
        log: 'staff',
        right: ['hugo'],
        wrong: {
          rita: { en: 'The same trouble with somebody else: remember this one for the patch.', ru: 'Та же беда, но с другим человеком. Запомни его, пригодится для заплатки.' },
          '*': { en: 'Employed, and the key works. All in order.', ru: 'Работает, и ключ работает. Всё в порядке.' },
        },
        told: { en: 'status=left, key=active, every ten minutes', ru: 'status=left, key=active, и так каждые десять минут' },
      },
      {
        ask: { en: 'Then who had the key? Find where it was read.', ru: 'У кого же был ключ? Найди, где его прочитали.' },
        log: 'access',
        right: ['hello'],
        wrong: {
          browse: { en: 'The same stranger, but on this page there is no key.', ru: 'Посторонний тот же, но на этой странице ключа нет.' },
          first: { en: 'Here the key is used. Where does it come from?', ru: 'Здесь ключом уже пользуются. А откуда он?' },
          more: { en: 'Here the key is used. Where does it come from?', ru: 'Здесь ключом уже пользуются. А откуда он?' },
          field: { en: 'The road crew with its tablet. They work outside.', ru: 'Это дорожники с планшетом, они работают на улице.' },
          '*': { en: 'Read from the inner network, that is allowed.', ru: 'Это свои, из внутренней сети. Им можно.' },
        },
        told: { en: 'the page “handover from Hugo” was open to everybody', ru: 'страница «дела от Гуго» была открыта всем' },
      },
    ],
    file: 'control.js',
    code: [
      `app.use((req, res, next) => {
  const key = keys[token(req)]
  if (!key) return res.status(401).end()`,
      {
        id: 'who',
        variants: [
          { code: '  // a key is a key', why: { en: 'Whoever has the key gets in, employed or not.', ru: 'У кого ключ, тот и войдёт, работает он здесь или нет.' } },
          {
            code: "  if (key.name === 'hugo') return res.status(403).end()",
            why: { en: 'Hugo is out. Rita, who left in spring, is still in.', ru: 'Гуго закрыли. Рита, которая ушла весной, всё ещё внутри.' },
          },
          {
            code: "  if (!req.ip.startsWith('10.0.')) return res.status(403).end()",
            why: { en: 'Nobody gets in from outside. The road crew is always outside.', ru: 'Снаружи никто не войдёт. А дорожники всегда снаружи.' },
          },
          {
            code: '  if (!staff[key.name]?.active) return res.status(403).end()',
            why: { en: 'The leavers are out, and so are the bus boards: they are on no staff list.', ru: 'Ушедших закрыли, но и табло на остановках тоже: в списке сотрудников их нет.' },
          },
          {
            code: `  if (key.person && !staff[key.name]?.active)
    return res.status(403).end()`,
            why: { en: 'People are looked up in the staff list at every request, machines are not people.', ru: 'Людей сверяют со списком при каждом запросе, а машины не люди.' },
          },
        ],
      },
      `  req.user = key
  next()
})`,
    ],
    check: {
      kind: 'back',
      text: {
        en: 'The stranger has copied the whole page, and there was more than one name on it. He does not know that the page has been found, so he will come back tonight for another ride.',
        ru: 'Посторонний переписал всю страницу, а имён на ней было несколько. Что страницу нашли, он не знает и этой ночью приедет ещё раз.',
      },
    },
    waves: [
      { name: { en: 'Hugo’s key', ru: 'Ключ Гуго' }, run: raid('192.0.2.5', 'hugo-12') },
      { name: { en: 'Hugo’s key from another address', ru: 'Ключ Гуго с другого адреса' }, run: raid('192.0.2.61', 'hugo-12') },
      { name: { en: 'The key of Rita, who left in spring', ru: 'Ключ Риты, которая ушла весной' }, run: raid('192.0.2.5', 'rita-03') },
    ],
    guests: [
      {
        name: { en: 'Anton switches M-20 from the desk', ru: 'Антон переключает M-20 из диспетчерской' },
        works: (s) => turn(s, anton, 'anton-21', 'M-20', 'NS').status === 200,
        broken: { en: 'the desk cannot work', ru: 'диспетчерская не может работать' },
      },
      {
        name: { en: 'The road crew switches M-31 from its tablet', ru: 'Дорожники переключают M-31 с планшета' },
        works: (s) => turn(s, field, 'field-07', 'M-31', 'EW').status === 200,
        broken: { en: 'the crew stands in the street and cannot work', ru: 'бригада стоит на улице и не может работать' },
      },
      {
        name: { en: 'The board at the bus stop asks for M-15', ru: 'Табло на остановке спрашивает про M-15' },
        works: (s) => read(s, board, 'M-15', 'board-01').status === 200,
        broken: { en: 'all the boards at the stops are dark', ru: 'все табло на остановках погасли' },
      },
    ],
    hosts: (patch, s) => ({
      'control.veresk.test': logged(s, 'access', (req, ctx) => {
        const key = Object.hasOwn(KEYS, tokenOf(req)) ? KEYS[tokenOf(req)] : null;
        if (!key) return need('a key');
        const how = patch.who ?? 0;
        if (how === 1 && key.name === 'hugo') return denied('left');
        if (how === 2 && !req.ip.startsWith('10.0.')) return denied('not from outside');
        if (how === 3 && !key.here) return denied('not on the list');
        if (how === 4 && key.here === false) return denied('not on the list');
        const id = /^\/signals\/(M-\d\d)$/.exec(req.path)?.[1];
        if (!id) return notFound();
        if (req.method !== 'PUT') return json(200, { signal: id, phase: 'auto' });
        if (key.reads) return denied('read only');
        return turnLight(s, ctx, key.name, id, form(req).phase);
      }),
      'wiki.veresk.test': logged(s, 'access', (req) => text(200, `page ${req.path}`)),
    }),
    evening(s) {
      s.every('01:22:00', '02:45:00', 190, (i) => turn(s, anton, 'anton-21', s.pick(s.ids), axisOf(i)));
      s.every('01:26:00', '02:45:00', 420, (i) => turn(s, field, 'field-07', 'M-31', axisOf(i)));
      s.every('01:21:30', '02:45:00', 240, () => read(s, board, s.pick(s.ids), 'board-01'));
      s.every('01:20:00', '02:45:00', 600, () => {
        for (const [name, status, since, tag] of [['anton', 'here', '2024', 'here'], ['field.crew', 'here', '2021', 'here'], ['hugo', 'left', 'today 12:40', 'hugo'], ['rita', 'left', 'spring', 'rita']])
          s.as(tag, () => s.log('staff', `user=${name} status=${status} key=active`, `${status} since ${since}`));
      }, 0);
      const pages = ['coffee', 'night-shift', 'phones', 'handover-hugo', 'holidays'];
      s.every('01:23:00', '02:45:00', 260, () => s.send(visitor(`10.0.4.${20 + Math.floor(s.rnd() * 20)}`, UA.desk, 'wiki'), 'GET', `${WIKI}/wiki/${s.pick(pages)}`));
      s.at('01:38:15', () => s.send(thief, 'GET', `${WIKI}/wiki/phones`, { tag: 'browse' }));
      s.at('01:39:02', () => s.send(thief, 'GET', `${WIKI}/wiki/coffee`, { tag: 'browse' }));
      s.at('01:40:48', () => s.send(thief, 'GET', `${WIKI}/wiki/handover-hugo`, { tag: 'hello' }));
      route.slice(1, -1).forEach((id, k) => s.at(`02:20:${String(3 + k * 5).padStart(2, '0')}`, () => turn(s, thief, 'hugo-12', id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
