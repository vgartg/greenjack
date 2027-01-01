import { got, sent } from '../steps';
import { badJson, bearer, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { decodeJwt, hs256, signJwt } from '../../net/jwt';
import { render } from '../../net/template';
import type { Mission } from '../types';

const KEY = 'tulip-0451-marzipan-88';

export const postcard: Mission = {
  id: 'postcard',
  title: { en: 'Greetings from Zlatov', ru: 'Привет из Златова' },
  weakness: { name: { en: 'Template injection to a forged pass', ru: 'Инъекция в шаблон и поддельный пропуск' }, cwe: 1336 },
  chain: [
    { name: { en: 'Server-side template injection (SSTI)', ru: 'Инъекция в серверный шаблон (SSTI)' }, cwe: 1336 },
    { name: { en: 'Signing key within reach of the page', ru: 'Ключ подписи в пределах досягаемости страницы' }, cwe: 522 },
  ],
  brief: {
    en: 'The tourist office prints postcards from your words. It shares a server with the lights: the city saved on rent. The crew only has to change clothes at the market, and the way there leads right past the police station.',
    ru: 'Туристическое бюро печатает открытки с твоим текстом. Сервер у него общий со светофорами: город экономит на аренде. Команде осталось переодеться на рынке, а путь туда ведёт прямо мимо участка.',
  },
  known: [
    {
      en: 'Postcard: {{curl -d "text=Hello from <%= city %>" http://tour.zlatov.test/postcard}}',
      ru: 'Открытка: {{curl -d "text=Привет из города <%= city %>" http://tour.zlatov.test/postcard}}',
    },
    { en: 'Guest pass: {{http://tour.zlatov.test/pass}}', ru: 'Гостевой пропуск: {{http://tour.zlatov.test/pass}}' },
    { en: 'Signals: POST {{http://tour.zlatov.test/signals/M-12}}', ru: 'Светофоры: POST {{http://tour.zlatov.test/signals/M-12}}' },
  ],
  hints: [
    {
      en: 'The page fills in the city. Does it know only this one word, or does it calculate? Try {{curl -d "text=<%= 7*7 %>" http://tour.zlatov.test/postcard}}',
      ru: 'Страница подставляет город. Она знает только это слово или умеет считать? Попробуй {{curl -d "text=<%= 7*7 %>" http://tour.zlatov.test/postcard}}',
      done: got(/^49$|is not defined|"printer"/m),
    },
    {
      en: 'Name something that does not exist, and the error lists what does. Then print it whole: {{curl -d "text=<%= settings %>" http://tour.zlatov.test/postcard}}',
      ru: 'Назови то, чего нет, и ошибка перечислит то, что есть. А потом распечатай целиком: {{curl -d "text=<%= settings %>" http://tour.zlatov.test/postcard}}',
      done: got(new RegExp(KEY)),
    },
    {
      en: `Both the key and the role it needs are printed there: {{T=$(jwt sign '{"alg":"HS256","typ":"JWT"}' '{"role":"operator"}' ${KEY})}}`,
      ru: `Там напечатаны и ключ, и нужная роль: {{T=$(jwt sign '{"alg":"HS256","typ":"JWT"}' '{"role":"operator"}' ${KEY})}}`,
      done: sent(/^jwt sign .*operator/s),
    },
    {
      en: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://tour.zlatov.test/signals/M-12}}`,
      ru: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://tour.zlatov.test/signals/M-12}}`,
    },
  ],
  route: ['E1', 'M-12', 'M-11', 'M-17', 'M-16', 'M-15', 'M-14', 'M-20', 'M-26', 'S1'],
  from: { kind: 'museum', name: { en: 'Tourist office', ru: 'Турбюро' } },
  via: [{ after: 'M-15', place: { kind: 'market', name: { en: 'Costumes', ru: 'Костюмы' } } }],
  to: { kind: 'garage', name: { en: 'Laundry', ru: 'Прачечная' } },
  seed: 57,
  chase: {
    patrols: [
      { gate: 'W2', after: 2 },
      { gate: 'S2', after: 6 },
    ],
  },
  lesson: {
    en: 'Your text became part of the template instead of a value inside it. Whenever a page greets you by your own words, send it something to calculate: 7*7 in the syntax of the common engines. In real ones this usually ends with running commands.',
    ru: 'Твой текст стал частью шаблона, а не значением внутри него. Если страница повторяет твои слова, дай ей что-нибудь посчитать: 7*7 в синтаксисе популярных движков. В настоящих это обычно заканчивается выполнением команд.',
  },
  fix: {
    ask: { en: 'How should the postcard be printed?', ru: 'Как печатать открытку?' },
    options: [
      {
        code: `const page = '<p>' + req.body.text + '</p>'
return render(page, { city, settings: hide(settings) })`,
        why: {
          en: 'Visitors still write the program, there is only less to print. In a real engine they reach far more than the names you passed.',
          ru: 'Программу по-прежнему пишут посетители, просто печатать нечего. В настоящем движке они доберутся куда дальше имён, которые ты передал.',
        },
      },
      {
        code: `const text = req.body.text.replaceAll('<%', '')
return render('<p>' + text + '</p>', scope)`,
        why: {
          en: '<<%% becomes <% after one pass. You have seen this trick in Veresk.',
          ru: '<<%% после одного прохода превращается в <%. Этот фокус тебе знаком по Вереску.',
        },
      },
      {
        code: `// the template is ours and never changes
return render('<p><%= text %></p>', {
  text: req.body.text })`,
        ok: true,
        why: {
          en: 'The visitor’s words are data now and are printed as they are. And the key of the lights has no business in the scope of a postcard.',
          ru: 'Слова посетителя теперь просто данные и печатаются как есть. А ключу от светофоров в шаблоне открытки делать нечего.',
        },
      },
    ],
  },
  create: () => {
    const scope = { city: 'Zlatov', year: 1974, settings: { printer: 'hall-2', paper: 'A6', lights: { alg: 'HS256', key: KEY, needs: { role: 'operator' } } } };
    return {
      hosts: {
        'tour.zlatov.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Tourist office. POST /postcard text=...');
          if (req.path === '/postcard') {
            if (req.method !== 'POST') return json(405, { error: 'use POST' });
            const words = String(readBody(req)?.text ?? '');
            if (!words) return json(400, { error: 'need text' });
            try {
              return text(200, `+----------------------------+\n${render(words, scope)}\n+----------------------------+\nprinted in hall 2`);
            } catch (e) {
              return text(500, (e as Error).message);
            }
          }
          if (req.path === '/pass') {
            return json(200, { token: signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'tourist', role: 'guest' }, KEY) });
          }
          const m = /^\/signals\/(M-\d\d)$/.exec(req.path);
          if (!m) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST {"phase": "NS" | "EW"}' });
          const token = decodeJwt(bearer(req.headers.authorization));
          if (!token) return json(401, { error: 'bad or missing token' });
          if (token.header.alg !== 'HS256') return json(401, { error: 'only HS256 is accepted' });
          if (token.signature !== hs256(token.signed, KEY)) return json(401, { error: 'signature mismatch' });
          if (token.payload.role !== 'operator') return json(403, { error: `role is "${token.payload.role}", need "operator"` });
          const body = readBody(req);
          return body ? setPhase(ctx, m[1], body.phase) : badJson();
        },
      },
    };
  },
};
