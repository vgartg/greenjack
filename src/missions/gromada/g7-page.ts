import { order } from '../common';
import { got, sent } from '../steps';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const KEY = 'tower-44-ferrum';
const SITE = 'http://tower.gromada.test';

export const page: Mission = {
  id: 'first-page',
  title: { en: 'The first page', ru: 'Первая страница' },
  weakness: { name: { en: 'Session fixation', ru: 'Фиксация сессии' }, cwe: 384 },
  brief: {
    en: 'The bridge over the river and the police radio hang on one office. Its key stands on the personal page of the operator, and nobody else sees that page. The office knows its people by the number of their session. The password is long, and the number cannot be guessed.',
    ru: 'Мост через реку и полицейская рация висят на одной конторе. Ключ от неё написан на личной странице оператора, и больше эту страницу никто не видит. Своих контора узнаёт по номеру сессии. Пароль длинный, номер не угадать.',
  },
  known: [
    { en: `The office: {{${SITE}/}}`, ru: `Контора: {{${SITE}/}}` },
    { en: `The personal page, for you it is empty: {{${SITE}/me}}`, ru: `Личная страница, у тебя она пустая: {{${SITE}/me}}` },
    { en: `The operator opens every link that is sent to support, and signs in if asked to: {{curl -d "link=${SITE}/" ${SITE}/support}}`, ru: `Оператор открывает каждую ссылку, которую присылают в поддержку, и входит, если попросят: {{curl -d "link=${SITE}/" ${SITE}/support}}` },
  ],
  hints: [
    {
      en: `The office page says that the number of a session may also stand in the address. What if the number is one you have made up: {{${SITE}/me?sid=eleven}}`,
      ru: `На странице конторы написано, что номер сессии может стоять и в адресе. А если номер придумать самому: {{${SITE}/me?sid=eleven}}`,
      done: got(/"session": "(?!s-)/),
    },
    {
      en: 'The number was accepted, and after signing in it stays the same. So there is no need to find out the number of the operator. Let the operator sign in with yours.',
      ru: 'Номер приняли, и после входа он не меняется. Значит, номер оператора узнавать незачем. Пусть оператор войдёт с твоим.',
      done: sent(/link=\S*sid=/),
    },
    {
      en: `{{curl -d "link=${SITE}/me?sid=eleven" ${SITE}/support}}, and then open the same page yourself: {{${SITE}/me?sid=eleven}}`,
      ru: `{{curl -d "link=${SITE}/me?sid=eleven" ${SITE}/support}}, а потом открой ту же страницу: {{${SITE}/me?sid=eleven}}`,
      done: got(new RegExp(KEY)),
    },
    {
      en: `With the key: {{curl -H "X-Key: ${KEY}" -d "bridge=B1" ${SITE}/bridges}} and {{curl -H "X-Key: ${KEY}" -d "at=M-23" ${SITE}/radio}}`,
      ru: `С ключом: {{curl -H "X-Key: ${KEY}" -d "bridge=B1" ${SITE}/bridges}} и {{curl -H "X-Key: ${KEY}" -d "at=M-23" ${SITE}/radio}}`,
    },
  ],
  route: ['W3', 'M-22', 'M-23', 'M-16', 'M-17', 'M-18', 'M-19', 'M-20', 'M-21', 'E2'],
  from: { kind: 'villa', name: { en: 'House without lights', ru: 'Дом без света' } },
  to: { kind: 'hideout', name: { en: 'Boiler house', ru: 'Котельная' } },
  seed: 23,
  chase: { patrols: [{ gate: 'E4', after: 1 }, { gate: 'W4', after: 2 }] },
  gear: { radio: true, bridges: [{ id: 'B1', street: 'M-20:M-21' }] },
  lesson: {
    en: 'The number was yours from the beginning, and the operator has only put a name to it. Write down your session before signing in and compare it with the one after. If it is the same, whoever gave it to you is signed in as well.',
    ru: 'Номер с самого начала был твой, оператор только вписал в него своё имя. Запиши свою сессию до входа и сравни с той, что после. Если она та же, вместе с тобой вошёл и тот, кто тебе её дал.',
  },
  fix: {
    ask: { en: 'What has to happen at the moment of signing in?', ru: 'Что должно произойти в момент входа?' },
    options: [
      {
        code: `const sid = crypto.randomBytes(32).toString('hex')
// longer numbers for everybody who comes without one`,
        why: { en: 'Nobody guessed the number, it was brought along. Yours is still accepted.', ru: 'Номер никто не угадывал, его принесли с собой. Твой по-прежнему примут.' },
      },
      {
        code: `sessions.delete(req.cookies.sid)
const sid = crypto.randomUUID()          // a new one
sessions.set(sid, { user })
res.cookie('sid', sid, { httpOnly: true, secure: true })`,
        ok: true,
        why: { en: 'Signing in gives a new number, and the address is not asked any more. Whoever knew the old one is left with an empty page.', ru: 'При входе выдают новый номер, а в адрес больше не смотрят. У того, кто знал старый, останется пустая страница.' },
      },
      {
        code: `sessions.expire(sid, 15 * 60)   // a quarter of an hour instead of a day`,
        why: { en: 'The key can be copied in a second.', ru: 'Чтобы списать ключ, хватит секунды.' },
      },
    ],
  },
  create: () => {
    const sessions = new Map<string, string>();
    let count = 0;
    /** A session by number. The office takes any number it is given, and that is the hole. */
    const open = (sid: string) => {
      const id = sid || `s-${(0x7c41 + ++count * 0x2b1d).toString(16)}`;
      if (!sessions.has(id) && sessions.size < 200) sessions.set(id, '');
      return id;
    };
    const sidOf = (s: string) => /^[\w-]{1,64}$/.exec(s)?.[0] ?? '';
    return {
      hosts: {
        'tower.gromada.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'River office: one bridge, one radio.\n\nGET  /me         your page\nPOST /support    link=...   the operator has a look\nPOST /bridges    bridge=B1, X-Key\nPOST /radio      at=M-01, X-Key\n\nYour session is kept in the cookie sid. No cookies? Then put it in the address: /me?sid=...');
          if (req.path === '/me') {
            const sid = open(sidOf(req.query.sid ?? '') || sidOf(cookies(req).sid ?? ''));
            const who = sessions.get(sid);
            return json(200, { session: sid, name: who || 'guest', ...(who ? { room: 44, key: KEY, 'x-key opens': ['/bridges', '/radio'] } : { key: null }) }, { 'set-cookie': `sid=${sid}; Path=/` });
          }
          if (!['/support', '/bridges', '/radio'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req) ?? {};
          if (req.path === '/support') {
            // `link=http://host/me?sid=x` comes in one piece, the form splits at & only.
            const link = /^http:\/\/tower\.gromada\.test(\/[^#\s]*)/.exec(String(body.link ?? ''))?.[1];
            if (!link) return json(400, { error: 'the operator opens only links to this office' });
            const personal = /^\/me(?:\?|$)/.test(link);
            if (personal) sessions.set(open(sidOf(/[?&]sid=([^&]*)/.exec(link)?.[1] ?? '')), 'operator');
            return json(200, { operator: personal ? 'opened it, signed in, all in order here' : 'opened it, looks fine to me', link });
          }
          if (req.headers['x-key'] !== KEY) return json(401, { error: 'X-Key is missing or wrong' });
          return req.path === '/bridges' ? order(ctx, 'bridge', String(body.bridge ?? '')) : order(ctx, 'radio', String(body.at ?? ''));
        },
      },
    };
  },
};
