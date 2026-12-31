import { got } from '../steps';
import { badJson, order } from '../common';
import { html, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const boards: Mission = {
  id: 'boards',
  title: { en: 'Road closed', ru: 'Проезд закрыт' },
  weakness: { name: { en: 'Permission checked only in the browser', ru: 'Права проверяет только браузер' }, cwe: 602 },
  brief: {
    en: 'The road department has sent the whole town to the fair down one street. Everybody crawls along looking for a place to park, and your car has to go there too. The lights in Zaton belong to nobody you know. But over that street hangs a board, and drivers believe what boards say.',
    ru: 'Дорожники отправили весь город на ярмарку по одной улице. Все ползут и ищут, где встать, а твоей машине туда же. До светофоров в Затоне тебе пока не добраться. Зато над этой улицей висит табло, а водители верят тому, что на нём написано.',
  },
  known: [
    { en: 'Boards: {{http://boards.zaton.test/}}', ru: 'Табло: {{http://boards.zaton.test/}}' },
    {
      en: 'When board T1 says the street is closed, drivers turn elsewhere for 20 seconds. Those already in it need time to leave.',
      ru: 'Если табло T1 пишет, что улица закрыта, водители 20 секунд сворачивают в другие места. Тем, кто уже на ней, нужно время разъехаться.',
    },
    { en: 'The board may be switched before the car leaves.', ru: 'Табло можно переключить ещё до выезда.' },
  ],
  hints: [
    {
      en: 'The page has no button for you. How does the page know who you are? Look at the script it loads.',
      ru: 'Кнопки для тебя на странице нет. А откуда страница знает, кто ты? Посмотри на скрипт, который она загружает.',
      done: got(/'\/api\/boards\/'/),
    },
    {
      en: '{{http://boards.zaton.test/static/boards.js}} hides the button and names the address behind it. Does the server ask who is calling?',
      ru: '{{http://boards.zaton.test/static/boards.js}} прячет кнопку и называет адрес, который за ней стоит. А сервер спрашивает, кто пришёл?',
    },
    {
      en: `{{curl -d '{"text":"CLOSED"}' http://boards.zaton.test/api/boards/T1}}`,
      ru: `{{curl -d '{"text":"CLOSED"}' http://boards.zaton.test/api/boards/T1}}`,
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-14', 'M-15', 'M-21', 'M-27', 'S2'],
  from: { kind: 'warehouse', name: { en: 'Boat store', ru: 'Лодочный склад' } },
  to: { kind: 'market', name: { en: 'Market', ru: 'Рынок' } },
  seed: 11,
  limit: 60,
  gear: { signs: [{ id: 'T1', street: 'M-14:M-15' }], flood: 'M-14:M-15' },
  lesson: {
    en: 'A hidden button is not a lock. Everything a page can do is written in its scripts, and anybody can read them. Collect the addresses from the JavaScript and try each one without the page.',
    ru: 'Спрятанная кнопка — не замок. Всё, что умеет страница, написано в её скриптах, и прочитать их может каждый. Собери адреса из JavaScript и попробуй каждый без страницы.',
  },
  fix: {
    ask: { en: 'Where does the check belong?', ru: 'Где место проверке?' },
    options: [
      {
        code: `// boards.js
if (user.role !== 'editor') {
  button.remove()
  delete window.api.setText
}`,
        why: {
          en: 'Tidier, but the visitor still decides what their own browser runs. curl never loads this file.',
          ru: 'Аккуратнее, но что выполняет браузер, по-прежнему решает посетитель. А curl этот файл вообще не загружает.',
        },
      },
      {
        code: `app.post('/api/boards/:id', requireRole('editor'), setText)`,
        ok: true,
        why: {
          en: 'The server asks every time. What the page shows is only a matter of comfort now.',
          ru: 'Сервер спрашивает каждый раз. А что показывает страница, теперь только вопрос удобства.',
        },
      },
      {
        code: `// build step: minify and obfuscate
terser boards.js --mangle --toplevel`,
        why: {
          en: 'The address still has to be in the file, and the network tab shows it anyway.',
          ru: 'Адрес всё равно останется в файле, да и во вкладке «Сеть» он виден.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'boards.zaton.test': (req, ctx) => {
        if (req.path === '/') {
          return html(
            200,
            `<h1>Road boards of Zaton</h1>
<p>T1, M-14 to M-15: ALL TRAFFIC THIS WAY</p>
<p id="edit">You are a visitor. Editors see a button here.</p>
<script src="/static/boards.js"></script>`,
          );
        }
        if (req.path === '/static/boards.js') {
          return text(
            200,
            `const user = window.user ?? { role: 'visitor' };
if (user.role === 'editor') {
  addButton('Close the street', (id) =>
    fetch('/api/boards/' + id, {
      method: 'POST',
      body: JSON.stringify({ text: 'CLOSED' }),
    }));
}`,
          );
        }
        const m = /^\/api\/boards\/(\w+)$/.exec(req.path);
        if (!m) return notFound();
        if (req.method !== 'POST') return json(200, { board: m[1], change: 'POST {"text": "..."}' });
        const body = readBody(req);
        if (!body) return badJson();
        if (!/closed/i.test(String(body.text ?? ''))) return json(200, { board: m[1], note: 'drivers read this and drive on' });
        return order(ctx, 'sign', m[1]);
      },
    },
  }),
};
