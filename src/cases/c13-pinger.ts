import { yasen } from '../cities/yasen';
import { json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Ctx } from '../missions/types';
import type { Visitor } from './types';

const DIAG = 'http://diag.yasen.test';

const fitter = visitor('10.0.5.8', UA.desk, 'fitter');
const desk = visitor('10.0.4.17', UA.desk, 'desk');
const thief = visitor('192.0.2.111', UA.curl, 'thief');

const route = ['S2', 'M-27', 'M-21', 'M-15', 'M-14', 'M-08', 'M-07', 'W1'];
const ping = (s: Stage, who: Visitor, host: string, tag?: string) => s.send(who, 'GET', `${DIAG}/ping?host=${encodeURIComponent(host)}`, { tag });
const raid = (ip: string, ...ways: ((order: string) => string)[]) => (s: Stage) => {
  const who = { ...thief, ip };
  const way = ways.find((w) => ping(s, who, w(`lights ${route[1]} EW`)).body.includes('switched'));
  return way ? (id: string, axis: string) => void ping(s, who, way(`lights ${id} ${axis}`)) : false;
};
const semicolon = (order: string) => `10.0.6.4;${order}`;

/** What a shell makes of a line: every command in it, one after another. */
const commands = (line: string) => [...line.matchAll(/\$\(([^)]*)\)|`([^`]*)`/g)].map((m) => m[1] ?? m[2]).concat(line.split(/;|\n|\|\|?|&&?/)).map((x) => x.trim());

export const pinger: Mission = {
  id: 'pinger',
  title: { en: 'Ping and something else', ru: 'Пинг и кое-что ещё' },
  weakness: { name: { en: 'Command injection', ru: 'Инъекция команд' }, cwe: 78 },
  brief: {
    en: 'In the server room of Yasen there is a page that asks a traffic light whether it is still alive. On Monday this page, which cannot switch anything, switched six lights. Nobody had been in the room but the cleaner.',
    ru: 'В серверной Ясеня есть страница, которая спрашивает у светофора, жив ли он. Переключать она ничего не умеет, но в ночь на понедельник переключила шесть светофоров. В серверную за ночь заходили только с тряпкой и ведром.',
  },
  known: [
    { en: 'Signals: what was switched and by which program', ru: 'Светофоры: что переключали и какой программой' },
    { en: 'Commands: every line the server has handed to its shell', ru: 'Команды: каждая строка, которую сервер отдал своей оболочке' },
    { en: 'The fitters ping lights by address, 10.0.6.x, or by name: tram-4.yasen.test', ru: 'Монтёры проверяют светофоры по адресу 10.0.6.x или по имени: tram-4.yasen.test' },
  ],
  hints: [
    {
      en: 'The desk signs as desk. Who else is in the signal log? {{-desk}}',
      ru: 'Диспетчерская подписывается desk. Кто ещё есть в журнале светофоров? {{-desk}}',
      done: found(1),
    },
    {
      en: 'A ping is one command. Look for lines with two: {{lights}}',
      ru: 'Пинг — это одна команда. Ищи строки, где их две: {{lights}}',
      done: found(2),
    },
    {
      en: 'He first tried whether it works at all. Filter by {{192.0.2.111}} and begin at the top.',
      ru: 'Сначала он проверил, выйдет ли вообще. Отфильтруй по {{192.0.2.111}} и начни сверху.',
      done: found(3),
    },
    {
      en: 'A shell knows many ways to begin a second command, and a list will miss one. What if there is no shell at all between the page and ping? The names of the trams still have to work.',
      ru: 'У оболочки много способов начать вторую команду, и какой-нибудь в список не попадёт. А если между страницей и ping вообще не будет оболочки? Имена трамваев при этом должны работать.',
      done: shut,
    },
  ],
  site: nightOf(yasen),
  route,
  from: { kind: 'office', name: { en: 'Town hall', ru: 'Ратуша' } },
  to: { kind: 'museum', name: { en: 'Clock museum', ru: 'Музей часов' } },
  seed: 11,
  lesson: {
    en: 'As long as a line is glued together and handed to a shell, every sign in it can mean something: a semicolon, a pipe, a line break, a dollar with brackets. Start the program directly and give it its arguments as a list. Then the address is only an address, however strange it looks. A page for three fitters also need not be open to the whole world.',
    ru: 'Пока строку склеивают и отдают оболочке, любой знак в ней может что-то значить: точка с запятой, черта, перенос строки, доллар со скобками. Запускай программу напрямую и передавай ей аргументы списком. Тогда адрес останется просто адресом, как бы странно он ни выглядел. И странице для трёх монтёров незачем быть открытой всему миру.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'shell', name: { en: 'Commands', ru: 'Команды' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which light did the ping page switch first?', ru: 'Какой светофор страница с пингом переключила первым?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'The same page, but not its first.', ru: 'Страница та же, но это уже не первый.' },
          '*': { en: 'The desk at work.', ru: 'Это работает диспетчерская.' },
        },
        told: { en: 'the lights were switched by diag, a page that can only ask', ru: 'переключала diag, страница, которая умеет только спрашивать' },
      },
      {
        ask: { en: 'Show a line in which ping was not alone and a light obeyed.', ru: 'Покажи строку, где ping был не один и светофор послушался.' },
        log: 'shell',
        right: ['first', 'more'],
        wrong: {
          'try-0': { en: 'Not alone, right, but this only asks who he is. No light is switched.', ru: 'Верно, не один, но это только вопрос «кто я». Светофоры тут ни при чём.' },
          try: { en: 'Not alone, right, but here he is only looking round.', ru: 'Верно, не один, но здесь он только осматривается.' },
          '*': { en: 'One ping, one address. That is how it should look.', ru: 'Один ping, один адрес. Так и должно быть.' },
        },
        told: { en: 'after the semicolon came a second command', ru: 'после точки с запятой шла вторая команда' },
      },
      {
        ask: { en: 'Where did he try this for the first time?', ru: 'Где он попробовал это впервые?' },
        log: 'access',
        right: ['try-0'],
        wrong: {
          hello: { en: 'Here he uses the page as it is meant.', ru: 'Здесь он пользуется страницей, как положено.' },
          try: { en: 'This is the second try.', ru: 'Это уже вторая попытка.' },
          first: { en: 'By now he knows that it works.', ru: 'Тут он уже знает, что это работает.' },
          more: { en: 'By now he knows that it works.', ru: 'Тут он уже знает, что это работает.' },
          '*': { en: 'A fitter from the inner network.', ru: 'Это монтёр из внутренней сети.' },
        },
        told: { en: 'he asked the server who it was: ;id', ru: 'он спросил у сервера, кто он такой: ;id' },
      },
    ],
    file: 'diag.js',
    code: [
      `app.get('/ping', (req, res) => {
  let host = req.query.host`,
      {
        id: 'ping',
        variants: [
          { code: "  exec('ping -c1 ' + host, reply(res))", why: { en: 'The shell reads the line and runs everything it finds there.', ru: 'Оболочка читает строку и выполняет всё, что в ней найдёт.' } },
          {
            code: `  host = host.replaceAll(';', '')
  exec('ping -c1 ' + host, reply(res))`,
            why: { en: 'Without the semicolon he takes the pipe.', ru: 'Нет точки с запятой, он берёт вертикальную черту.' },
          },
          {
            code: `  if (/[;|&]/.test(host)) return res.status(400).end()
  exec('ping -c1 ' + host, reply(res))`,
            why: { en: 'A line break (%0A) starts a new command too, and so do $( ).', ru: 'Перенос строки (%0A) тоже начинает новую команду, и $( ) тоже.' },
          },
          {
            code: "  execFile('ping', ['-c1', '--', host], reply(res))",
            why: { en: 'No shell, no second command. The address goes to ping in one piece.', ru: 'Нет оболочки, нет и второй команды. Адрес попадает в ping целиком.' },
          },
          {
            code: `  if (!/^10\\.0\\.\\d+\\.\\d+$/.test(host)) return res.status(400).end()
  exec('ping -c1 ' + host, reply(res))`,
            why: { en: 'Only addresses get through, and the trams have names.', ru: 'Проходят только адреса, а у трамваев имена.' },
          },
        ],
      },
      '})',
    ],
    check: {
      kind: 'bounty',
      text: {
        en: 'Yasen has put up a reward: a clock from the museum for whoever makes the ping page say anything but pong. Half of the technical college has not gone to bed.',
        ru: 'Ясень объявил награду: часы из музея тому, кто заставит страницу сказать что-нибудь, кроме pong. Половина техникума не ложилась.',
      },
    },
    waves: [
      { name: { en: 'A semicolon', ru: 'Точка с запятой' }, run: raid('192.0.2.111', semicolon) },
      { name: { en: 'A pipe', ru: 'Вертикальная черта' }, run: raid('192.0.2.112', (x) => `10.0.6.4|${x}`) },
      { name: { en: 'A line break', ru: 'Перенос строки' }, run: raid('192.0.2.113', (x) => `10.0.6.4\n${x}`) },
      { name: { en: 'A dollar and brackets', ru: 'Доллар и скобки' }, run: raid('192.0.2.114', (x) => `$(${x})`) },
    ],
    guests: [
      {
        name: { en: 'A fitter pings 10.0.6.4', ru: 'Монтёр проверяет 10.0.6.4' },
        works: (s) => ping(s, fitter, '10.0.6.4').body.includes('pong'),
        broken: { en: 'the page no longer answers', ru: 'страница больше не отвечает' },
      },
      {
        name: { en: 'A fitter pings tram-4.yasen.test', ru: 'Монтёр проверяет tram-4.yasen.test' },
        works: (s) => ping(s, fitter, 'tram-4.yasen.test').body.includes('pong'),
        broken: { en: 'trams can no longer be checked', ru: 'трамваи больше не проверить' },
      },
    ],
    hosts: (patch, s) => {
      const run = (ctx: Ctx, one: string) => {
        const [name, ...args] = one.split(/\s+/);
        if (name === 'ping') return 'pong';
        if (name === 'id') return 'uid=33(diag)';
        if (name === 'ls') return 'diag.js lights ping';
        if (name === 'lights') return turnLight(s, ctx, 'diag', args[0], args[1]).status === 200 ? 'switched' : 'usage: lights M-01 NS';
        return '';
      };
      return {
        'diag.yasen.test': logged(s, 'access', (req, ctx) => {
          if (req.path !== '/ping') return notFound();
          let host = req.query.host ?? '';
          const how = patch.ping ?? 0;
          if (how === 1) host = host.replaceAll(';', '');
          if (how === 2 && /[;|&]/.test(host)) return json(400, { error: 'bad host' });
          if (how === 4 && !/^10\.0\.\d+\.\d+$/.test(host)) return json(400, { error: 'bad host' });
          s.log('shell', `${how === 3 ? 'exec' : 'sh -c'} ping -c1 ${host.replaceAll('\n', '\\n')}`, `pid ${4100 + Math.floor(s.now % 900)}, user diag`);
          if (how === 3) return json(200, { out: /^[\w.-]+$/.test(host) ? 'pong' : 'unknown host' });
          return json(200, { out: commands(`ping -c1 ${host}`).map((x) => run(ctx, x)).join(' ') });
        }),
        'desk.yasen.test': (req, ctx) => {
          if (tokenOf(req) !== 'desk-8') return need('a key');
          const { signal, phase } = form(req);
          return turnLight(s, ctx, 'desk', signal, phase);
        },
      };
    },
    evening(s) {
      s.every('01:22:00', '02:45:00', 180, (i) => s.send(desk, 'POST', 'http://desk.yasen.test/phase', { headers: auth('desk-8'), body: JSON.stringify({ signal: s.pick(s.ids), phase: axisOf(i) }) }));
      const hosts = ['10.0.6.4', '10.0.6.11', '10.0.6.17', '10.0.6.30', 'tram-4.yasen.test', 'tram-7.yasen.test', 'posts.yasen.test'];
      s.every('01:21:00', '02:45:00', 80, () => ping(s, visitor(s.pick(['10.0.5.8', '10.0.5.9', '10.0.5.12']), UA.desk, 'fitter'), s.pick(hosts)));
      s.at('01:47:09', () => ping(s, thief, '10.0.6.4', 'hello'));
      s.at('01:48:22', () => ping(s, thief, '10.0.6.4;id', 'try-0'));
      s.at('01:49:03', () => ping(s, thief, '10.0.6.4;ls', 'try'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:16:${String(2 + k * 6).padStart(2, '0')}`, () => ping(s, thief, semicolon(`lights ${id} ${k % 2 ? 'NS' : 'EW'}`), k ? 'more' : 'first')));
    },
  },
};
