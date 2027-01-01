import { zlatov } from '../cities/zlatov';
import { json, makeReq, notFound, text } from '../net/http';
import { setPhase } from '../missions/common';
import type { Mission } from '../missions/types';
import { axisOf, found, nightOf, shut, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { CaseHost, Visitor } from './types';

const CAMS = 'http://cams.zlatov.test';
const CTRL = '10.20.0.2';
const LIST: Record<string, string> = { '1': 'http://cam-1.lan/now.jpg', '3': 'http://cam-3.lan/now.jpg', '8': 'http://cam-8.lan/now.jpg' };
/** The clock of the controller was never told about the time zone. */
const UTC = -3 * 3600;

const press = visitor('198.51.100.9', UA.desk, 'press');
const thief = visitor('203.0.113.50', UA.script, 'thief');

const route = ['W1', 'M-07', 'M-08', 'M-14', 'M-15', 'M-21', 'M-22', 'M-23', 'M-24', 'E3'];

/** Pages outside the city: pictures of a newspaper, and a service that shortens addresses for anybody. */
const short = new Map<string, string>();
const outside: Record<string, (path: string) => { to?: string } | null> = {
  'img.press.test': () => ({}),
  'go.test': (path) => ({ to: short.get(path) }),
};

const snapshot = (s: Stage, who: Visitor, url: string, tag?: string) => s.send(who, 'GET', `${CAMS}/snapshot?url=${encodeURIComponent(url)}`, { tag });
/** Attacks differ only in how the address of the controller is written. */
const through = (host: string) => (s: Stage) => (id: string, axis: string) => void snapshot(s, thief, `http://${host}/set?node=${id}&phase=${axis}`);

/** What a browser or a server makes of the part between the slashes. */
function resolveHost(host: string): string {
  const name = host.slice(host.lastIndexOf('@') + 1).replace(/:80$/, '');
  if (!/^\d+$/.test(name)) return name === 'ctrl.lan' ? CTRL : name;
  const n = Number(name);
  return [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255].join('.');
}

export const clocks: Mission = {
  id: 'clocks',
  title: { en: 'Two clocks', ru: 'Двое часов' },
  weakness: { name: { en: 'Server-side request forgery (SSRF)', ru: 'Подделка запросов от имени сервера (SSRF)' }, cwe: 918 },
  brief: {
    en: 'The controller in Zlatov is not connected to the internet at all. Yet somebody outside switched its lights tonight, and its log blames a neighbour: the harmless server with the street cameras.',
    ru: 'Контроллер в Златове вообще не подключён к интернету. И всё же этой ночью его светофоры переключал кто-то снаружи, а журнал винит соседа: безобидный сервер с уличными камерами.',
  },
  known: [
    { en: 'Controller, 10.20.0.2: lives in the inner network', ru: 'Контроллер, 10.20.0.2: стоит во внутренней сети' },
    { en: 'Cameras: a public site, its server is 10.20.0.5 inside', ru: 'Камеры: открытый сайт, изнутри его сервер виден как 10.20.0.5' },
    { en: 'Nobody has ever compared their clocks', ru: 'Их часы никто никогда не сверял' },
  ],
  hints: [
    {
      en: 'The schedule at 10.20.0.9 switches lights all night, that is its job. Take it away, and the checks too: {{/set -10.20.0.9}}',
      ru: 'Расписание на 10.20.0.9 переключает светофоры всю ночь, это его работа. Убери его: {{/set -10.20.0.9}}',
      done: found(1),
    },
    {
      en: 'The controller counts in UTC and the cameras in local time, three hours later. Add three hours and compare minutes and seconds.',
      ru: 'Контроллер считает по UTC, а камеры по местному времени, на три часа больше. Прибавь три часа и сравни минуты и секунды.',
      done: found(2),
    },
    {
      en: 'Filter by the address you have just found: {{203.0.113.50}}. What did he open first?',
      ru: 'Отфильтруй по адресу, который только что нашёл: {{203.0.113.50}}. Что он открыл первым?',
      done: found(3),
    },
    {
      en: 'One address can be written in a dozen ways, and a harmless one can send the server further. Let the visitor name a camera and not an address.',
      ru: 'Один и тот же адрес можно записать десятком способов, а безобидный может отправить сервер дальше. Пусть гость называет камеру, а не адрес.',
      done: shut,
    },
  ],
  site: nightOf(zlatov),
  route,
  from: { kind: 'bank', name: { en: 'City Bank', ru: 'Горбанк' } },
  to: { kind: 'garage', name: { en: 'Garage', ru: 'Гараж' } },
  seed: 13,
  lesson: {
    en: 'A server that opens any address for a visitor is a door into the inner network, and there the log shows the server and not the visitor. To find him, put two logs side by side and mind the clocks. This is why servers should all keep the same time. Lists of forbidden addresses leak; a short list of allowed ones does not.',
    ru: 'Сервер, который открывает для гостя любой адрес, — это дверь во внутреннюю сеть. Там в журнале будет виден сервер, а не гость. Чтобы найти гостя, сложи два журнала и не забудь про часы: поэтому серверам и ставят одно время на всех. Списки запрещённых адресов протекают, а короткий список разрешённых — нет.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'ctrl', name: { en: 'Controller', ru: 'Контроллер' } },
      { id: 'cams', name: { en: 'Cameras', ru: 'Камеры' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched from outside the schedule?', ru: 'Какой светофор первым переключили не по расписанию?' },
        log: 'ctrl',
        right: ['first'],
        wrong: {
          plan: { en: 'The schedule at 10.20.0.9 does this every night.', ru: 'Это расписание на 10.20.0.9, оно делает так каждую ночь.' },
          check: { en: 'The camera server asks whether the controller is alive. It switches nothing.', ru: 'Сервер камер проверяет, жив ли контроллер. Он ничего не переключает.' },
          more: { en: 'One of them, but not the first.', ru: 'Один из них, но не первый.' },
          '*': { en: 'The camera server came by, but no light was switched here.', ru: 'Сервер камер заходил, но светофор тут не переключился.' },
        },
        told: { en: 'the command came from the camera server', ru: 'команда пришла с сервера камер' },
      },
      {
        ask: { en: 'Cameras do not think for themselves. Which visitor’s request caused that command?', ru: 'Камеры сами ничего не решают. Какой запрос гостя вызвал эту команду?' },
        log: 'cams',
        right: ['first'],
        wrong: {
          press: { en: 'The newspaper loads its own pictures. Nothing happens at the controller at that second.', ru: 'Газета грузит свои картинки. У контроллера в эту секунду тихо.' },
          cam: { en: 'A real camera for a real visitor.', ru: 'Настоящая камера для настоящего зрителя.' },
          more: { en: 'The right visitor, but this one belongs to another light. Compare the seconds.', ru: 'Гость тот, но это уже другой светофор. Сверь секунды.' },
          probe: { en: 'He is only trying it out here. At this moment no light was switched.', ru: 'Здесь он только пробует. В этот момент ни один светофор не переключился.' },
          'probe-0': { en: 'He is only trying it out here. At this moment no light was switched.', ru: 'Здесь он только пробует. В этот момент ни один светофор не переключился.' },
        },
        told: { en: 'a short link led the server to the controller', ru: 'короткая ссылка увела сервер к контроллеру' },
      },
      {
        ask: { en: 'When did he notice that the server opens foreign addresses? Find his first try.', ru: 'Когда он заметил, что сервер ходит по чужим адресам? Найди его первую пробу.' },
        log: 'cams',
        right: ['probe-0'],
        wrong: {
          probe: { en: 'By now he already knows it works.', ru: 'К этому моменту он уже знает, что это работает.' },
          press: { en: 'That is the newspaper, it does this every day.', ru: 'Это газета, она так делает каждый день.' },
          cam: { en: 'Just a viewer.', ru: 'Просто зритель.' },
          first: { en: 'Here he is already driving.', ru: 'Тут он уже ведёт машину.' },
          more: { en: 'Here he is already driving.', ru: 'Тут он уже ведёт машину.' },
        },
        told: { en: 'the server fetched a page of his own', ru: 'сервер послушно открыл его страницу' },
      },
    ],
    file: 'snapshot.js',
    code: [
      `app.get('/snapshot', async (req, res) => {`,
      {
        id: 'address',
        variants: [
          { code: 'const { url } = req.query', why: { en: 'Any address, inner ones included.', ru: 'Любой адрес, в том числе внутренний.' } },
          {
            code: `const { url } = req.query
  if (url.includes('${CTRL}')) return res.status(403).end()`,
            why: { en: 'The same address is also the number 169082882.', ru: 'Тот же адрес можно записать числом: 169082882.' },
          },
          {
            code: `const { url } = req.query
  if (!url.startsWith('http://cam')) return res.status(403).end()`,
            why: { en: 'http://cam-3.lan@10.20.0.2/ begins just as well: what stands before @ is only a user name.', ru: 'http://cam-3.lan@10.20.0.2/ начинается так же: всё, что до @, лишь имя пользователя.' },
          },
          {
            code: `const url = CAMERAS[req.query.cam]
  if (!url) return res.status(404).end()`,
            why: { en: 'The visitor names a camera, the address stays with the server.', ru: 'Гость называет камеру, а адрес остаётся у сервера.' },
          },
        ],
      },
      {
        id: 'hops',
        variants: [
          { code: '  const page = await fetch(url)', why: { en: 'The server follows a redirect wherever it leads.', ru: 'Сервер идёт по перенаправлению, куда бы оно ни вело.' } },
          {
            code: `  const page = await fetch(url, { redirect: 'error' })`,
            why: { en: 'Short links no longer work. A good second lock.', ru: 'Короткие ссылки больше не сработают. Хороший второй замок.' },
          },
        ],
      },
      `  res.send(await page.blob())
})`,
    ],
    check: {
      kind: 'drill',
      text: {
        en: 'Zlatov has hired two testers for one night. They have a white car, a signed paper and permission to break in by any address they like.',
        ru: 'Златов нанял на одну ночь двух проверяющих. У них белая машина, бумага с подписью и право ломиться через любой адрес.',
      },
    },
    waves: [
      {
        name: { en: 'Through a short link', ru: 'Через короткую ссылку' },
        run: (s) => (id, axis) => {
          short.set(`/${id}${axis}`, `http://${CTRL}/set?node=${id}&phase=${axis}`);
          snapshot(s, thief, `http://go.test/${id}${axis}`);
        },
      },
      { name: { en: 'Straight to 10.20.0.2', ru: 'Прямо на 10.20.0.2' }, run: through(CTRL) },
      { name: { en: 'The address as one number', ru: 'Адрес одним числом' }, run: through('169082882') },
      { name: { en: 'A camera name before the @', ru: 'Имя камеры перед @' }, run: through(`cam-3.lan@${CTRL}`) },
    ],
    guests: [
      {
        name: { en: 'A viewer opens camera 3', ru: 'Зритель открывает камеру 3' },
        works: (s) => s.send(visitor('198.51.100.70', UA.phone, 'cam'), 'GET', `${CAMS}/snapshot?cam=3&url=${encodeURIComponent(LIST['3'])}`).status === 200,
        broken: { en: 'the picture is gone', ru: 'картинки больше нет' },
      },
    ],
    hosts: (patch, s) => {
      const ctrl: CaseHost = (req, ctx) => {
        const res =
          req.path === '/set' ? setPhase(ctx, req.query.node ?? '', req.query.phase) : req.path === '/status' ? json(200, { alive: true }) : notFound();
        s.log('ctrl', `${req.ip} GET ${req.target} ${res.status}`, '', UTC);
        return res;
      };
      const open = (url: string, ctx: Parameters<CaseHost>[1], hops = 0): { status: number; body: string } => {
        let req;
        try {
          req = makeReq('GET', url);
        } catch {
          return { status: 400, body: 'bad address' };
        }
        const host = resolveHost(req.host);
        if (host === CTRL) return ctrl({ ...req, ip: '10.20.0.5', ua: 'snapshot' }, ctx);
        if (/^cam-\d\.lan$/.test(host)) return { status: 200, body: '[jpeg, 48 KB: an empty street]' };
        const page = Object.hasOwn(outside, host) ? outside[host](req.path) : null;
        if (!page) return { status: 502, body: 'cannot reach it' };
        if (!page.to) return { status: 200, body: '[jpeg, 12 KB]' };
        return patch.hops || hops > 3 ? { status: 502, body: 'redirects are off' } : open(page.to, ctx, hops + 1);
      };
      return {
        'ctrl.lan': ctrl,
        'cams.zlatov.test': logged(s, 'cams', (req, ctx) => {
          if (req.path !== '/snapshot') return notFound();
          let url = req.query.url ?? '';
          if (patch.address === 1 && url.includes(CTRL)) return text(403, 'not there');
          if (patch.address === 2 && !url.startsWith('http://cam')) return text(403, 'cameras only');
          if (patch.address === 3) {
            const cam = req.query.cam ?? '';
            if (!Object.hasOwn(LIST, cam)) return notFound();
            url = LIST[cam];
          }
          const { status, body } = open(url, ctx);
          return text(status, body);
        }),
      };
    },
    evening(s) {
      const plan = visitor('10.20.0.9', 'schedule', 'plan');
      const check = visitor('10.20.0.5', 'snapshot', 'check');
      s.every('01:20:00', '02:45:00', 95, (i) => s.send(plan, 'GET', `http://ctrl.lan/set?node=${s.pick(s.ids)}&phase=${axisOf(i)}`));
      s.every('01:20:30', '02:45:00', 180, () => s.send(check, 'GET', 'http://ctrl.lan/status'));
      s.every('01:20:00', '02:45:00', 70, (i) => snapshot(s, visitor(`198.51.100.${60 + Math.floor(s.rnd() * 30)}`, i % 2 ? UA.phone : UA.desk, 'cam'), LIST[s.pick(['1', '3', '8'])]));
      s.every('01:22:00', '02:45:00', 190, (i) => snapshot(s, press, `http://img.press.test/night/${400 + i}.jpg`));
      for (const time of ['02:20:11', '02:20:19', '02:20:33', '02:20:47']) s.at(time, () => snapshot(s, press, `http://img.press.test/live/${time.slice(6)}.jpg`));
      const link = (path: string, to?: string) => {
        if (to) short.set(path, to);
        return `http://go.test${path}`;
      };
      s.at('01:48:36', () => snapshot(s, thief, link('/hello'), 'probe-0'));
      s.at('01:57:02', () => snapshot(s, thief, link('/s1', `http://${CTRL}/status`), 'probe'));
      s.at('01:58:20', () => snapshot(s, thief, link('/s2', `http://${CTRL}/set`), 'probe'));
      route.slice(1, -1).forEach((id, k) =>
        s.at(`02:20:${String(8 + k * 5).padStart(2, '0')}`, () =>
          snapshot(s, thief, link(`/a${k + 1}`, `http://${CTRL}/set?node=${id}&phase=${k % 2 ? 'NS' : 'EW'}`), k ? 'more' : 'first'),
        ),
      );
    },
  },
};
