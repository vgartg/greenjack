import { got, sent } from '../steps';
import { badJson, bearer, setPhase } from '../common';
import { resolve } from '../../net/files';
import { json, notFound, readBody, text } from '../../net/http';
import { decodeJwt, hs256, signJwt } from '../../net/jwt';
import type { Mission } from '../types';

const MOTTO = 'Stone keeps its word';

const FILES: Record<string, string> = {
  '/srv/keys/night.key': 'f0a1c97e5b3d48826e4417d9ab60c2f5',
  '/srv/static/motto.txt': MOTTO,
  '/srv/static/about.txt': 'Main board of Kremen, built in 1974, still warm.',
  '/dev/null': '',
};

export const mainBoard: Mission = {
  id: 'main-board',
  title: { en: 'Main board', ru: 'Главный щит' },
  weakness: { name: { en: 'Three small things in a row', ru: 'Три мелочи подряд' }, cwe: 22 },
  chain: [
    { name: { en: 'Paths in error messages', ru: 'Пути в сообщениях об ошибках' }, cwe: 209 },
    { name: { en: 'Path traversal in the key name (kid)', ru: 'Обход каталога в имени ключа (kid)' }, cwe: 22 },
    { name: { en: 'Mass assignment', ru: 'Массовое присваивание' }, cwe: 915 },
  ],
  brief: {
    en: 'The heart of the whole network and the longest road around the mountain. A strong key, checked signatures, roles, and on top of that a list of districts for every operator. Everything you know may be of use.',
    ru: 'Сердце всей сети и самая длинная дорога вокруг горы. Стойкий ключ, проверка подписи, роли, а сверху ещё и список районов у каждого оператора. Пригодиться может всё, что ты знаешь.',
  },
  known: [
    { en: 'Visitor token: {{http://main.kremen.test/visitor}}', ru: 'Токен посетителя: {{http://main.kremen.test/visitor}}' },
    { en: 'City motto: {{http://main.kremen.test/static/motto.txt}}', ru: 'Девиз города: {{http://main.kremen.test/static/motto.txt}}' },
    { en: 'Your card, with a token: GET and PATCH {{http://main.kremen.test/me}}', ru: 'Твоя карточка, с токеном: GET и PATCH {{http://main.kremen.test/me}}' },
    { en: 'Signals: POST {{http://main.kremen.test/signals/M-29}}', ru: 'Светофоры: POST {{http://main.kremen.test/signals/M-29}}' },
  ],
  hints: [
    {
      en: 'Decode the token: its header names the key file. Name a file that does not exist and read the error. Then ask {{http://main.kremen.test/static/nothing}} and compare the folders.',
      ru: 'Раскодируй токен: в заголовке назван файл с ключом. Назови файл, которого нет, и прочитай ошибку. Потом запроси {{http://main.kremen.test/static/nothing}} и сравни папки.',
      done: got(/cannot open key/),
    },
    {
      en: 'The server signs with the contents of the file that you name. There is a file whose contents you know by heart: {{../static/motto.txt}} . After that look at your card and at what it lets you write.',
      ru: 'Сервер проверяет подпись содержимым того файла, который назовёшь ты. Есть файл, чьё содержимое ты знаешь наизусть: {{../static/motto.txt}} . Потом посмотри на свою карточку и на то, что в неё можно записать.',
    },
    {
      en: `{{T=$(jwt sign '{"alg":"HS256","typ":"JWT","kid":"../static/motto.txt"}' '{"sub":"guest","role":"operator"}' '${MOTTO}')}}`,
      ru: `{{T=$(jwt sign '{"alg":"HS256","typ":"JWT","kid":"../static/motto.txt"}' '{"sub":"guest","role":"operator"}' '${MOTTO}')}}`,
      done: sent(/^jwt sign [^]*motto\.txt/),
    },
    {
      en: `The badge is good, but your card has no districts. The card is yours to edit: {{curl -X PATCH -H "Authorization: Bearer $T" -d '{"areas":["*"]}' http://main.kremen.test/me}}`,
      ru: `Пропуск годится, но в карточке нет ни одного района. А карточку правишь ты сам: {{curl -X PATCH -H "Authorization: Bearer $T" -d '{"areas":["*"]}' http://main.kremen.test/me}}`,
      done: got(/"areas": \[\s*"(\*|M-)/),
    },
    {
      en: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://main.kremen.test/signals/M-29}}`,
      ru: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://main.kremen.test/signals/M-29}}`,
    },
  ],
  route: ['S5', 'M-30', 'M-29', 'M-28', 'M-22', 'M-16', 'M-17', 'M-11', 'M-05', 'M-04', 'M-03', 'M-02', 'M-08', 'M-07', 'W1'],
  from: { kind: 'warehouse', name: { en: 'Dynamite', ru: 'Динамит' } },
  via: [{ after: 'M-22', place: { kind: 'garage', name: { en: 'Mechanic', ru: 'Механик' } } }],
  to: { kind: 'office', name: { en: 'Main board', ru: 'Главный щит' } },
  seed: 1,
  lesson: {
    en: 'A talkative error, a file name taken from the token, a field too many in a card. Each of them would be a line at the bottom of a report. Together they are the main board. When you write a report, show the chain: it explains the price of the small things.',
    ru: 'Болтливая ошибка, имя файла из токена, лишнее поле в карточке. Каждая по отдельности — строчка в конце отчёта. Вместе они — главный щит. Когда пишешь отчёт, показывай цепочку: она объясняет цену мелочей.',
  },
  fix: {
    ask: { en: 'How should the server choose the key?', ru: 'Как серверу выбирать ключ?' },
    options: [
      {
        code: `const name = basename(token.header.kid)
const key = read('/srv/keys/' + name)`,
        why: {
          en: 'The traversal is gone, but the visitor still picks the file. One day an empty or a public one appears in that folder.',
          ru: 'Обхода больше нет, но файл всё равно выбирает посетитель. Однажды в этой папке окажется пустой или открытый.',
        },
      },
      {
        code: `const KEYS = { 'night.key': process.env.NIGHT_KEY }
if (!Object.hasOwn(KEYS, kid)) return unauthorized()
verify(token, KEYS[kid], { algorithms: ['HS256'] })`,
        ok: true,
        why: {
          en: 'The name only selects from a fixed list and never touches the disk. The error says nothing but “no”.',
          ru: 'Имя лишь выбирает из готового списка и до диска не доходит. А в ошибке нет ничего, кроме «нет».',
        },
      },
      {
        code: `// keep the motto a secret
rm /srv/static/motto.txt`,
        why: {
          en: 'There is always another file with known contents: about.txt, a licence, an empty /dev/null.',
          ru: 'Файл с известным содержимым всегда найдётся: about.txt, текст лицензии, пустой /dev/null.',
        },
      },
    ],
  },
  create: () => {
    const card: { sub: string; note: unknown; areas: unknown } = { sub: 'guest', note: '', areas: [] };
    return {
      hosts: {
        'main.kremen.test': (req, ctx) => {
          if (req.path === '/visitor') {
            const head = { alg: 'HS256', typ: 'JWT', kid: 'night.key' };
            return json(200, { token: signJwt(head, { sub: 'guest', role: 'viewer' }, FILES['/srv/keys/night.key']) });
          }
          if (req.path.startsWith('/static/')) {
            const path = `/srv${req.path}`;
            return Object.hasOwn(FILES, path) && path === resolve(path) && !path.includes('/keys/')
              ? text(200, FILES[path])
              : text(404, `cannot open ${path}`);
          }
          const m = /^\/signals\/(M-\d\d)$/.exec(req.path);
          if (!m && req.path !== '/me') return notFound();
          const token = decodeJwt(bearer(req.headers.authorization));
          if (!token) return json(401, { error: 'bad or missing token' });
          if (token.header.alg !== 'HS256') return json(401, { error: 'only HS256 is accepted' });
          const file = resolve(`/srv/keys/${token.header.kid}`);
          if (!Object.hasOwn(FILES, file)) return json(401, { error: `cannot open key /srv/keys/${token.header.kid}` });
          if (token.signature !== hs256(token.signed, FILES[file])) return json(401, { error: 'signature mismatch' });
          const body = readBody(req);
          if (!body) return badJson();
          if (req.path === '/me') {
            if (req.method === 'GET') return json(200, card);
            if (req.method !== 'PATCH') return json(405, { error: 'use GET or PATCH' });
            const { sub: _, ...rest } = body;
            Object.assign(card, rest);
            return json(200, card);
          }
          if (req.method !== 'POST') return json(405, { error: 'use POST {"phase": "NS" | "EW"}' });
          if (token.payload.role !== 'operator') return json(403, { error: `role is "${token.payload.role}", need "operator"` });
          const areas = Array.isArray(card.areas) ? card.areas : [];
          if (!areas.includes('*') && !areas.includes(m![1])) {
            return json(403, { error: `${m![1]} is not in your areas`, areas: card.areas });
          }
          return setPhase(ctx, m![1], body.phase);
        },
      },
    };
  },
};
