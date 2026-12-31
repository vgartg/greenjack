import { setPhase } from '../common';
import { cookies, html, json, notFound, readBody, text } from '../../net/http';
import { got } from '../steps';
import type { Mission } from '../types';

const SID = 'c4b1n3t';

export const cabinet: Mission = {
  id: 'cabinet',
  title: { en: 'Fresh from the box', ru: 'Прямо из коробки' },
  weakness: { name: { en: 'Default credentials', ru: 'Пароль по умолчанию' }, cwe: 1392 },
  brief: {
    en: 'A new controller was bolted into a street cabinet last week. The installer had four more to do that day. It answers on the network with a bare status page.',
    ru: 'На прошлой неделе в уличный шкаф поставили новый контроллер. У монтажника в тот день было ещё четыре таких. В сети контроллер отвечает скучной страницей состояния.',
  },
  known: [
    { en: 'Controller: {{http://cabinet.veresk.test/}}', ru: 'Контроллер: {{http://cabinet.veresk.test/}}' },
    {
      en: 'Where to begin with an unknown site: comments in the page source, then {{/robots.txt}}, which says what search engines should stay out of, then manuals and error messages.',
      ru: 'С чего начинают на незнакомом сайте: комментарии в исходнике страницы, потом {{/robots.txt}}, где написано, куда не пускать поисковики, потом инструкции и тексты ошибок.',
    },
  ],
  hints: [
    {
      en: 'Read the page source to the end. Sites also tell robots which places to stay out of.',
      ru: 'Дочитай исходник страницы до конца. А ещё сайты сами говорят роботам, куда не ходить.',
      done: got(/setup\.txt|Disallow/),
    },
    {
      en: '{{/docs/setup.txt}} is the manual the page mentions. It gives the factory login. Did anyone change it?',
      ru: '{{/docs/setup.txt}} — это инструкция, о которой говорит страница. Там заводской логин. Менял ли его кто-нибудь?',
      done: got(/password "tl300"/),
    },
    {
      en: 'A form is not always sent to the page that shows it. The address is in {{action}}, the names of the fields are in {{input}}.',
      ru: 'Форма не всегда отправляется на ту же страницу, где лежит. Адрес написан в {{action}}, имена полей в {{input}}.',
    },
    {
      en: '{{curl -d "user=service&pass=tl300" http://cabinet.veresk.test/service/login}}',
      ru: '{{curl -d "user=service&pass=tl300" http://cabinet.veresk.test/service/login}}',
      done: got(/^HTTP 200[^]*Welcome, service/),
    },
    {
      en: 'You are in. The service page has another form, and again the address is in {{action}}: {{curl -d "signal=M-02&phase=NS" http://cabinet.veresk.test/service/phase}}',
      ru: 'Вход есть. На сервисной странице ещё одна форма, и адрес снова в {{action}}: {{curl -d "signal=M-02&phase=NS" http://cabinet.veresk.test/service/phase}}',
    },
  ],
  route: ['N1', 'M-02', 'M-09', 'M-16', 'M-17', 'M-18', 'M-19', 'M-26', 'M-33', 'S4'],
  from: { kind: 'warehouse', name: { en: 'Tool store', ru: 'Склад' } },
  to: { kind: 'garage', name: { en: 'Assembly shop', ru: 'Цех' } },
  seed: 21,
  lesson: {
    en: 'Factory passwords are printed in manuals, and manuals are public. Scanners try them within minutes of a device going online. Look for docs, robots.txt and comments first: a lot of access is simply written down.',
    ru: 'Заводские пароли напечатаны в инструкциях, а инструкции доступны всем. Сканеры перебирают их через минуты после появления устройства в сети. Начинай с документации, robots.txt и комментариев: очень часто доступ просто где-то записан.',
  },
  fix: {
    ask: { en: 'Which change closes the hole?', ru: 'Какое изменение закроет дыру?' },
    options: [
      {
        code: `# robots.txt
User-agent: *
- Disallow: /service`,
        why: {
          en: 'The page is still there and so is the password. Hiding a path only slows down the reader.',
          ru: 'Страница на месте, пароль тоже. Спрятанный путь лишь немного задержит читателя.',
        },
      },
      {
        code: `if (user.password === FACTORY_PASSWORD) {
  return redirect('/service/new-password')
}`,
        ok: true,
        why: {
          en: 'The factory login now opens one page only: the one where you set your own password. A unique password on each unit works as well.',
          ru: 'Заводской вход теперь открывает только одну страницу: ту, где задают свой пароль. Уникальный пароль на каждом устройстве тоже подойдёт.',
        },
      },
      {
        code: `- const FACTORY_PASSWORD = 'tl300'
+ const FACTORY_PASSWORD = 'Tl300!2026#Veresk'`,
        why: {
          en: 'Stronger looking, but still one password for every unit, and it will be in the next manual.',
          ru: 'Выглядит сложнее, но пароль всё ещё один на все устройства, и он попадёт в следующую инструкцию.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'cabinet.veresk.test': (req, ctx) => {
        const post = req.method === 'POST';
        const inside = cookies(req).sid === SID;
        switch (req.path) {
          case '/':
            return html(
              200,
              `<h1>TL-300 street controller</h1>
<p>Status: running. Uptime: 6 days.</p>
<!-- fw 4.1, setup guide moved to /docs/setup.txt -->`,
            );
          case '/robots.txt':
            return text(200, 'User-agent: *\nDisallow: /service');
          case '/docs/setup.txt':
            return text(
              200,
              `TL-300 quick setup
1. Open /service and log in as "service", password "tl300".
2. Set the junction programs.
3. Change the password before you close the cabinet.`,
            );
          case '/service':
            if (post) return text(405, 'This page only shows the form. The form is sent to its action address.', { allow: 'GET' });
            return inside
              ? html(200, '<h1>Service</h1>\n<form method="post" action="/service/phase">\n  <input name="signal"> <!-- M-01..M-35 -->\n  <input name="phase">  <!-- NS or EW -->\n</form>')
              : html(401, '<form method="post" action="/service/login">\n  <input name="user">\n  <input name="pass" type="password">\n</form>');
          case '/service/login': {
            const b = readBody(req);
            if (!post) return json(405, { error: 'use POST' });
            if (b?.user !== 'service' || b.pass !== 'tl300') return text(401, 'Wrong user or password.');
            return text(200, 'Welcome, service. Open /service.', { 'set-cookie': `sid=${SID}` });
          }
          case '/service/phase': {
            if (!inside) return text(401, 'Log in first.');
            if (!post) return json(405, { error: 'use POST' });
            const b = readBody(req);
            return setPhase(ctx, String(b?.signal ?? ''), b?.phase);
          }
          default:
            return notFound();
        }
      },
    },
  }),
};
