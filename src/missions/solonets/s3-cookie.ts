import { got } from '../steps';
import { setPhase } from '../common';
import { b64decode, b64encode } from '../../net/b64';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const cookie: Mission = {
  id: 'cookie',
  title: { en: 'So says the cookie', ru: 'Так сказано в cookie' },
  weakness: { name: { en: 'Trust in an unprotected cookie', ru: 'Доверие к незащищённой cookie' }, cwe: 565 },
  brief: {
    en: 'The guest terminal lets everybody in as a guest. Guests may look, not touch. To avoid keeping sessions, the terminal gives each visitor a note about themselves and reads it back later.',
    ru: 'Гостевой терминал впускает всех, но гостем. Гостям можно смотреть, трогать нельзя. Чтобы не хранить сессии, терминал выдаёт каждому записку о нём самом, а потом сам же её читает.',
  },
  known: [
    { en: 'Terminal: {{curl -i http://terminal.solonets.test/}}', ru: 'Терминал: {{curl -i http://terminal.solonets.test/}}' },
    { en: 'Switching: POST /phase, body signal=M-07&phase=NS', ru: 'Переключение: POST /phase, тело signal=M-07&phase=NS' },
  ],
  hints: [
    {
      en: 'Look at the answer headers: {{set-cookie}}. A long string of letters and digits is not always a cipher. Try {{b64 decode}}',
      ru: 'Посмотри на заголовки ответа: {{set-cookie}}. Длинная строка букв и цифр — ещё не шифр. Попробуй {{b64 decode}}',
      done: got(/"level":\s*1/),
    },
    {
      en: 'The note says level 1, the refusal asks for 5. Write yourself a new note and send it with {{-b seat=...}}',
      ru: 'В записке уровень 1, а в отказе просят 5. Напиши себе новую записку и отправь её через {{-b seat=...}}',
    },
    {
      en: `{{curl -b "seat=$(b64 encode '{"name":"guest","level":5}')" -d "signal=M-07&phase=EW" http://terminal.solonets.test/phase}}`,
      ru: `{{curl -b "seat=$(b64 encode '{"name":"guest","level":5}')" -d "signal=M-07&phase=EW" http://terminal.solonets.test/phase}}`,
    },
  ],
  route: ['E0', 'M-07', 'M-14', 'M-13', 'M-12', 'M-11', 'M-18', 'M-25', 'M-24', 'M-23', 'M-22', 'W3'],
  from: { kind: 'villa', name: { en: 'Guest house', ru: 'Гостевой дом' } },
  to: { kind: 'market', name: { en: 'Bazaar', ru: 'Базар' } },
  seed: 1,
  lesson: {
    en: 'Base64 hides nothing, it only packs. If a cookie carries facts about you, change them and see who believes it: role, price, user id, debug flags.',
    ru: 'Base64 ничего не прячет, это упаковка. Если cookie несёт сведения о тебе, поменяй их и посмотри, кто поверит: роль, цена, id пользователя, отладочные флаги.',
  },
  fix: {
    ask: { en: 'How should the terminal remember a visitor?', ru: 'Как терминалу помнить посетителя?' },
    options: [
      {
        code: `setCookie('seat', base64(base64(JSON.stringify(user))))`,
        why: { en: 'Packed twice is still not locked.', ru: 'Упаковать дважды — всё ещё не запереть.' },
      },
      {
        code: `setCookie('seat', base64(JSON.stringify(user)), {
  httpOnly: true, secure: true })`,
        why: {
          en: 'These flags protect the cookie from other people’s scripts, not from its owner.',
          ru: 'Эти флаги защищают cookie от чужих скриптов, а не от её владельца.',
        },
      },
      {
        code: `const id = randomBytes(32).toString('hex')
sessions.set(id, user)
setCookie('seat', id, { httpOnly: true, secure: true })`,
        ok: true,
        why: {
          en: 'The browser keeps only a random number. Everything that matters stays on the server.',
          ru: 'В браузере лежит только случайное число. Всё важное остаётся на сервере.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'terminal.solonets.test': (req, ctx) => {
        const note = cookies(req).seat;
        if (req.path === '/') {
          const seat = b64encode(JSON.stringify({ name: 'guest', level: 1 }));
          return text(200, 'Welcome, guest. Take a seat.\nPOST /phase needs level 5.', { 'set-cookie': `seat=${seat}` });
        }
        if (req.path !== '/phase') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        if (!note) return text(401, 'No seat. Start at /');
        let me: { name?: unknown; level?: unknown } | null = null;
        try {
          me = JSON.parse(b64decode(note) ?? '');
        } catch {
          /* answered below */
        }
        if (!me || typeof me !== 'object') return text(400, 'Cannot read your seat.');
        if (!(Number(me.level) >= 5)) return text(403, `${me.name}: level ${me.level}, need 5.`);
        const body = readBody(req) ?? {};
        return setPhase(ctx, String(body.signal ?? ''), body.phase);
      },
    },
  }),
};
