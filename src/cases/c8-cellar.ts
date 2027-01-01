import { kremen } from '../cities/kremen';
import { json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const ARCHIVE = 'http://archive.kremen.test';
const PANEL = 'http://panel.kremen.test';
const FILES: Record<string, string> = {
  '/srv/maps/mine-1.pdf': '%PDF gallery one',
  '/srv/maps/mine-2.pdf': '%PDF gallery two',
  '/srv/maps/town.pdf': '%PDF streets and squares',
  '/srv/maps/old/Cellar plan 1911.pdf': '%PDF cellars, drawn by hand',
};
const LEAKED = 'ore-77';

/** What the disk makes of a path. */
function resolve(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return `/${out.join('/')}`;
}
const decoded = (x: string) => {
  try {
    return decodeURIComponent(x);
  } catch {
    return x;
  }
};

const room = visitor('10.0.4.11', UA.desk, 'room');
const tourist = visitor('198.51.100.90', UA.phone, 'reader');
const scholar = visitor('198.51.100.31', UA.desk, 'reader');
const thief = visitor('192.0.2.18', UA.curl, 'thief');

const route = ['W1', 'M-07', 'M-13', 'M-19', 'M-20', 'M-26', 'M-27', 'S2'];
const fetchMap = (s: Stage, who: Visitor, file: string, tag?: string) => s.send(who, 'GET', `${ARCHIVE}/map?file=${encodeURIComponent(file).replace(/%2F/g, '/')}`, { tag });
const turn = (s: Stage, who: Visitor, key: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'POST', `${PANEL}/phase`, { headers: auth(key), body: JSON.stringify({ signal: id, phase }), tag });
const withKeys = (s: Stage, who: Visitor, keys: string[]) => {
  const key = keys.find((k) => turn(s, who, k, route[1], 'EW').status === 200);
  return key ? (id: string, axis: string) => void turn(s, who, key, id, axis) : false;
};
const steal = (ip: string, ...ways: string[]) => (s: Stage) => {
  const who = { ...thief, ip };
  for (const way of ways) {
    const key = /^key=(\S+)/.exec(fetchMap(s, who, way).body)?.[1];
    if (key) return withKeys(s, who, [key]) || true;
  }
  return false;
};

const PLAIN = '../keys/lights.key';

export const cellar: Mission = {
  id: 'cellar',
  title: { en: 'One shelf too far', ru: 'Полкой дальше' },
  weakness: { name: { en: 'Path traversal', ru: 'Обход каталогов (path traversal)' }, cwe: 22 },
  brief: {
    en: 'The town archive of Kremen lends out old maps to everybody. On Sunday the key of the signal panel was used by a stranger. Only two places have that key: the panel itself and a folder on the same disk as the maps. The first to be asked was Digger, who sits there every night over an old cellar plan.',
    ru: 'Городской архив Кремня выдаёт старые карты всем желающим. В ночь на воскресенье ключом от пульта светофоров воспользовался посторонний. Ключ лежит только в двух местах: в самом пульте и в папке на том же диске, что и карты. Первой спросили Лопату: она каждую ночь сидит там над старым планом подвалов.',
  },
  known: [
    { en: 'Archive: which map was asked for, and how large the answer was', ru: 'Архив: какую карту просили и сколько байт получили' },
    { en: 'Panel: requests to the signal panel', ru: 'Пульт: запросы к пульту светофоров' },
    { en: 'The maps are in /srv/maps, the key in /srv/keys/lights.key', ru: 'Карты лежат в /srv/maps, ключ в /srv/keys/lights.key' },
  ],
  hints: [
    {
      en: 'Every switched light has an address in the panel log. Take away the control room: {{200 -10.0.4.11}}',
      ru: 'У каждой команды в журнале пульта есть адрес. Убери диспетчерскую: {{200 -10.0.4.11}}',
      done: found(1),
    },
    {
      en: 'In the archive look for {{192.0.2.18 200}}. One of these files is no map.',
      ru: 'В архиве посмотри на {{192.0.2.18 200}}. Один из этих файлов вовсе не карта.',
      done: found(2),
    },
    {
      en: 'He felt his way: {{192.0.2.18 404}}. The first wrong step is what you need.',
      ru: 'Дорогу он нащупывал: {{192.0.2.18 404}}. Нужен самый первый неверный шаг.',
      done: found(3),
    },
    {
      en: 'Do not hunt for dots in the text: work out where the path leads and look whether that is still the folder with the maps. And the key is known to a stranger now, whatever you do with the archive.',
      ru: 'Не лови точки в тексте: вычисли, куда путь ведёт на самом деле, и проверь, та ли это ещё папка с картами. А ключ уже знает посторонний, что бы ты ни сделал с архивом.',
      done: shut,
    },
  ],
  site: nightOf(kremen),
  route,
  from: { kind: 'hotel', name: { en: 'Miners’ inn', ru: 'Шахтёрская гостиница' } },
  to: { kind: 'depot', name: { en: 'Ore depot', ru: 'Рудный склад' } },
  seed: 11,
  lesson: {
    en: 'Two dots mean “one folder up”, and they can be written in a dozen ways. So the path is resolved first and compared afterwards. The second half of the work is easy to forget: whatever has been read is no longer a secret. A stolen key is changed on the same day, even if the hole is closed.',
    ru: 'Две точки значат «на папку выше», а записать их можно десятком способов. Поэтому путь сначала вычисляют и только потом сравнивают. Вторую половину работы легко забыть: прочитанное уже не секрет. Украденный ключ меняют в тот же день, даже если дыру закрыли.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'archive', name: { en: 'Archive', ru: 'Архив' } },
      { id: 'panel', name: { en: 'Panel', ru: 'Пульт' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first command given by the stranger?', ru: 'Какую команду посторонний отдал первой?' },
        log: 'panel',
        right: ['first'],
        wrong: {
          more: { en: 'That is the stranger, but not the first command.', ru: 'Это он, но команда уже не первая.' },
          '*': { en: 'The control room, from its own address.', ru: 'Это диспетчерская со своего адреса.' },
        },
        told: { en: 'the right key from a foreign address', ru: 'ключ верный, а адрес чужой' },
      },
      {
        ask: { en: 'With which request did the archive give the key away?', ru: 'Каким запросом архив отдал ключ?' },
        log: 'archive',
        right: ['leak'],
        wrong: {
          feel: { en: 'The right hand, but here it found nothing: 404.', ru: 'Рука та, но здесь пусто: 404.' },
          'feel-0': { en: 'The right hand, but here it found nothing: 404.', ru: 'Рука та, но здесь пусто: 404.' },
          map: { en: 'He did take a real map first, as everybody does.', ru: 'Сначала он и правда взял карту, как все.' },
          '*': { en: 'A reader and a map. Nothing to see here.', ru: 'Читатель и карта. Всё в порядке.' },
        },
        told: { en: 'two dots led from the maps to the keys', ru: 'две точки вывели из карт к ключам' },
      },
      {
        ask: { en: 'Where did he first try to leave the folder?', ru: 'Где он впервые попробовал выйти из папки?' },
        log: 'archive',
        right: ['feel-0'],
        wrong: {
          feel: { en: 'This is a later try.', ru: 'Это попытка уже не первая.' },
          leak: { en: 'This is where he arrived.', ru: 'Здесь он уже дошёл до цели.' },
          map: { en: 'An ordinary map, no dots in it.', ru: 'Обычная карта, точек в пути нет.' },
          '*': { en: 'A reader who mistyped the name of a map. No dots in it.', ru: 'Это читатель. Точек в его запросе нет.' },
        },
        told: { en: 'nobody was watching the 404s', ru: 'за ответами 404 никто не следил' },
      },
    ],
    file: 'archive.js, panel.env',
    code: [
      `app.get('/map', (req, res) => {
  let file = req.query.file`,
      {
        id: 'path',
        variants: [
          { code: "  const path = '/srv/maps/' + decodeURIComponent(file)", why: { en: 'Two dots lead out of the folder.', ru: 'Две точки выводят из папки.' } },
          {
            code: `  file = file.replace('../', '')
  const path = '/srv/maps/' + decodeURIComponent(file)`,
            why: { en: 'Take ../ out of ....// and what is left is ../ again.', ru: 'Убери ../ из ....//, и останется снова ../' },
          },
          {
            code: `  if (file.includes('../')) return res.status(400).end()
  const path = '/srv/maps/' + decodeURIComponent(file)`,
            why: { en: 'The check comes before the decoding: %2e%2e%2f passes it and turns into dots afterwards.', ru: 'Проверка стоит до раскодирования: %2e%2e%2f её проходит и превращается в точки потом.' },
          },
          {
            code: `  const path = resolve('/srv/maps', decodeURIComponent(file))
  if (!path.startsWith('/srv/maps/')) return res.status(404).end()`,
            why: { en: 'It no longer matters how the path is written, only where it ends.', ru: 'Теперь неважно, как путь записан. Важно, где он кончается.' },
          },
          {
            code: `  if (!/^[a-z0-9-]+\\.pdf$/.test(file)) return res.status(400).end()
  const path = '/srv/maps/' + file`,
            why: { en: 'Nobody gets out, but old/Cellar plan 1911.pdf does not fit the pattern either.', ru: 'Наружу не выйти, но и old/Cellar plan 1911.pdf под шаблон не подходит.' },
          },
        ],
      },
      `  res.sendFile(path)
})

# panel.env`,
      {
        id: 'key',
        variants: [
          { code: 'LIGHTS_KEY=ore-77', why: { en: 'The stranger knows this key by heart.', ru: 'Этот ключ посторонний знает наизусть.' } },
          { code: 'LIGHTS_KEY=ore-78', why: { en: 'After 77 comes 78. That is what everybody tries first.', ru: 'После 77 идёт 78. С этого и начинают.' } },
          { code: 'LIGHTS_KEY=q7Vw-0hTz-Lx42-mRc9', why: { en: 'A new one that does not follow from the old.', ru: 'Новый ключ, который из старого не вывести.' } },
        ],
      },
    ],
    check: {
      kind: 'drill',
      text: {
        en: 'Kremen has invited two testers from the mining school. They may read the newspaper, know everything the stranger knew, and drive a white car with a flag.',
        ru: 'Кремень пригласил двух проверяющих из горного училища. Они читали газеты, знают всё, что знал посторонний, и ездят на белой машине с флажком.',
      },
    },
    waves: [
      { name: { en: 'Two dots and a slash', ru: 'Две точки и косая черта' }, run: steal('192.0.2.18', PLAIN) },
      { name: { en: 'Dots inside dots: ....//', ru: 'Точки внутри точек: ....//' }, run: steal('192.0.2.19', PLAIN, '....//keys/lights.key') },
      { name: { en: 'Dots in disguise: %2e%2e%2f', ru: 'Переодетые точки: %2e%2e%2f' }, run: steal('192.0.2.20', PLAIN, '%2e%2e%2fkeys/lights.key') },
      { name: { en: 'The stolen key, and the one after it', ru: 'Украденный ключ и следующий за ним' }, run: (s) => withKeys(s, { ...thief, ip: '192.0.2.21' }, [LEAKED, 'ore-78']) },
    ],
    guests: [
      {
        name: { en: 'A tourist opens the map of the town', ru: 'Турист открывает карту города' },
        works: (s) => fetchMap(s, tourist, 'town.pdf').body.startsWith('%PDF'),
        broken: { en: 'the archive gives nothing to anybody', ru: 'архив никому ничего не выдаёт' },
      },
      {
        name: { en: 'A historian opens the cellar plan of 1911', ru: 'Историк открывает план подвалов 1911 года' },
        works: (s) => fetchMap(s, scholar, 'old/Cellar plan 1911.pdf').body.startsWith('%PDF'),
        broken: { en: 'the old plans cannot be opened any more', ru: 'старые планы больше не открываются' },
      },
    ],
    hosts: (patch, s) => {
      const key = [LEAKED, 'ore-78', 'q7Vw-0hTz-Lx42-mRc9'][patch.key ?? 0];
      return {
        'archive.kremen.test': logged(s, 'archive', (req) => {
          if (req.path !== '/map') return notFound();
          let file = req.query.file ?? '';
          const how = patch.path ?? 0;
          if (how === 1) file = file.replace('../', '');
          if (how === 2 && file.includes('../')) return json(400, { error: 'bad name' });
          if (how === 4 && !/^[a-z0-9-]+\.pdf$/.test(file)) return json(400, { error: 'bad name' });
          const path = resolve(`/srv/maps/${decoded(file)}`);
          if (how === 3 && !path.startsWith('/srv/maps/')) return notFound();
          if (path === '/srv/keys/lights.key') return text(200, `key=${key}`);
          return Object.hasOwn(FILES, path) ? text(200, FILES[path]) : notFound();
        }),
        'panel.kremen.test': logged(s, 'panel', (req, ctx) => {
          if (req.path !== '/phase') return notFound();
          if (tokenOf(req) !== key) return need('the key');
          const { signal, phase } = form(req);
          return turnLight(s, ctx, 'panel', signal, phase);
        }, (req) => `${form(req).signal ?? '-'} `),
      };
    },
    evening(s) {
      const maps = Object.keys(FILES).map((x) => x.replace('/srv/maps/', ''));
      s.every('01:22:00', '02:45:00', 95, () => fetchMap(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 90)}`, s.pick([UA.desk, UA.phone]), 'reader'), s.pick(maps)));
      for (const [time, name] of [['01:31:20', 'mine-3.pdf'], ['01:58:02', 'twon.pdf'], ['02:22:41', 'mine1.pdf']]) s.at(time, () => fetchMap(s, scholar, name));
      s.every('01:24:00', '02:45:00', 210, (i) => turn(s, room, LEAKED, s.pick(s.ids), axisOf(i)));
      s.at('01:44:10', () => fetchMap(s, thief, 'mine-2.pdf', 'map'));
      s.at('01:45:32', () => fetchMap(s, thief, '../lights.key', 'feel-0'));
      for (const [time, way] of [['01:45:58', '../../lights.key'], ['01:46:31', '../secret/lights.key'], ['01:47:12', '../key/lights.key']]) s.at(time, () => fetchMap(s, thief, way, 'feel'));
      s.at('01:48:03', () => fetchMap(s, thief, PLAIN, 'leak'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:18:${String(2 + k * 6).padStart(2, '0')}`, () => turn(s, thief, LEAKED, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
