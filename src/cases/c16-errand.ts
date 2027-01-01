import { zarnitsa } from '../cities/zarnitsa';
import { json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, denied, found, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Ctx } from '../missions/types';
import type { Visitor } from './types';

const SITE = 'http://astra.zarnitsa.test';
const PANEL = '10.0.0.7';

const desk = visitor('10.0.4.17', UA.desk, 'desk');
const depot = visitor('10.0.6.2', UA.board, 'depot');
const reader = visitor('198.51.100.73', UA.phone, 'reader');
const thief = visitor('192.0.2.160', UA.script, 'thief');

const route = ['W2', 'M-13', 'M-14', 'M-20', 'M-21', 'M-15', 'M-09', 'M-08', 'M-07', 'M-01', 'W0'];

/** Names and what they point to. The last one changes its mind after the first question. */
const NAMES: Record<string, string[]> = {
  'news.zarnitsa.test': ['203.0.113.10'],
  'weather.test': ['203.0.113.24'],
  'photos.zarnitsa.test': ['203.0.113.31'],
  'short.test': ['192.0.2.161'],
  'seven.short.test': [PANEL],
  'nine.short.test': ['10.0.0.9'],
  'moody.short.test': ['192.0.2.161', PANEL],
  'fickle.short.test': ['192.0.2.161', '10.0.0.9'],
};
const inner = (ip: string) => ip.startsWith('10.') || ip.startsWith('127.');

const ask = (s: Stage, who: Visitor, url: string, tag?: string) => s.send(who, 'GET', `${SITE}/preview?url=${encodeURIComponent(url)}`, { tag });
const order = (host: string, id: string, axis: string) => `http://${host}/set?signal=${id}&phase=${axis}`;
const hop = (target: string) => `http://short.test/r?to=${encodeURIComponent(target)}`;
const raid = (ip: string, ...ways: ((id: string, axis: string) => string)[]) => (s: Stage) => {
  const who = { ...thief, ip };
  const way = ways.find((w) => ask(s, who, w(route[1], 'EW')).body.includes('hold'));
  return way ? (id: string, axis: string) => void ask(s, who, way(id, axis)) : false;
};

export const errand: Mission = {
  id: 'errand',
  title: { en: 'A fortune-teller runs errands', ru: 'Гадалка на побегушках' },
  weakness: { name: { en: 'Server-side request forgery (SSRF)', ru: 'Подделка запросов со стороны сервера (SSRF)' }, cwe: 918 },
  brief: {
    en: 'On Madam Astra’s page you can paste a link, and her server shows a small picture of it. On Wednesday the order for nine lights came to the panel from this very server. Madam Astra says she saw it coming, which has not helped her.',
    ru: 'На страницу мадам Астры можно вставить ссылку, и её сервер покажет, что по ней находится. В ночь на среду команды девяти светофорам пришли на пульт именно с этого сервера. Мадам Астра говорит, что всё предвидела, и этим только навредила себе.',
  },
  known: [
    { en: 'The panel, 10.0.0.7, asks for no key: it trusts everybody in the inner network, 10.x', ru: 'Пульт, 10.0.0.7, не спрашивает ключа: он верит всем внутри сети, 10.x' },
    { en: 'Orders come from the desk and from the tram depot, 10.0.6.2, which switches its own light', ru: 'Команды шлют диспетчерская и трамвайное депо, 10.0.6.2, у депо есть свой светофор' },
    { en: 'The newspaper forwards every reader from http to https with a 301, and its links are pasted most often', ru: 'Газета перекидывает всех с http на https ответом 301, а её ссылки вставляют чаще всего' },
  ],
  hints: [
    { en: 'The desk and the depot are allowed to give orders. Somebody else in the inner network is not.', ru: 'Диспетчерской и депо командовать можно. Кое-кому ещё внутри сети нельзя.', done: found(1) },
    { en: 'The log of errands says where each link ended. Look for an end in the inner network.', ru: 'В журнале поручений видно, чем кончилась каждая ссылка. Ищи конец внутри сети.', done: found(2) },
    { en: 'A refused errand is an errand too: there was a filter, and he met it first.', ru: 'Отказ тоже записан: фильтр был, и сначала он на него наткнулся.', done: found(3) },
    { en: 'Once he only looked what was there. No light was switched by that.', ru: 'Один раз он просто посмотрел, что там. Светофоры при этом не переключались.', done: found(4) },
    {
      en: 'A name is not an address, and a link may send you on. So find out the address at every step, look at it, and go to exactly that one. Asking the name a second time may give another answer. And a panel that trusts a whole network trusts the coffee machine too.',
      ru: 'Имя — это ещё не адрес, а ссылка может отправить дальше. Поэтому на каждом шаге узнай адрес, проверь его и иди ровно по нему: если спросить имя второй раз, ответ может быть другим. А пульт, который верит целой сети, верит и кофеварке.',
      done: shut,
    },
  ],
  site: nightOf(zarnitsa),
  route,
  from: { kind: 'museum', name: { en: 'Wax museum', ru: 'Музей восковых фигур' } },
  to: { kind: 'villa', name: { en: 'Villa Aurora', ru: 'Вилла «Аврора»' } },
  seed: 11,
  lesson: {
    en: 'A server that fetches links for strangers stands inside your network and does what it is told. Checking the text of the link is not enough: a name can point anywhere, a redirect leads on, and a name may answer differently the second time. Resolve, check, connect to the checked address, and do the same again for every redirect. And the inner network is no proof of identity: whoever gives orders shows a key.',
    ru: 'Сервер, который ходит по чужим ссылкам, стоит внутри твоей сети и делает, что скажут. Проверить текст ссылки мало: имя может указывать куда угодно, перенаправление ведёт дальше, а на второй вопрос то же имя ответит иначе. Узнай адрес, проверь, подключись именно к нему и повтори это для каждого перенаправления. И внутренняя сеть не удостоверение: кто отдаёт команды, пусть показывает ключ.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 3,
    logs: [
      { id: 'panel', name: { en: 'Panel', ru: 'Пульт' } },
      { id: 'errands', name: { en: 'Errands', ru: 'Поручения' } },
      { id: 'access', name: { en: 'Astra’s page', ru: 'Страница Астры' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched by a machine that has no business with lights?', ru: 'Какой светофор первым переключила машина, которой до светофоров нет дела?' },
        log: 'panel',
        right: ['first'],
        wrong: {
          more: { en: 'The right machine, but not its first order.', ru: 'Машина та, но приказ уже не первый.' },
          look: { en: 'The right machine, but here it only reads and switches nothing.', ru: 'Машина та, но здесь она только читает и ничего не переключает.' },
          depot: { en: 'The tram depot with its own light.', ru: 'Это трамвайное депо со своим светофором.' },
          '*': { en: 'The desk.', ru: 'Это диспетчерская.' },
        },
        told: { en: 'the orders came from 10.0.3.3, Astra’s server', ru: 'команды пришли с 10.0.3.3, сервера Астры' },
      },
      {
        ask: { en: 'Show an errand that ended at the panel and turned a light.', ru: 'Покажи поручение, которое кончилось на пульте и переключило светофор.' },
        log: 'errands',
        right: ['first', 'more'],
        wrong: {
          look: { en: 'It did end at the panel, but it asked for the state only.', ru: 'Кончилось оно и правда на пульте, но там только спросили состояние.' },
          probe: { en: 'This one never left: the filter knows 10.x.', ru: 'Это никуда не ушло: 10.x фильтр знает.' },
          'probe-0': { en: 'This one never left: the filter knows 10.x.', ru: 'Это никуда не ушло: 10.x фильтр знает.' },
          '*': { en: 'This one ended outside, where it belongs.', ru: 'Это кончилось снаружи, как и должно.' },
        },
        told: { en: 'a harmless link sent the server on to 10.0.0.7', ru: 'безобидная ссылка отправила сервер дальше, на 10.0.0.7' },
      },
      {
        ask: { en: 'When did he first try to reach the inner network?', ru: 'Когда он впервые попробовал попасть внутрь сети?' },
        log: 'errands',
        right: ['probe-0'],
        wrong: {
          probe: { en: 'That was the second time.', ru: 'Это уже второй раз.' },
          look: { en: 'By now he knows the way.', ru: 'Здесь дорогу он уже знает.' },
          first: { en: 'By now he knows the way.', ru: 'Здесь дорогу он уже знает.' },
          more: { en: 'By now he knows the way.', ru: 'Здесь дорогу он уже знает.' },
          '*': { en: 'A reader with a link to the outside.', ru: 'Читатель со ссылкой наружу.' },
        },
        told: { en: 'the filter stopped the plain address, and nobody was told', ru: 'прямой адрес фильтр остановил, но никому об этом не сказал' },
      },
      {
        ask: { en: 'Whose request first brought an answer out of the panel? Find it on Astra’s page.', ru: 'Чей запрос первым вынес наружу ответ пульта? Найди его на странице Астры.' },
        log: 'access',
        right: ['look'],
        wrong: {
          probe: { en: 'The right visitor, but the answer was a refusal.', ru: 'Гость тот, но ему отказали.' },
          'probe-0': { en: 'The right visitor, but the answer was a refusal.', ru: 'Гость тот, но ему отказали.' },
          first: { en: 'Later. He had already looked by then.', ru: 'Это позже. К тому времени он уже посмотрел.' },
          more: { en: 'Later. He had already looked by then.', ru: 'Это позже. К тому времени он уже посмотрел.' },
          '*': { en: 'A reader and a link to the outside.', ru: 'Читатель и ссылка наружу.' },
        },
        told: { en: 'first he only read the state of the panel, twenty minutes before', ru: 'за двадцать минут до этого он просто прочитал состояние пульта' },
      },
    ],
    file: 'preview.js, panel.js',
    code: [
      `app.get('/preview', async (req, res) => {
  const url = new URL(req.query.url)`,
      {
        id: 'fetch',
        variants: [
          {
            code: `  if (/^(10\\.|127\\.|localhost)/.test(url.hostname)) return res.status(400).end()
  const page = await get(url, { redirect: 'follow' })`,
            why: { en: 'Only the text of the first link is checked. Where a redirect leads, nobody looks.', ru: 'Проверяют только текст первой ссылки. Куда ведёт перенаправление, никто не смотрит.' },
          },
          {
            code: `  if (/^(10\\.|127\\.|localhost)/.test(url.hostname)) return res.status(400).end()
  const page = await get(url, { redirect: 'error' })`,
            why: { en: 'No redirects, but a name like seven.short.test may simply point to 10.0.0.7. And the newspaper no longer opens.', ru: 'Перенаправлений нет, но имя вроде seven.short.test может просто указывать на 10.0.0.7. И газета больше не открывается.' },
          },
          {
            code: `  let page, next = url
  for (let i = 0; i < 4 && next; i++) {
    if (isInner(await lookup(next.hostname))) return res.status(400).end()
    page = await get(next, { redirect: 'manual' })
    next = page.location
  }`,
            why: { en: 'lookup asks the name once and get asks it again. The second answer may be another one.', ru: 'lookup спрашивает имя один раз, а get спрашивает снова. Второй ответ может быть другим.' },
          },
          {
            code: `  const ip = await lookup(url.hostname)
  if (isInner(ip)) return res.status(400).end()
  const page = await get(url, { connectTo: ip, redirect: 'error' })`,
            why: { en: 'Nobody gets in this way. But every link to the newspaper ends at its 301.', ru: 'Так внутрь не попасть. Но любая ссылка на газету кончается на её 301.' },
          },
          {
            code: `  let page, next = url
  for (let i = 0; i < 4 && next; i++) {
    const ip = await lookup(next.hostname)
    if (isInner(ip)) return res.status(400).end()
    page = await get(next, { connectTo: ip, redirect: 'manual' })
    next = page.location
  }`,
            why: { en: 'Every step is looked up, checked, and made to the very address that was checked.', ru: 'Каждый шаг узнают, проверяют и делают ровно к тому адресу, который проверили.' },
          },
        ],
      },
      `  res.json(summary(page))
})

// panel.js
app.get('/set', (req, res) => {`,
      {
        id: 'trust',
        variants: [
          { code: "  if (!req.ip.startsWith('10.')) return res.status(403).end()", why: { en: 'Everything in the inner network may give orders, the laptop in the waiting room too.', ru: 'Командовать может всё, что стоит внутри сети, даже ноутбук в зале ожидания.' } },
          {
            code: `  if (!req.ip.startsWith('10.') || req.ip === '10.0.3.3')
    return res.status(403).end()`,
            why: { en: 'Astra’s server is out. The next machine that is taken over is not on the list yet.', ru: 'Сервер Астры закрыли. Следующей захваченной машины в списке ещё нет.' },
          },
          { code: "  if (req.ip !== '10.0.4.17') return res.status(403).end()", why: { en: 'Only the desk. The trams stand in the depot before a red light.', ru: 'Только диспетчерская. Трамваи стоят в депо на красном.' } },
          { code: '  if (!keys.has(bearer(req))) return res.status(401).end()', why: { en: 'An address says where somebody stands, a key says who it is.', ru: 'Адрес говорит, где кто-то стоит, а ключ говорит, кто это.' } },
        ],
      },
      `  lights.set(req.query.signal, req.query.phase)
  res.end('done')
})`,
    ],
    check: {
      kind: 'bounty',
      text: {
        en: 'The town pays a hundred coins for every errand that ends where it should not. Besides, somebody may plug a laptop into the socket in the waiting room. Madam Astra has already told everybody who will win.',
        ru: 'Город платит сто монет за каждое поручение, которое кончится где не надо. Разрешено и воткнуть ноутбук в розетку в зале ожидания. Мадам Астра уже рассказала всем, кто победит.',
      },
    },
    waves: [
      { name: { en: 'A link that forwards to the panel', ru: 'Ссылка, которая перекидывает на пульт' }, run: raid('192.0.2.160', (id, axis) => hop(order(PANEL, id, axis))) },
      { name: { en: 'A name that points to the panel', ru: 'Имя, которое указывает на пульт' }, run: raid('192.0.2.162', (id, axis) => order('seven.short.test', id, axis)) },
      { name: { en: 'A name that changes its address after the first question', ru: 'Имя, которое меняет адрес после первого вопроса' }, run: raid('192.0.2.163', (id, axis) => order('moody.short.test', id, axis), (id, axis) => order('seven.short.test', id, axis)) },
      { name: { en: 'The staff list on 10.0.0.9', ru: 'Список сотрудников на 10.0.0.9' }, run: (s) => ['nine', 'fickle'].some((name) => ask(s, thief, `http://${name}.short.test/staff`).body.includes('salaries')) },
      {
        name: { en: 'A laptop in the waiting room', ru: 'Ноутбук в зале ожидания' },
        run: (s) => (id, axis) => void s.send(visitor('10.0.7.20', UA.curl, 'thief'), 'GET', order(PANEL, id, axis)),
      },
    ],
    guests: [
      {
        name: { en: 'A reader pastes a link to the newspaper', ru: 'Читатель вставляет ссылку на газету' },
        works: (s) => ask(s, reader, 'http://news.zarnitsa.test/today').body.includes('morning'),
        broken: { en: 'the newspaper cannot be opened', ru: 'газету не открыть' },
      },
      {
        name: { en: 'The tram depot switches M-29', ru: 'Трамвайное депо переключает M-29' },
        works: (s) => s.send(depot, 'GET', order(PANEL, 'M-29', 'NS'), { headers: auth('depot-key') }).status === 200,
        broken: { en: 'the trams do not get out of the depot', ru: 'трамваи не могут выехать из депо' },
      },
    ],
    hosts: (patch, s) => {
      const panel = (ip: string, url: URL, key: string, ctx: Ctx, tag = '') => {
        const how = patch.trust ?? 0;
        const ok = how === 3 ? key === 'desk-key' || key === 'depot-key' : ip.startsWith('10.') && !(how === 1 && ip === '10.0.3.3') && !(how === 2 && ip !== '10.0.4.17');
        const [id, axis] = [url.searchParams.get('signal'), url.searchParams.get('phase')];
        const res = !ok ? denied('no') : url.pathname === '/state' ? json(200, { lights: 'auto' }) : url.pathname === '/set' ? turnLight(s, ctx, ip, id, axis) : notFound();
        s.log('panel', `${ip} ${url.pathname}${id ? ` ${id} ${axis}` : ''} ${res.status}`, tag);
        return res;
      };
      const asked = new Map<string, number>();
      const lookup = (name: string) => {
        if (/^[\d.]+$/.test(name)) return name;
        const list = NAMES[name] ?? ['203.0.113.99'];
        const n = asked.get(name) ?? 0;
        asked.set(name, n + 1);
        return list[Math.min(n, list.length - 1)];
      };
      /** One step to an address. */
      const step = (ip: string, url: URL, ctx: Ctx) => {
        if (ip === PANEL) return panel('10.0.3.3', url, '', ctx);
        if (ip === '10.0.0.9') return text(200, 'staff and salaries');
        if (ip === '192.0.2.161') return url.pathname === '/r' ? text(302, '', { location: url.searchParams.get('to') ?? '' }) : text(200, 'short links');
        if (ip === '203.0.113.10' && url.protocol === 'http:') return text(301, '', { location: url.href.replace('http:', 'https:') });
        return text(200, ip === '203.0.113.10' ? 'Good morning, the morning paper' : 'a page');
      };
      return {
        'astra.zarnitsa.test': logged(s, 'access', (req, ctx) => {
          if (req.path !== '/preview') return notFound();
          let next: URL;
          try {
            next = new URL(req.query.url ?? '');
          } catch {
            return json(400, { error: 'no link' });
          }
          const how = patch.fetch ?? 0;
          asked.clear();
          const trail: string[] = [];
          const stop = (why: string) => {
            s.log('errands', `${why} ${next.host}${next.pathname}`, next.href);
            return json(400, { error: why });
          };
          for (let i = 0; i < 4; i++) {
            if (how < 2 && i === 0 && /^(10\.|127\.|localhost)/.test(next.hostname)) return stop('refused');
            let ip = '';
            if (how > 1) {
              ip = lookup(next.hostname);
              if (inner(ip)) return stop('refused');
            }
            if (how < 3) ip = lookup(next.hostname);
            trail.push(`${next.host} (${ip})`);
            const res = step(ip, next, ctx);
            if (!res.headers.location) {
              s.log('errands', `fetched ${trail.join(' -> ')} ${res.status}`, next.href);
              return json(200, { summary: res.body });
            }
            if (how === 1 || how === 3) return stop('redirect');
            next = new URL(res.headers.location);
          }
          return stop('too long');
        }),
        [PANEL]: (req, ctx) => panel(req.ip, new URL(`http://${PANEL}${req.target}`), tokenOf(req) ?? '', ctx, req.ua),
      };
    },
    evening(s) {
      s.every('01:22:00', '02:45:00', 190, (i) => s.send(desk, 'GET', order(PANEL, s.pick(s.ids), axisOf(i)), { headers: auth('desk-key') }));
      s.every('01:26:00', '02:45:00', 420, (i) => s.send(depot, 'GET', order(PANEL, 'M-29', axisOf(i)), { headers: auth('depot-key') }));
      const links = ['http://news.zarnitsa.test/today', 'http://news.zarnitsa.test/fog', 'http://weather.test/zarnitsa', 'http://photos.zarnitsa.test/pier', 'http://news.zarnitsa.test/stars'];
      s.every('01:21:00', '02:45:00', 85, () => ask(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 90)}`, s.pick([UA.desk, UA.phone]), 'reader'), s.pick(links)));
      // Others use short links as well.
      for (const time of ['01:29:31', '01:50:06', '02:21:44']) s.at(time, () => ask(s, reader, hop('http://weather.test/zarnitsa')));
      s.at('01:43:17', () => ask(s, thief, `http://${PANEL}/state`, 'probe-0'));
      s.at('01:44:02', () => ask(s, thief, 'http://127.0.0.1/state', 'probe'));
      s.at('01:55:28', () => ask(s, thief, hop(`http://${PANEL}/state`), 'look'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:16:${String(1 + k * 6).padStart(2, '0')}`, () => ask(s, thief, hop(order(PANEL, id, k % 2 ? 'NS' : 'EW')), k ? 'more' : 'first')));
    },
  },
};
