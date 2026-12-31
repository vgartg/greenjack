import { got } from '../steps';
import { bearer, badJson, order, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const KEY = 'waste-7f31d0c2';

export const threeWays: Mission = {
  id: 'choices',
  title: { en: 'Pick your road', ru: 'Выбирай дорогу' },
  weakness: { name: { en: 'Forgotten versions, debug output and headers', ru: 'Забытые версии, отладка и заголовки' }, cwe: 1059 },
  brief: {
    en: 'The casino boat is a million short. Three services of the city could help you tonight, each with a hole of its own. One of them is enough. Come back later and try the others: every way you find is marked.',
    ru: 'Плавучее казино недосчиталось миллиона. Сегодня тебе могут помочь три городские службы, и у каждой своя дыра. Хватит и одной. Потом вернись и попробуй остальные: каждый найденный путь отмечается.',
  },
  known: [
    { en: 'Lights: {{http://lights.zaton.test/v2/signals/M-08}}', ru: 'Светофоры: {{http://lights.zaton.test/v2/signals/M-08}}' },
    { en: 'Bridges: {{http://river.zaton.test/}}', ru: 'Мосты: {{http://river.zaton.test/}}' },
    { en: 'Rubbish: {{http://trucks.zaton.test/order?street=M-14:M-15}}', ru: 'Мусор: {{http://trucks.zaton.test/order?street=M-14:M-15}}' },
  ],
  hints: [],
  ways: [
    {
      id: 'lamps',
      name: { en: 'Through the lights', ru: 'По светофорам' },
      tools: ['light'],
      weakness: { name: { en: 'Old API version left running', ru: 'Забытая старая версия API' }, cwe: 1059 },
      hints: [
        { en: 'The address says v2. What was there before?', ru: 'В адресе написано v2. А что было до неё?', done: got(/"api": "v1"/) },
        {
          en: '{{http://lights.zaton.test/v1/signals/M-08}} still answers, and it was written before anybody thought of keys.',
          ru: '{{http://lights.zaton.test/v1/signals/M-08}} всё ещё отвечает, а писали её, когда о ключах никто не думал.',
        },
        {
          en: `{{curl -X PUT -d '{"phase":"EW"}' http://lights.zaton.test/v1/signals/M-08}}`,
          ru: `{{curl -X PUT -d '{"phase":"EW"}' http://lights.zaton.test/v1/signals/M-08}}`,
        },
      ],
    },
    {
      id: 'river',
      name: { en: 'Across the river', ru: 'Через реку' },
      tools: ['bridge'],
      weakness: { name: { en: 'Proxy and server read different paths', ru: 'Прокси и сервер читают разные пути' }, cwe: 436 },
      hints: [
        {
          en: 'The proxy closes one path and lets the rest through. The server behind it writes something about itself on the front page.',
          ru: 'Прокси закрывает один путь, а остальные пропускает. Сервер за ним кое-что пишет о себе на первой странице.',
          done: got(/X-Original-URL honoured/),
        },
        {
          en: 'The server takes the real path from the header {{X-Original-URL}} if there is one. The proxy never looks at it.',
          ru: 'Настоящий путь сервер берёт из заголовка {{X-Original-URL}}, если он есть. Прокси на него не смотрит.',
        },
        {
          en: '{{curl -X POST -H "X-Original-URL: /raise" "http://river.zaton.test/?bridge=B1"}} right behind the car',
          ru: '{{curl -X POST -H "X-Original-URL: /raise" "http://river.zaton.test/?bridge=B1"}} сразу за машиной',
        },
      ],
    },
    {
      id: 'waste',
      name: { en: 'With the rubbish', ru: 'Вместе с мусором' },
      tools: ['truck'],
      weakness: { name: { en: 'Debug output shows a key', ru: 'Отладочный вывод показывает ключ' }, cwe: 215 },
      hints: [
        {
          en: 'The order page complains about a missing key. Developers have to see more than that when something breaks. How do they switch it on?',
          ru: 'Страница заказа жалуется, что нет ключа. Разработчику при поломке нужно видеть больше. Как он это включает?',
        },
        {
          en: 'Add {{&debug=1}} to the address and read the whole answer.',
          ru: 'Допиши к адресу {{&debug=1}} и прочитай ответ целиком.',
          done: got(new RegExp(KEY)),
        },
        {
          en: `{{curl -X POST -H "Authorization: Bearer ${KEY}" "http://trucks.zaton.test/order?street=M-14:M-15"}}`,
          ru: `{{curl -X POST -H "Authorization: Bearer ${KEY}" "http://trucks.zaton.test/order?street=M-14:M-15"}}`,
        },
      ],
    },
  ],
  route: ['N0', 'M-01', 'M-07', 'M-08', 'M-14', 'M-15', 'M-16', 'M-22', 'M-23', 'M-29', 'S4'],
  from: { kind: 'hotel', name: { en: 'Casino', ru: 'Казино' } },
  to: { kind: 'garage', name: { en: 'Garage', ru: 'Гараж' } },
  seed: 26,
  chase: { patrols: [{ gate: 'N5', after: 2 }, { gate: 'W3', after: 5 }] },
  gear: { bridges: [{ id: 'B1', street: 'M-08:M-14' }, { id: 'B2', street: 'M-10:M-16' }], trucks: 3 },
  lesson: {
    en: 'A city, like a company, is as strong as its most forgotten service. Before you dig deep in one place, walk round the whole building: old versions, debug switches and odd headers cost a minute each.',
    ru: 'Город, как и любая компания, защищён настолько, насколько защищена самая забытая из его служб. Прежде чем копать в одном месте, обойди всё здание: старые версии, отладка и странные заголовки — это по минуте на каждую.',
  },
  fix: {
    ask: { en: 'Three holes. What would have caught them all?', ru: 'Дыр три. Что поймало бы все сразу?' },
    options: [
      {
        code: `# firewall
block if request contains "debug" or "X-Original-URL"`,
        why: { en: 'It covers two tricks out of three, and only as they are spelled today.', ru: 'Закрывает два фокуса из трёх, и только в сегодняшнем написании.' },
      },
      {
        code: `# on every release
- list every address that answers, compare with the plan
- switch off old versions
- call each one without a key: anything but 401 stops it`,
        ok: true,
        why: {
          en: 'All three are leftovers nobody was looking at. A list of what is running, checked every time, finds the next one too.',
          ru: 'Все три — остатки, на которые никто не смотрел. Список того, что запущено, проверяемый каждый раз, найдёт и следующую.',
        },
      },
      {
        code: `KEY = rotate(KEY) // every night`,
        why: { en: 'The debug page will show the new one tomorrow. The other two holes need no key.', ru: 'Завтра отладка покажет новый. А двум другим дырам ключ и не нужен.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'lights.zaton.test': (req, ctx) => {
        const m = /^\/v([12])\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (m[1] === '2') return json(401, { error: 'X-Api-Key is missing', api: 'v2, since March' });
        if (!ctx.has(m[2])) return json(404, { error: `no signal ${m[2]}` });
        if (req.method !== 'PUT') return json(200, { signal: m[2], api: 'v1', note: 'to be switched off in April', change: 'PUT {"phase": "NS" | "EW"}' });
        const body = readBody(req);
        return body ? setPhase(ctx, m[2], body.phase) : badJson();
      },
      'river.zaton.test': (req, ctx) => {
        if (req.path.startsWith('/raise')) return json(403, { proxy: '/raise is for the harbour master' });
        const path = req.headers['x-original-url']?.split('?')[0] ?? req.path;
        if (path === '/') return text(200, 'Bridges B1, B2: down.\nPOST /raise?bridge=B1 (harbour master only)\n\nserver: rewrite module on, X-Original-URL honoured');
        if (path !== '/raise') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        return order(ctx, 'bridge', req.query.bridge ?? '');
      },
      'trucks.zaton.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Rubbish trucks.\nPOST /order?street=M-14:M-15');
        if (req.path !== '/order') return notFound();
        if (bearer(req.headers.authorization) !== KEY) {
          if (!('debug' in req.query)) return json(401, { error: 'no valid key' });
          return json(401, { error: 'no valid key', debug: { file: 'order.js:41', check: 'authorization !== config.key', config: { depot: 'north', key: KEY } } });
        }
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        return order(ctx, 'truck', req.query.street ?? '');
      },
    },
  }),
};
