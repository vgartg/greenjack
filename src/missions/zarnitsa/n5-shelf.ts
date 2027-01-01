import { got } from '../steps';
import { badJson, bearer, setPhase } from '../common';
import { cookies, html, json, makeReq, notFound, readBody, text, type Res } from '../../net/http';
import type { Ctx, Mission } from '../types';

const SESSION = 'zs-41d09b';
const KEY = 'lake-88e1c3';

export const shelf: Mission = {
  id: 'shelf',
  title: { en: 'The quick shelf', ru: 'Быстрая полка' },
  weakness: { name: { en: 'Web cache deception', ru: 'Обман кэша' }, cwe: 524 },
  brief: {
    en: 'Every dispatcher has a page with a personal key. The session is strong, the page is only for its owner. In front of the site stands a cache, so that pictures and styles load at once. It decides by the address what may be kept for everybody.',
    ru: 'У каждого диспетчера есть страница с личным ключом. Сессия надёжная, страница открывается только хозяину. Перед сайтом стоит кэш, чтобы картинки и стили открывались сразу. Что хранить для всех, он решает по адресу.',
  },
  known: [
    { en: 'The page: {{http://my.zarnitsa.test/me}}', ru: 'Страница: {{http://my.zarnitsa.test/me}}' },
    { en: 'A style: {{curl -i http://my.zarnitsa.test/site.css}}', ru: 'Стиль: {{curl -i http://my.zarnitsa.test/site.css}}' },
    { en: 'The dispatcher opens every link: {{curl -d "link=http://my.zarnitsa.test/" http://my.zarnitsa.test/report}}', ru: 'Диспетчер открывает каждую ссылку: {{curl -d "link=http://my.zarnitsa.test/" http://my.zarnitsa.test/report}}' },
    { en: 'The lights: POST {{http://my.zarnitsa.test/signals/M-25}} with a Bearer key', ru: 'Светофоры: POST {{http://my.zarnitsa.test/signals/M-25}} с ключом Bearer' },
  ],
  hints: [
    {
      en: 'Ask for the style twice and compare the header {{x-cache}}. Then ask for {{http://my.zarnitsa.test/me/anything}}: does the site care about the end of the address?',
      ru: 'Запроси стиль дважды и сравни заголовок {{x-cache}}. Потом запроси {{http://my.zarnitsa.test/me/anything}}: есть ли сайту дело до хвоста адреса?',
      done: got(/HTTP 401[^]*Dispatcher only/),
    },
    {
      en: 'To the site /me/x.css is the page of the one who asks. To the cache it is a style, which may be kept for everybody. Who should open it first?',
      ru: 'Для сайта /me/x.css — страница того, кто просит. Для кэша — стиль, который можно хранить для всех. Кто должен открыть его первым?',
    },
    {
      en: 'Send the link to the dispatcher: {{curl -d "link=http://my.zarnitsa.test/me/x.css" http://my.zarnitsa.test/report}} Then take it from the shelf: {{http://my.zarnitsa.test/me/x.css}} If you have opened this address before, pick another name.',
      ru: 'Отправь ссылку диспетчеру: {{curl -d "link=http://my.zarnitsa.test/me/x.css" http://my.zarnitsa.test/report}} Потом забери с полки: {{http://my.zarnitsa.test/me/x.css}}',
      done: got(new RegExp(KEY)),
    },
    {
      en: `{{curl -H "Authorization: Bearer ${KEY}" -d '{"phase":"EW"}' http://my.zarnitsa.test/signals/M-25}}`,
      ru: `{{curl -H "Authorization: Bearer ${KEY}" -d '{"phase":"EW"}' http://my.zarnitsa.test/signals/M-25}}`,
    },
  ],
  route: ['W4', 'M-25', 'M-26', 'M-27', 'M-21', 'M-22', 'M-16', 'M-10', 'M-04', 'N3'],
  from: { kind: 'scrapyard', name: { en: 'Scrapyard', ru: 'Свалка' } },
  to: { kind: 'bank', name: { en: 'Science Bank', ru: 'Наукоград-банк' } },
  seed: 6,
  lesson: {
    en: 'The cache and the site read one address in two ways: one saw a style, the other a private page. So the private page went on the shelf for everybody. Look for caches in the headers (x-cache, age, cf-cache-status) and try to hang .css, .js or /x.png on the addresses of personal pages.',
    ru: 'Кэш и сайт по-разному прочитали один адрес: один увидел стиль, другой — личную страницу. Так личная страница попала на общую полку. Ищи следы кэша в заголовках (x-cache, age, cf-cache-status) и пробуй дописать .css, .js или /x.png к адресам личных страниц.',
  },
  fix: {
    ask: { en: 'What keeps private pages off the shelf?', ru: 'Как не пустить личные страницы на полку?' },
    options: [
      {
        code: `// the site, for every page behind a sign-in
res.set('Cache-Control', 'no-store')
# the cache: keep only what the site allows
proxy_cache_valid 0; proxy_cache_revalidate on;`,
        ok: true,
        why: {
          en: 'The one who knows what is private says so, and the cache listens instead of guessing by the address. It also helps if /me/x.css answers 404.',
          ru: 'О том, что личное, говорит тот, кто это знает, а кэш слушается и не гадает по адресу. Хорошо бы ещё, чтобы /me/x.css отвечал 404.',
        },
      },
      {
        code: `location ~ ^/me\\.css$ { proxy_cache off; }`,
        why: { en: 'Closes one address out of endlessly many.', ru: 'Закрывает один адрес из бесконечного множества.' },
      },
      {
        code: `setCookie('desk', id, { httpOnly: true, sameSite: 'strict' })`,
        why: {
          en: 'The cookie was not stolen. The dispatcher opened their own page themselves, and the cache wrote it down.',
          ru: 'Cookie никто не крал. Диспетчер сам открыл свою страницу, а кэш её записал.',
        },
      },
    ],
  },
  create: () => {
    const kept = new Map<string, Res>();
    const site = (req: ReturnType<typeof makeReq>, ctx: Ctx): Res => {
      if (req.path === '/') return html(200, '<h1>Dispatchers of Zarnitsa</h1>\n<link rel="stylesheet" href="/site.css">\n<a href="/me">My page</a>');
      if (req.path === '/site.css') return text(200, 'h1 { color: navy }', { 'content-type': 'text/css' });
      // The router cuts the address into parts and looks at the first one.
      if (req.path.split('/')[1] === 'me') {
        if (cookies(req).desk !== SESSION) return text(401, 'Dispatcher only.');
        return html(200, `<h1>t.vega, dispatcher</h1>\n<p>Your key for the lights: <code>${KEY}</code></p>`);
      }
      if (req.path === '/report') {
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const link = String(readBody(req)?.link ?? '');
        try {
          const visit = makeReq('GET', link, { cookie: `desk=${SESSION}` });
          if (visit.host !== 'my.zarnitsa.test' || visit.path === '/report') return text(200, 'The dispatcher only opens links to this site.');
          return text(200, `The dispatcher has opened your link: ${front(visit, ctx).status}.`);
        } catch {
          return text(400, 'This is not a link.');
        }
      }
      const id = /^\/signals\/([\w-]+)$/.exec(req.path)?.[1];
      if (!id) return notFound();
      if (bearer(req.headers.authorization) !== KEY) return json(401, { error: 'no such key' });
      if (req.method !== 'POST') return json(405, { error: 'use POST' });
      const body = readBody(req);
      return body ? setPhase(ctx, id, body.phase) : badJson();
    };
    /** The cache in front: whatever looks like a file is the same for everybody. */
    const front = (req: ReturnType<typeof makeReq>, ctx: Ctx): Res => {
      if (req.method !== 'GET' || !/\.(css|js|png|svg|ico|woff2)$/i.test(req.path)) return site(req, ctx);
      const old = kept.get(req.target);
      if (old) return { ...old, headers: { ...old.headers, 'x-cache': 'HIT' } };
      const res = site(req, ctx);
      // Errors are not worth keeping.
      if (res.status === 200 && kept.size < 200) kept.set(req.target, res);
      return { ...res, headers: { ...res.headers, 'x-cache': 'MISS' } };
    };
    return { hosts: { 'my.zarnitsa.test': front } };
  },
};
