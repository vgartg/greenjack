import { got, sent } from '../steps';
import { setPhase } from '../common';
import { json, notFound, readBody, text, type Req, type Res } from '../../net/http';
import type { Mission } from '../types';

const KEY = 'cabinet-27be90';

export const plan: Mission = {
  id: 'plan',
  title: { en: 'The plan for everybody', ru: 'План для всех' },
  weakness: { name: { en: 'Web cache poisoning', ru: 'Отравление кэша' }, cwe: 349 },
  brief: {
    en: 'Every cabinet in Polyn fetches the plan for the day from one address and then reports for duty, with its key, where the plan tells it to. There are many cabinets and one weak server, so a cache stands in front: the first answer goes to everybody.',
    ru: 'Каждый шкаф управления в Полыни берёт план на день по одному адресу, а потом докладывает о себе, вместе с ключом, туда, куда велит план. Шкафов много, а сервер слабый, поэтому впереди стоит кэш: первый ответ достаётся всем.',
  },
  known: [
    { en: 'The plan: {{curl -i http://plan.polyn.test/today}}', ru: 'План: {{curl -i http://plan.polyn.test/today}}' },
    { en: 'Wake the cabinets up: {{curl -X POST http://plan.polyn.test/wake}}', ru: 'Разбудить шкафы: {{curl -X POST http://plan.polyn.test/wake}}' },
    { en: 'A mailbox of your own, which shows everything sent to it: {{http://catch.test/}}', ru: 'Твой почтовый ящик, он показывает всё, что в него прислали: {{http://catch.test/}}' },
    { en: 'The lights: POST /lights, body signal=M-06&phase=EW, header X-Key', ru: 'Светофоры: POST /lights, тело signal=M-06&phase=EW, заголовок X-Key' },
  ],
  hints: [
    {
      en: 'The plan contains a whole address. How does the server know its own name? Behind a proxy it is often told in a header: {{curl -i -H "X-Forwarded-Host: hello.test" http://plan.polyn.test/today?try=1}} The tail ?try=1 keeps your experiments apart from the real plan.',
      ru: 'В плане стоит полный адрес. Откуда сервер знает своё имя? За прокси ему часто подсказывают в заголовке: {{curl -i -H "X-Forwarded-Host: hello.test" http://plan.polyn.test/today?try=1}} Хвост ?try=1 отделяет твои опыты от настоящего плана.',
      done: (a) => sent(/x-forwarded-host/i)(a) && got(/report_to/)(a),
    },
    {
      en: 'The cache tells addresses apart but does not look at that header. So an answer made for you will be given to everybody. Only the shelf is taken: x-cache says HIT. Caches often let a visitor ask for a fresh answer with {{Cache-Control: no-cache}}.',
      ru: 'Кэш различает адреса, а на этот заголовок не смотрит. Значит, ответ, сделанный для тебя, достанется всем. Только место занято: в x-cache стоит HIT. Часто кэш позволяет попросить свежий ответ заголовком {{Cache-Control: no-cache}}.',
      done: (a) => sent(/cache-control: no-cache/i)(a) && sent(/x-forwarded-host/i)(a),
    },
    {
      en: 'Put your mailbox into the plan: {{curl -H "X-Forwarded-Host: catch.test" -H "Cache-Control: no-cache" http://plan.polyn.test/today}} Wake the cabinets up, {{curl -X POST http://plan.polyn.test/wake}}, and open the mailbox: {{http://catch.test/}}',
      ru: 'Впиши в план свой ящик: {{curl -H "X-Forwarded-Host: catch.test" -H "Cache-Control: no-cache" http://plan.polyn.test/today}} Разбуди шкафы, {{curl -X POST http://plan.polyn.test/wake}}, и открой ящик: {{http://catch.test/}}',
      done: got(new RegExp(KEY)),
    },
    {
      en: `{{curl -H "X-Key: ${KEY}" -d "signal=M-06&phase=EW" http://plan.polyn.test/lights}}`,
      ru: `{{curl -H "X-Key: ${KEY}" -d "signal=M-06&phase=EW" http://plan.polyn.test/lights}}`,
    },
  ],
  route: ['E0', 'M-06', 'M-05', 'M-04', 'M-03', 'M-02', 'M-08', 'M-14', 'M-20', 'M-19', 'W3'],
  from: { kind: 'depot', name: { en: 'Camel depot', ru: 'Верблюжье депо' } },
  to: { kind: 'hideout', name: { en: 'Old well', ru: 'Старый колодец' } },
  seed: 6,
  lesson: {
    en: 'You sent one request, and the cache repeated its answer to the whole city. Look for headers that change the answer but are not part of the cache\'s key: X-Forwarded-Host, X-Forwarded-Scheme, X-Original-URL. Always add a tail like ?try=1 on a real site, or real visitors will get your experiment.',
    ru: 'Ты отправил(а) один запрос, а кэш повторил ответ всему городу. Ищи заголовки, которые меняют ответ, но не входят в ключ кэша: X-Forwarded-Host, X-Forwarded-Scheme, X-Original-URL. На настоящем сайте всегда добавляй хвост вроде ?try=1, иначе твой опыт достанется живым посетителям.',
  },
  fix: {
    ask: { en: 'What makes the plan safe to share?', ru: 'Как сделать план безопасным для общей полки?' },
    options: [
      {
        code: `cache.ttl = 10; // seconds instead of an hour`,
        why: { en: 'Ten seconds are enough: whoever can poison the shelf once can do it six times a minute.', ru: 'Десяти секунд хватит: кто отравил полку один раз, сделает это и шесть раз в минуту.' },
      },
      {
        code: `if (/catch|evil/.test(req.get('X-Forwarded-Host')))
  return res.sendStatus(400);`,
        why: { en: 'The next mailbox will have another name.', ru: 'Следующий ящик назовут иначе.' },
      },
      {
        code: `const BASE = process.env.PUBLIC_URL;      // not from the request
res.json({ ...plan, report_to: BASE + '/report' });
# proxy: request_header del X-Forwarded-Host`,
        ok: true,
        why: {
          en: 'The server takes its name from its own settings, so no request can change an answer that others will get. The proxy drops the header from outside as well.',
          ru: 'Своё имя сервер берёт из своих же настроек, и никакой запрос не изменит ответ, который достанется другим. А прокси ещё и выбрасывает такой заголовок, если он пришёл снаружи.',
        },
      },
    ],
  },
  create: () => {
    const kept = new Map<string, Res>();
    let box: string[] = [];
    const site = (req: Req): Res => {
      const host = req.headers['x-forwarded-host'] || 'plan.polyn.test';
      return json(200, { day: 'market day', greens: 'long in the morning, short at noon', report_to: `http://${host.slice(0, 100)}/report` });
    };
    const front = (req: Req): Res => {
      const old = kept.get(req.target);
      if (old && !/no-cache/i.test(req.headers['cache-control'] ?? '')) return { ...old, headers: { ...old.headers, 'x-cache': 'HIT' } };
      const res = site(req);
      if (kept.size >= 100 && !kept.has(req.target)) kept.delete([...kept.keys()].find((k) => k !== '/today')!);
      kept.set(req.target, res);
      return { ...res, headers: { ...res.headers, 'x-cache': 'MISS' } };
    };
    front({ method: 'GET', host: 'plan.polyn.test', path: '/today', target: '/today', query: {}, headers: {}, body: '' });
    return {
      hosts: {
        'plan.polyn.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Plans for the cabinets.\nGET  /today\nPOST /wake    all cabinets fetch the plan and report\nPOST /report  for cabinets only\nPOST /lights  signal, phase, with X-Key');
          if (req.path === '/today') return req.method === 'GET' ? front(req) : json(405, { error: 'use GET' });
          if (!['/wake', '/report', '/lights'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (req.path === '/report') return json(req.headers['x-key'] === KEY ? 200 : 401, {});
          if (req.path === '/wake') {
            const to = String(JSON.parse(kept.get('/today')!.body).report_to);
            const mine = /^http:\/\/catch\.test(:80)?\//.test(to);
            if (mine) box = [...box, `POST /report\nX-Key: ${KEY}\n\n30 cabinets of Polyn are on duty`].slice(-5);
            return text(200, `30 cabinets have read the plan and reported to ${to}${mine || to.startsWith('http://plan.polyn.test/') ? '' : ', but nobody answers there'}`);
          }
          if (req.headers['x-key'] !== KEY) return json(401, { error: 'no such key' });
          const body = readBody(req) ?? {};
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
        'catch.test': (req) => (req.path === '/' ? text(200, box.join('\n\n') || 'The mailbox is empty.') : text(200, 'ok')),
      },
    };
  },
};
