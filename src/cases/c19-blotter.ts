import { zlatov } from '../cities/zlatov';
import { json, notFound, text, type Res } from '../net/http';
import type { Ctx, Mission } from '../missions/types';
import { axisOf, denied, found, nightOf, shut, turnLight, UA, visitor } from './people';
import type { Stage } from './stage';
import type { Visitor } from './types';

const WWW = 'http://www.zlatov.test';
const BACK = 'http://back.zlatov.test';
const SIDS: Record<string, string> = { 'in-22': 'ink', 'ni-06': 'nina' };

const ink = visitor('10.0.4.61', UA.desk, 'ink');
const nina = visitor('10.0.4.26', UA.desk, 'nina');
const tablet = visitor('198.51.100.66', 'CityTablet/2.0', 'tablet');
const thief = visitor('192.0.2.222', UA.script, 'thief');

const route = ['N5', 'M-06', 'M-05', 'M-11', 'M-12', 'M-18', 'M-17', 'M-16', 'M-10', 'M-04', 'N3'];
const order = (id: string, axis: string) => `/phase?signal=${id}&phase=${axis}`;
const ask = (s: Stage, who: Visitor, method: string, path: string, sid = '', tag?: string) => s.send(who, method, `${WWW}${path}`, { headers: sid ? { cookie: `sid=${sid}` } : {}, tag });

/** A request with two lengths: behind the end that one server sees, the other one finds a second request. */
const carry = (s: Stage, who: Visitor, hidden: string, te: string, tag?: string) =>
  s.send(who, 'POST', `${WWW}/wishes`, { headers: { 'content-length': String(hidden.length + 5), 'transfer-encoding': te }, body: `0\n\n${hidden}`, tag });
/** The second request stays unfinished. Whoever comes next completes it, with their own cookie. */
const blot = (id: string, axis: string) => `POST ${order(id, axis)} HTTP/1.1\nX-Rest: `;

const smuggle = (ip: string, te: string) => (s: Stage) => (id: string, axis: string) => {
  carry(s, { ...thief, ip }, blot(id, axis), te);
  ask(s, ink, 'GET', '/map', 'in-22');
};

export const blotter: Mission = {
  id: 'blotter',
  title: { en: 'Somebody else’s ink', ru: 'Чужими чернилами' },
  weakness: { name: { en: 'HTTP request smuggling', ru: 'Контрабанда запросов (request smuggling)' }, cwe: 444 },
  brief: {
    en: 'Ink works for two firms at once and is trusted by neither. On Monday night nine lights were switched in Ink’s session, from Ink’s computer. Ink swears to have looked at the map, nine times, and that the map did not open once. The web server and the server behind it do not agree about what Ink has asked for.',
    ru: 'Клякса работает на две фирмы сразу, и ни одна ей не верит. В ночь на понедельник девять светофоров переключили в сессии Кляксы и с её компьютера. Клякса клянётся, что девять раз открывала карту и карта ни разу не открылась. Передний сервер и тот, что за ним, расходятся в том, о чём их просила Клякса.',
  },
  known: [
    { en: 'The front server takes requests from outside and passes them on over one shared line. Each gets a number, r1000 and up', ru: 'Передний сервер принимает запросы снаружи и передаёт дальше по одной общей линии. Каждому он даёт номер, начиная с r1000' },
    { en: 'The back server writes down what it understood and for whom. Its log uses the same numbers', ru: 'Задний сервер записывает, что он понял и от кого. Номера в его журнале те же' },
    { en: 'The city tablets send their reports in pieces (Transfer-Encoding: chunked), without saying the length first', ru: 'Городские планшеты шлют отчёты кусками (Transfer-Encoding: chunked) и не называют длину заранее' },
    { en: 'If somebody is signed in, the front server adds X-User with the name. The back server has the list of sessions too', ru: 'Если человек вошёл, передний сервер добавляет X-User с его именем. Список сессий есть и у заднего' },
  ],
  hints: [
    { en: 'Ink does switch lights, that is the job. Compare the numbers of these orders in both servers.', ru: 'Клякса и сама переключает светофоры, работа такая. Сверь номера этих команд на обоих серверах.', done: found(1) },
    { en: 'You have the number. What does the front server say under it?', ru: 'Номер у тебя есть. Что под ним записал передний сервер?', done: found(2) },
    { en: 'The line is shared. Something was left lying on it just before Ink came. Unfold what came right before.', ru: 'Линия общая. Прямо перед Кляксой на ней что-то осталось лежать. Разверни то, что пришло перед этим.', done: found(3) },
    { en: 'The back server once answered a question that the front server had never passed on. It has no number.', ru: 'Задний сервер однажды ответил на вопрос, которого передний ему не передавал. У него нет номера.', done: found(4) },
    {
      en: 'Two servers, one request, two opinions about where it ends. Spelling tricks will always find a gap in a filter, so the front server should not pass on what it has not written itself. And a name in a header is a claim: whoever reaches the back server by another way can claim anything.',
      ru: 'Два сервера, один запрос и два мнения о том, где он кончается. Хитрое написание всегда найдёт щель в фильтре, поэтому передний сервер не должен передавать дальше то, что написал не сам. А имя в заголовке — это только слова: кто пришёл к заднему серверу другой дорогой, назовётся кем угодно.',
      done: shut,
    },
  ],
  site: nightOf(zlatov),
  route,
  from: { kind: 'office', name: { en: 'Firm number one', ru: 'Фирма номер один' } },
  to: { kind: 'office', name: { en: 'Firm number two', ru: 'Фирма номер два' } },
  seed: 11,
  lesson: {
    en: 'A request can name its length in two ways. If two servers in a row choose different ones, the tail of one request becomes the beginning of the next, and the next belongs to somebody else. Do not hunt for strange spellings. Read the request to its end, write a new one with one clear length and pass that on. The server behind should find out by itself who is asking, from the session and not from a header that anybody on the way may have written.',
    ru: 'Длину запроса можно назвать двумя способами. Если два сервера подряд выбирают разные, хвост одного запроса становится началом следующего, а следующий уже чужой. Не гоняйся за странными написаниями. Прочитай запрос до конца, составь новый, с одной понятной длиной, и передай его. А задний сервер пусть сам узнаёт, кто пришёл, по сессии, а не по заголовку, который мог написать любой по дороге.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 4,
    logs: [
      { id: 'front', name: { en: 'Front server', ru: 'Передний сервер' } },
      { id: 'back', name: { en: 'Back server', ru: 'Задний сервер' } },
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light that Ink did not switch?', ru: 'Какой светофор первым переключила не сама Клякса?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'Right, not Ink. But there was an earlier one.', ru: 'Верно, не Клякса. Но был и более ранний.' },
          ink: { en: 'Look up the number: here Ink has really asked for it.', ru: 'Проверь номер: здесь Клякса и правда об этом просила.' },
          '*': { en: 'This is Nina.', ru: 'Это Нина.' },
        },
        told: { en: 'the order is in Ink’s name, and Ink had asked for something else', ru: 'приказ от имени Кляксы, хотя просила она о другом' },
      },
      {
        ask: { en: 'What had Ink really asked for at that moment?', ru: 'О чём Клякса просила в эту минуту на самом деле?' },
        log: 'front',
        right: ['first'],
        wrong: {
          more: { en: 'The same thing happened here, but to a later order.', ru: 'Здесь случилось то же самое, но с более поздним приказом.' },
          ink: { en: 'Ink, but the number is a different one.', ru: 'Это Клякса, но номер другой.' },
          '*': { en: 'The number is a different one.', ru: 'Номер другой.' },
        },
        told: { en: 'Ink opened the map, and the back server read an order', ru: 'Клякса открыла карту, а задний сервер прочитал приказ' },
      },
      {
        ask: { en: 'Which request left the beginning of that order on the line?', ru: 'Какой запрос оставил на линии начало этого приказа?' },
        log: 'front',
        right: ['carrier-0'],
        wrong: {
          carrier: { en: 'This one did the same for a later order.', ru: 'Этот сделал то же самое для более позднего приказа.' },
          ghost: { en: 'The same hand, half an hour earlier. Keep it in mind.', ru: 'Рука та же, но на полчаса раньше. Запомни его.' },
          wish: { en: 'A wish from a citizen with one honest length.', ru: 'Это пожелание горожанина, длина одна и честная.' },
          tablet: { en: 'A city tablet. It sends in pieces, but names no second length.', ru: 'Это городской планшет. Он шлёт кусками, но второй длины не называет.' },
          first: { en: 'This is Ink, who finished it without knowing.', ru: 'Это Клякса: она его дописала, сама того не зная.' },
          '*': { en: 'Nothing is hidden in this one.', ru: 'В этом ничего не спрятано.' },
        },
        told: { en: 'a wish with two lengths, and half an order behind it', ru: 'пожелание с двумя длинами, а за ним половина приказа' },
      },
      {
        ask: { en: 'Show a request that the back server answered and the front server never saw.', ru: 'Покажи запрос, на который задний сервер ответил, а передний его не видел.' },
        log: 'back',
        right: ['ghost-hidden'],
        wrong: {
          first: { en: 'The front server has seen this number, only with other words.', ru: 'Этот номер передний сервер видел, только слова там другие.' },
          more: { en: 'The front server has seen this number, only with other words.', ru: 'Этот номер передний сервер видел, только слова там другие.' },
          ghost: { en: 'This one has a number. What came right after it?', ru: 'У этого номер есть. А что пришло сразу за ним?' },
          '*': { en: 'It has a number, so it came through the front.', ru: 'Номер есть, значит, он прошёл через передний сервер.' },
        },
        told: { en: 'half an hour before he had tried it with a harmless question', ru: 'за полчаса до этого он попробовал на безобидном вопросе' },
      },
    ],
    file: 'front.js, back.js',
    code: [
      `// front.js
app.use((req, res) => {
  const te = req.get('transfer-encoding')
  const cl = req.get('content-length')`,
      {
        id: 'front',
        variants: [
          { code: '  passOn(req.raw, res) // as it came', why: { en: 'The front counts by Content-Length, the back by Transfer-Encoding. What lies between belongs to nobody.', ru: 'Передний считает по Content-Length, задний по Transfer-Encoding. Что между ними, то ничьё.' } },
          {
            code: `  if (te === 'chunked' && cl) return res.status(400).end()
  passOn(req.raw, res)`,
            why: { en: 'The back also understands “Chunked”, and this comparison does not.', ru: 'Задний понимает и «Chunked», а это сравнение нет.' },
          },
          {
            code: `  if (te?.trim().toLowerCase() === 'chunked' && cl) return res.status(400).end()
  passOn(req.raw, res)`,
            why: { en: 'Closer. But the header may hold a list: “identity, chunked”.', ru: 'Уже ближе. Но в заголовке может быть список: «identity, chunked».' },
          },
          {
            code: `  const body = await readAll(req)
  const { 'transfer-encoding': _, ...headers } = req.headers
  passOn(write(req.method, req.url, headers, body), res) // one length`,
            why: { en: 'The back gets a new request with one length, written by the front itself. Nothing is left over.', ru: 'Задний получает новый запрос с одной длиной, который составил сам передний. Лишнего не остаётся.' },
          },
          {
            code: `  if (te) return res.status(411).end()
  passOn(req.raw, res)`,
            why: { en: 'No pieces, no tricks. And no reports from the city tablets either.', ru: 'Нет кусков, нет и фокусов. Но и отчётов с городских планшетов тоже нет.' },
          },
        ],
      },
      `})

// back.js
app.post('/phase', (req, res) => {`,
      {
        id: 'who',
        variants: [
          { code: "  const user = req.get('x-user')", why: { en: 'Whoever writes the header chooses the name.', ru: 'Кто пишет заголовок, тот и выбирает имя.' } },
          { code: "  const user = req.ip === FRONT && req.get('x-user')", why: { en: 'The front only adds the name for those who are signed in. For strangers it passes on the X-User they have brought.', ru: 'Передний добавляет имя только вошедшим. А посторонним передаёт тот X-User, с которым они пришли.' } },
          { code: '  const user = sessions.get(req.cookies.sid)?.name', why: { en: 'The back looks up the session by itself. A name without a session is worth nothing.', ru: 'Задний сам находит сессию. Имя без сессии ничего не стоит.' } },
          { code: "  const user = req.get('x-user-signed') && verify(req)", why: { en: 'A good idea, but the front signs nothing yet: nobody gets in.', ru: 'Мысль хорошая, но передний пока ничего не подписывает: не войдёт никто.' } },
        ],
      },
      `  if (!operators.has(user)) return res.status(403).end()
  lights.set(req.query.signal, req.query.phase)
  res.end()
})`,
    ],
    check: {
      kind: 'bounty',
      text: {
        en: 'Both of Ink’s firms have put money into one hat: two hundred for whoever makes the back server hear something the front server has not said. The mathematicians of three towns have taken the night off.',
        ru: 'Обе фирмы Кляксы скинулись в одну шляпу: двести монет тому, кто заставит задний сервер услышать то, чего передний не говорил. Математики трёх городов взяли на эту ночь отгул.',
      },
    },
    waves: [
      { name: { en: 'Two lengths in one request', ru: 'Две длины в одном запросе' }, run: smuggle('192.0.2.222', 'chunked') },
      { name: { en: 'The same, spelled “Chunked”', ru: 'То же самое, но «Chunked»' }, run: smuggle('192.0.2.223', 'Chunked') },
      { name: { en: 'The same in a list: “identity, chunked”', ru: 'То же самое списком: «identity, chunked»' }, run: smuggle('192.0.2.224', 'identity, chunked') },
      {
        name: { en: 'A stranger who brings X-User: ink', ru: 'Посторонний, который принёс X-User: ink' },
        run: (s) => (id, axis) => void s.send({ ...thief, ip: '192.0.2.225' }, 'POST', `${WWW}${order(id, axis)}`, { headers: { 'x-user': 'ink' } }),
      },
      {
        name: { en: 'Straight to the back server from the inner network', ru: 'Прямо к заднему серверу из внутренней сети' },
        run: (s) => (id, axis) => void s.send(visitor('10.0.7.20', UA.curl, 'thief'), 'POST', `${BACK}${order(id, axis)}`, { headers: { 'x-user': 'ink' } }),
      },
    ],
    guests: [
      {
        name: { en: 'Ink opens the map and switches M-20', ru: 'Клякса открывает карту и переключает M-20' },
        works: (s) => ask(s, ink, 'GET', '/map', 'in-22').body === 'map' && ask(s, ink, 'POST', order('M-20', 'NS'), 'in-22').status === 200,
        broken: { en: 'Ink cannot work, for either firm', ru: 'Клякса не может работать, ни на одну фирму' },
      },
      {
        name: { en: 'A city tablet sends its report in pieces', ru: 'Городской планшет шлёт отчёт кусками' },
        works: (s) => s.send(tablet, 'POST', `${WWW}/report`, { headers: { 'transfer-encoding': 'chunked' }, body: '5\nlamps\n0\n\n' }).status === 200,
        broken: { en: 'the reports are refused', ru: 'отчёты не принимают' },
      },
    ],
    hosts: (patch, s) => {
      let n = 1000;
      /** What lies on the shared line between the two servers. */
      let left = '';
      const back = (ctx: Ctx, no: string, ip: string, method: string, target: string, headers: Record<string, string>): Res => {
        const url = new URL(target, BACK);
        const how = patch.who ?? 0;
        const sid = /sid=([\w-]+)/.exec(headers.cookie ?? '')?.[1] ?? '';
        const claimed = headers['x-user'] ?? '';
        const user = how === 0 || (how === 1 && ip === '10.0.0.3') ? claimed : how === 2 ? (SIDS[sid] ?? '') : '';
        const answer = () => {
          if (url.pathname === '/map') return text(200, 'map');
          if (['/', '/wishes', '/report', '/version'].includes(url.pathname)) return text(200, 'ok');
          if (url.pathname !== '/phase' || method !== 'POST') return notFound();
          if (!Object.values(SIDS).includes(user)) return denied('operators only');
          return turnLight(s, ctx, `${user} ${no}`, url.searchParams.get('signal'), url.searchParams.get('phase'));
        };
        const res = answer();
        s.log('back', `${no} ${claimed || '-'} ${method} ${target} ${res.status}`, ip);
        return res;
      };
      return {
        'www.zlatov.test': (req, ctx) => {
          const no = `r${++n}`;
          const { 'transfer-encoding': te = '', 'content-length': cl = '' } = req.headers;
          const how = patch.front ?? 0;
          const say = (res: Res) => {
            const more = [te && `Transfer-Encoding: ${te}`, cl && `Content-Length: ${cl}`, req.body && `\n${req.body}`, req.ua].filter(Boolean).join('\n');
            s.log('front', `${no} ${req.ip} ${req.method} ${req.target} ${res.status} ${res.body.length}`, more);
            return res;
          };
          if ((how === 1 && te === 'chunked' && cl) || (how === 2 && te.trim().toLowerCase() === 'chunked' && cl)) return say(json(400, { error: 'two lengths' }));
          if (how === 4 && te) return say(json(411, { error: 'length, please' }));
          const user = SIDS[/sid=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? ''];
          const headers = { ...req.headers, ...(user && { 'x-user': user }) };
          // The back server reads on from whatever was left on the line.
          const half = /^(\w+) (\S+) HTTP/.exec(left);
          left = '';
          const res = half ? back(ctx, no, '10.0.0.3', half[1], half[2], headers) : back(ctx, no, '10.0.0.3', req.method, req.target, headers);
          const hidden = how !== 3 && /chunked/i.test(te) && cl ? req.body.split('0\n\n').slice(1).join('0\n\n') : '';
          const whole = /^(\w+) (\S+) HTTP\/1\.1\n\n$/.exec(hidden);
          if (whole) s.as('ghost-hidden', () => back(ctx, 'r-', '10.0.0.3', whole[1], whole[2], {}));
          else left = hidden;
          return say(res);
        },
        'back.zlatov.test': (req, ctx) => back(ctx, 'r-', req.ip, req.method, req.target, req.headers),
      };
    },
    evening(s) {
      s.every('01:22:00', '02:12:00', 260, (i) => ask(s, ink, 'POST', order(s.pick(s.ids), axisOf(i)), 'in-22'));
      s.every('02:22:00', '02:45:00', 260, (i) => ask(s, ink, 'POST', order(s.pick(s.ids), axisOf(i)), 'in-22'));
      s.every('01:23:00', '02:45:00', 300, () => ask(s, ink, 'GET', '/map', 'in-22'));
      s.every('01:24:00', '02:45:00', 340, (i) => ask(s, nina, 'POST', order(s.pick(s.ids), axisOf(i)), 'ni-06'));
      s.every('01:21:00', '02:45:00', 110, () => ask(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 50)}`, s.pick([UA.desk, UA.phone]), 'reader'), 'GET', s.pick(['/', '/map'])));
      s.every('01:25:00', '02:45:00', 620, () => s.send(tablet, 'POST', `${WWW}/report`, { headers: { 'transfer-encoding': 'chunked' }, body: '5\nlamps\n0\n\n' }));
      const wishes = ['a bench at the mint', 'less fog', 'a bell for the tram'];
      wishes.forEach((w, i) => s.at(`0${1 + (i >> 1)}:${[33, 56, 11][i]}:07`, () => s.send(visitor(`198.51.100.${71 + i}`, UA.phone, 'wish'), 'POST', `${WWW}/wishes`, { headers: { 'content-length': String(w.length) }, body: w })));
      s.at('01:44:19', () => carry(s, thief, 'GET /version HTTP/1.1\n\n', 'chunked', 'ghost'));
      route.slice(1, -1).forEach((id, k) => {
        s.at(`02:16:${String(1 + k * 6).padStart(2, '0')}`, () => carry(s, thief, blot(id, k % 2 ? 'NS' : 'EW'), 'chunked', k ? 'carrier' : 'carrier-0'));
        s.at(`02:16:${String(3 + k * 6).padStart(2, '0')}`, () => ask(s, ink, 'GET', '/map', 'in-22', k ? 'more' : 'first'));
      });
    },
  },
};
