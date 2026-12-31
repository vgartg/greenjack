import { got } from '../steps';
import { badJson, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const alarm: Mission = {
  id: 'alarm',
  title: { en: 'Getaway', ru: 'Отрыв' },
  weakness: { name: { en: 'Permission tied to the request method', ru: 'Право привязано к методу запроса' }, cwe: 650 },
  brief: {
    en: 'The City Bank is short of a few gold bars, and an orange car stands at its back door. The crew has everything but a road. You sit in a café with a laptop. Patrols in Zlatov stop at red like everybody else: the mayor insists.',
    ru: 'В Горбанке не хватает нескольких слитков, а у чёрного хода стоит оранжевая машина. У команды есть всё, кроме дороги. Ты сидишь в кафе с ноутбуком. Патрули в Златове стоят на красный, как все: мэр настоял.',
  },
  known: [
    { en: 'Signals: {{http://lights.zlatov.test/signals/M-07}}', ru: 'Светофоры: {{http://lights.zlatov.test/signals/M-07}}' },
    { en: 'What the service can do: {{http://lights.zlatov.test/help}}', ru: 'Что умеет служба: {{http://lights.zlatov.test/help}}' },
    {
      en: 'Give the car green, then turn the same light across: a patrol behind it gets red, and so do the drivers in front of the patrol.',
      ru: 'Дай машине зелёный, потом поверни тот же светофор поперёк: патрулю сзади достанется красный, как и водителям перед ним.',
    },
  ],
  hints: [
    {
      en: 'Reading is open to all, writing is refused by the proxy. How does the proxy know that a request writes?',
      ru: 'Читать можно всем, писать не даёт прокси. А как прокси понимает, что запрос пишет?',
      done: got(/X-HTTP-Method-Override is supported/),
    },
    {
      en: 'Old browsers knew only GET and POST, so many frameworks accept the real method in a header: {{X-HTTP-Method-Override}}. The help page mentions it.',
      ru: 'Старые браузеры знали только GET и POST, поэтому многие фреймворки принимают настоящий метод в заголовке: {{X-HTTP-Method-Override}}. На странице справки он упомянут.',
    },
    {
      en: '{{curl -H "X-HTTP-Method-Override: PUT" "http://lights.zlatov.test/signals/M-07?phase=EW"}}',
      ru: '{{curl -H "X-HTTP-Method-Override: PUT" "http://lights.zlatov.test/signals/M-07?phase=EW"}}',
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-14', 'M-15', 'M-21', 'M-22', 'M-23', 'M-24', 'E3'],
  from: { kind: 'bank', name: { en: 'City Bank', ru: 'Горбанк' } },
  to: { kind: 'garage', name: { en: 'Garage', ru: 'Гараж' } },
  seed: 13,
  chase: {
    patrols: [
      { gate: 'W3', after: 4 },
      { gate: 'S1', after: 7 },
    ],
  },
  lesson: {
    en: 'Two programs read one request and understood it differently: the proxy saw a GET, the service saw a PUT. Look for such gaps wherever one part checks and another part acts: methods, paths, repeated parameters, encodings.',
    ru: 'Две программы прочитали один запрос и поняли его по-разному: прокси увидел GET, а служба — PUT. Ищи такие зазоры везде, где один проверяет, а другой исполняет: методы, пути, повторы параметров, кодировки.',
  },
  fix: {
    ask: { en: 'Where should the permission be checked?', ru: 'Где проверять право?' },
    options: [
      {
        code: `# proxy
if ($http_x_http_method_override) { return 403; }`,
        why: {
          en: 'There are also X-Method-Override, X-HTTP-Method and _method in the address.',
          ru: 'Есть ещё X-Method-Override, X-HTTP-Method и _method в адресе.',
        },
      },
      {
        code: `// service
app.disable('method-override')
app.put('/signals/:id', requireOperator, setPhase)`,
        ok: true,
        why: {
          en: 'The one who acts is the one who checks. Then it does not matter what the proxy has understood.',
          ru: 'Проверяет тот, кто исполняет. Тогда уже неважно, что понял прокси.',
        },
      },
      {
        code: `# proxy: allow only the methods we know
limit_except GET POST { deny all; }`,
        why: { en: 'The attack is a GET. It passes.', ru: 'Атака — это GET. Она проходит.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'lights.zlatov.test': (req, ctx) => {
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
          return json(403, { error: `proxy: ${req.method} is for operators, others may GET` });
        }
        if (req.path === '/help') {
          return text(
            200,
            'GET  /signals/M-01             state\nPUT  /signals/M-01?phase=NS    switch, or a JSON body {"phase":"NS"}\n\nFor old terminals: X-HTTP-Method-Override is supported.',
          );
        }
        const m = /^\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (!ctx.has(m[1])) return json(404, { error: `no signal ${m[1]}` });
        const method = (req.headers['x-http-method-override'] ?? req.method).toUpperCase();
        if (method !== 'PUT') return json(200, { signal: m[1], change: `PUT ${req.path}?phase=NS|EW` });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], req.query.phase ?? body.phase) : badJson();
      },
    },
  }),
};
