import { zaton } from '../cities/zaton';
import { cookies, json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, found, form, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const MY = 'http://my.zaton.test';
const PANEL = 'http://panel.zaton.test';
const OLD_KEY = 'wheel-31';

const croupier = visitor('10.0.4.44', UA.desk, 'croupier');
const rider = visitor('198.51.100.20', UA.phone, 'reader');
const thief = visitor('192.0.2.201', UA.desk, 'thief');

const route = ['W1', 'M-07', 'M-08', 'M-02', 'M-03', 'M-04', 'M-05', 'M-06', 'E0'];
const get = (s: Stage, who: Visitor, path: string, sid = '', tag?: string) => s.send(who, 'GET', `${MY}${path}`, { headers: sid ? { cookie: `sid=${sid}` } : {}, tag });
const turn = (s: Stage, who: Visitor, key: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'POST', `${PANEL}/phase`, { headers: auth(key), body: JSON.stringify({ signal: id, phase }), tag });
const withKey = (s: Stage, who: Visitor, key: string) => (turn(s, who, key, route[1], 'EW').status === 200 ? (id: string, axis: string) => void turn(s, who, key, id, axis) : false);
/** The croupier follows a link, and somebody else asks for the same address right after. */
const lure = (ip: string, path: string) => (s: Stage) => {
  const who = { ...thief, ip };
  get(s, croupier, path, 'cr-7');
  s.now += 20;
  const key = /key: (\S+)/.exec(get(s, who, path).body)?.[1];
  return key ? withKey(s, who, key) : false;
};

export const shopwindow: Mission = {
  id: 'shopwindow',
  title: { en: 'In the shop window', ru: 'Выставлено в витрине' },
  weakness: { name: { en: 'Private page kept by a shared cache', ru: 'Личная страница осела в общем кэше' }, cwe: 524 },
  brief: {
    en: 'The croupier has let the wheel go and now looks after the lights of Zaton. On Friday seven of them were switched with the croupier’s personal key. It was never written down, never sent, never said aloud. It stands in one place only: on a page that nobody but the croupier can open.',
    ru: 'Крупье отпустил колесо и теперь присматривает за светофорами Затона. В ночь на пятницу семь из них переключили его личным ключом. Ключ никогда не записывали, не пересылали и не произносили вслух. Он есть в одном месте: на странице, которую никто, кроме крупье, открыть не может.',
  },
  known: [
    { en: 'In front of the site stands a cache. What it has in store it gives to everybody without asking the site: HIT, and MISS if it had to ask', ru: 'Перед сайтом стоит кэш. Что у него есть, он отдаёт каждому, не спрашивая сайт: HIT. Если пришлось спросить, то MISS' },
    { en: 'The site does not mind what stands behind /me: /me/anything is the same page', ru: 'Сайту всё равно, что стоит после /me: /me/что-угодно — это та же страница' },
    { en: 'The pictures come from an old disk. Without the cache it lies down after three visitors', ru: 'Картинки лежат на старом диске. Без кэша он ложится после трёх посетителей' },
  ],
  hints: [
    { en: 'The name on the orders is right. Where do they come from?', ru: 'Имя в приказах верное. А откуда они пришли?', done: found(1) },
    { en: 'That address has been in the cache log before, and it was given a page that is no picture.', ru: 'Этот адрес раньше был в журнале кэша, и ему отдали страницу, которая вовсе не картинка.', done: found(2) },
    { en: 'The cache can only give away what somebody has brought there. Same address, MISS, a little earlier.', ru: 'Кэш отдаёт только то, что кто-то в него принёс. Тот же адрес, MISS, чуть раньше.', done: found(3) },
    { en: 'The croupier has not typed such an address by hand. The guest book is open to everybody.', ru: 'Сам крупье такой адрес не набирал. Гостевая книга открыта для всех.', done: found(4) },
    {
      en: 'The cache judges by the look of the address, and the site by its beginning. Let the site say what may be kept and let the cache listen: both have to be changed. The key has been read, and you know what that means.',
      ru: 'Кэш судит по виду адреса, а сайт по его началу. Пусть сайт говорит, что можно хранить, а кэш его слушает: менять надо обоих. А ключ уже прочитан, и что с такими делают, ты знаешь.',
      done: shut,
    },
  ],
  site: nightOf(zaton),
  route,
  from: { kind: 'hotel', name: { en: 'Casino Anchor', ru: 'Казино «Якорь»' } },
  to: { kind: 'villa', name: { en: 'House on the mole', ru: 'Дом на молу' } },
  seed: 11,
  lesson: {
    en: 'Two servers read the same address and understand different things: for the cache /me/pier.css is a style sheet, for the site it is your personal page. So the kind of page must not be guessed from the address. The site marks what belongs to one person with “private, no-store” and what is for everybody with “public”, and the cache keeps only what it has been allowed to keep. Whatever has lain in a shared cache has been published, and a key from there is changed.',
    ru: 'Два сервера читают один и тот же адрес и понимают его по-разному: для кэша /me/pier.css — это таблица стилей, а для сайта — твоя личная страница. Поэтому угадывать по адресу нельзя. Сайт помечает личное как «private, no-store», общее как «public», а кэш хранит только то, что ему разрешили. Всё, что полежало в общем кэше, считай опубликованным, и ключ оттуда меняют.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 3,
    logs: [
      { id: 'panel', name: { en: 'Panel', ru: 'Пульт' } },
      { id: 'cache', name: { en: 'Cache', ru: 'Кэш' } },
      { id: 'book', name: { en: 'Guest book', ru: 'Гостевая книга' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first order that the croupier did not give?', ru: 'Какой приказ первым отдал не крупье?' },
        log: 'panel',
        right: ['first'],
        wrong: {
          more: { en: 'Not the croupier, right, but not the first one.', ru: 'Да, не крупье, но это уже не первый.' },
          croupier: { en: 'The croupier, from the usual desk.', ru: 'Это крупье со своего обычного места.' },
          '*': { en: 'The desk.', ru: 'Это диспетчерская.' },
        },
        told: { en: 'the right key from a foreign address', ru: 'ключ верный, а адрес чужой' },
      },
      {
        ask: { en: 'Where did the stranger get the key? Show the line.', ru: 'Где посторонний взял ключ? Покажи строку.' },
        log: 'cache',
        right: ['take'],
        wrong: {
          try: { en: 'He asked too early, the shelf was still empty: he was sent to sign in.', ru: 'Он спросил слишком рано, на полке было пусто. Его отправили входить.' },
          lured: { en: 'The croupier on the croupier’s own page. But look what the cache did with it.', ru: 'Это крупье на своей же странице. Но посмотри, что с ней сделал кэш.' },
          mine: { en: 'The croupier reads the page in the usual way, nothing is kept.', ru: 'Крупье открывает страницу как обычно, в кэше ничего не остаётся.' },
          '*': { en: 'A picture or a page for everybody.', ru: 'Картинка или страница для всех.' },
        },
        told: { en: 'the cache gave him /me/pier.css without asking anybody', ru: 'кэш отдал ему /me/pier.css, никого не спросив' },
      },
      {
        ask: { en: 'And who had put it there?', ru: 'А кто её туда положил?' },
        log: 'cache',
        right: ['lured'],
        wrong: {
          try: { en: 'With this he only got the door to sign in, and that is not kept.', ru: 'Так он получил только дверь входа, а её не хранят.' },
          take: { en: 'Here it is taken out. Who put it in?', ru: 'Здесь её уже забирают. А кто положил?' },
          mine: { en: 'The croupier, but the address ends with /me and the cache keeps nothing.', ru: 'Крупье, но адрес кончается на /me, и кэш ничего не оставил.' },
          '*': { en: 'Another address.', ru: 'Адрес другой.' },
        },
        told: { en: 'the croupier, by opening a strange address', ru: 'сам крупье, открыв странный адрес' },
      },
      {
        ask: { en: 'Why did the croupier open it? Find what led there.', ru: 'Почему крупье его открыл? Найди, что туда привело.' },
        log: 'book',
        right: ['bait'],
        wrong: { '*': { en: 'A kind word from a passenger. No link in it.', ru: 'Доброе слово от пассажира. Ссылки тут нет.' } },
        told: { en: 'a compliment in the guest book with a link under it', ru: 'комплимент в гостевой книге, а под ним ссылка' },
      },
    ],
    file: 'cache.conf, my.js, panel.env',
    code: [
      '# cache.conf: what to keep for an hour',
      {
        id: 'keep',
        variants: [
          { code: 'keep if path ~ "\\.(css|jpg|png)$"', why: { en: 'Everything that looks like a picture is kept, whatever it is.', ru: 'Хранят всё, что похоже на картинку, чем бы оно ни было.' } },
          { code: 'keep if path ~ "^/pics/.*\\.(css|jpg|png)$"', why: { en: 'The cache sees /pics/..%2fme.jpg, and the site tidies it up to /me.jpg.', ru: 'Кэш видит /pics/..%2fme.jpg, а сайт приводит его к /me.jpg.' } },
          { code: 'keep if not request.cookie', why: { en: 'Nothing private is kept. But everybody who has signed in asks the old disk for every picture.', ru: 'Личное не хранят. Но каждый вошедший просит все картинки прямо у старого диска.' } },
          { code: 'keep if response.cache-control ~ "public"', why: { en: 'The cache keeps what the site allows. So it matters what the site says.', ru: 'Кэш хранит то, что разрешил сайт. Значит, важно, что говорит сайт.' } },
        ],
      },
      `
// my.js
app.use((req, res, next) => {`,
      {
        id: 'say',
        variants: [
          { code: "  res.set('cache-control', 'public, max-age=3600')", why: { en: 'The site says “public” about everything, the personal page too.', ru: 'Сайт обо всём говорит «public», и о личной странице тоже.' } },
          { code: "  res.set('cache-control', 'public, max-age=60')", why: { en: 'A minute in the window is still in the window. He came after twenty seconds.', ru: 'Минута в витрине — это всё равно в витрине. Он пришёл через двадцать секунд.' } },
          {
            code: `  res.set('cache-control', req.path.startsWith('/pics/')
    ? 'public, max-age=3600' : 'private, no-store')`,
            why: { en: 'Pictures are for everybody, the rest belongs to whoever has asked.', ru: 'Картинки для всех, остальное — только для того, кто спросил.' },
          },
          { code: "  res.set('cache-control', 'private, no-store')", why: { en: 'Safe, but a cache that listens to this keeps no pictures either.', ru: 'Безопасно, но кэш, который это слушает, не хранит и картинки.' } },
        ],
      },
      `  next()
})

# panel.env`,
      {
        id: 'key',
        variants: [
          { code: 'CROUPIER_KEY=wheel-31', why: { en: 'It has lain in the window for an hour.', ru: 'Он час пролежал в витрине.' } },
          { code: 'CROUPIER_KEY=Zp4-1kVt-88bQ-sXw0', why: { en: 'A new key for a new page.', ru: 'Новый ключ для новой страницы.' } },
        ],
      },
    ],
    check: {
      kind: 'drill',
      text: {
        en: 'The testers have brought the croupier along, who has promised to press every link they write, with great pleasure. Their white car waits outside the casino.',
        ru: 'Проверяющие позвали крупье, и тот пообещал нажимать на каждую их ссылку, причём с удовольствием. Белая машина ждёт у казино.',
      },
    },
    waves: [
      { name: { en: 'A page that looks like a style sheet', ru: 'Страница, похожая на таблицу стилей' }, run: lure('192.0.2.201', '/me/pier.css') },
      { name: { en: 'A page that looks like a picture in /pics/', ru: 'Страница, похожая на картинку из /pics/' }, run: lure('192.0.2.202', '/pics/..%2fme.jpg') },
      { name: { en: 'The key from Friday night', ru: 'Ключ с той самой ночи' }, run: (s) => withKey(s, { ...thief, ip: '192.0.2.203' }, OLD_KEY) },
    ],
    guests: [
      {
        name: { en: 'The croupier reads the key on the page and switches M-20', ru: 'Крупье читает ключ на странице и переключает M-20' },
        works: (s) => {
          const key = /key: (\S+)/.exec(get(s, croupier, '/me', 'cr-7').body)?.[1];
          return !!key && turn(s, croupier, key, 'M-20', 'NS').status === 200;
        },
        broken: { en: 'the croupier cannot work', ru: 'крупье не может работать' },
      },
      {
        name: { en: 'Ten passengers who have signed in look at the pier', ru: 'Десять вошедших пассажиров смотрят на пирс' },
        works: (s) => Array.from({ length: 10 }, (_, i) => get(s, { ...rider, ip: `198.51.100.${20 + i}` }, '/pics/pier.jpg', `p-${i}`).status).every((x) => x === 200),
        broken: { en: 'the old disk has lain down after three of them', ru: 'старый диск лёг после третьего' },
      },
    ],
    hosts: (patch, s) => {
      const kept = new Map<string, { body: string; until: number }>();
      const key = [OLD_KEY, 'Zp4-1kVt-88bQ-sXw0'][patch.key ?? 0];
      // The disk stands three readers in a few seconds, no more.
      const disk = { from: 0, n: 0 };
      const readDisk = () => {
        if (s.now - disk.from > 5) Object.assign(disk, { from: s.now, n: 0 });
        return ++disk.n <= 3;
      };
      const site = (path: string, sid: string) => {
        const real = decodeURIComponent(path).replace(/^\/pics\/\.\.\//, '/');
        const cache = ['public, max-age=3600', 'public, max-age=60', real.startsWith('/pics/') ? 'public, max-age=3600' : 'private, no-store', 'private, no-store'][patch.say ?? 0];
        const say = { 'cache-control': cache };
        if (/^\/me\b/.test(real)) return sid === 'cr-7' ? text(200, `The croupier, key: ${key}`, say) : sid ? text(200, 'A passenger', say) : need('a login');
        if (real.startsWith('/pics/')) return readDisk() ? text(200, 'JFIF', say) : json(503, { error: 'disk' });
        return ['/', '/times'].includes(real) ? text(200, 'ferries', say) : notFound();
      };
      return {
        'my.zaton.test': (req) => {
          const sid = cookies(req).sid ?? '';
          const say = (what: string, status: number) => s.log('cache', `${what} ${req.ip} ${sid ? `sid=${sid} ` : ''}GET ${req.target} ${status}`, req.ua);
          if (req.path === '/book') {
            s.log('book', `${req.query.name}: ${req.query.say}`, req.ip);
            return json(200, { ok: true });
          }
          const old = kept.get(req.target);
          if (old && old.until > s.now) {
            say('HIT', 200);
            return text(200, old.body);
          }
          const res = site(req.target, sid);
          const how = patch.keep ?? 0;
          const keep =
            res.status === 200 &&
            (how === 0 ? /\.(css|jpg|png)$/.test(req.target) : how === 1 ? /^\/pics\/.*\.(css|jpg|png)$/.test(req.target) : how === 2 ? !sid : (res.headers['cache-control'] ?? '').includes('public'));
          if (keep) kept.set(req.target, { body: res.body, until: s.now + (how === 3 && patch.say === 1 ? 60 : 3600) });
          say('MISS', res.status);
          return res;
        },
        'panel.zaton.test': logged(
          s,
          'panel',
          (req, ctx) => {
            const by = tokenOf(req) === key ? 'croupier' : tokenOf(req) === 'desk-5' ? 'desk' : '';
            if (req.path !== '/phase') return notFound();
            return by ? turnLight(s, ctx, by, form(req).signal, form(req).phase) : need('a key');
          },
          (req) => `${tokenOf(req) === key ? 'croupier' : 'desk'} ${form(req).signal} ${form(req).phase} `,
        ),
      };
    },
    evening(s) {
      const sid = 'cr-7';
      s.every('01:22:00', '02:45:00', 230, (i) => turn(s, visitor('10.0.4.17', UA.desk, 'desk'), 'desk-5', s.pick(s.ids), axisOf(i)));
      s.every('01:24:00', '02:45:00', 330, (i) => turn(s, croupier, OLD_KEY, s.pick(s.ids), axisOf(i)));
      s.every('01:25:00', '02:45:00', 700, () => get(s, croupier, '/me', sid, 'mine'));
      const pages = ['/', '/times', '/pics/pier.jpg', '/pics/wheel.jpg', '/pics/ferry.jpg', '/pics/main.css'];
      s.every('01:20:30', '02:45:00', 48, () => get(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 90)}`, s.pick([UA.desk, UA.phone]), 'reader'), s.pick(pages), s.rnd() < 0.4 ? `p-${10 + Math.floor(s.rnd() * 30)}` : ''));
      const write = (time: string, name: string, say: string, who: Visitor, tag?: string) => s.at(time, () => s.send(who, 'GET', `${MY}/book?name=${encodeURIComponent(name)}&say=${encodeURIComponent(say)}`, { tag }));
      const words: [string, string, string][] = [
        ['01:23:40', 'Anna', 'The ferry was on time, thank you'],
        ['01:31:12', 'K.', 'Who painted the pier green? It is lovely'],
        ['01:39:55', 'Seagull', 'More bread please'],
        ['01:52:20', 'Old Jan', 'In my day the lights were gas'],
        ['02:08:03', 'Mirka', 'I have lost a red glove on the 23:10'],
        ['02:27:48', 'Tourist', 'Where is the casino?'],
        ['02:39:31', 'Anna', 'The glove is at the ticket office'],
      ];
      for (const [time, name, say] of words) write(time, name, say, rider);
      write('01:58:36', 'Admirer', 'Best croupier in town! Your photograph: my.zaton.test/me/pier.css', thief, 'bait');
      s.at('01:59:10', () => get(s, thief, '/me/pier.css', '', 'try'));
      s.at('02:03:44', () => get(s, croupier, '/me/pier.css', sid, 'lured'));
      s.at('02:04:30', () => get(s, thief, '/me/pier.css', '', 'take'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:17:${String(3 + k * 6).padStart(2, '0')}`, () => turn(s, thief, OLD_KEY, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
