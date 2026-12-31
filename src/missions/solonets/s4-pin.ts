import { got, sent } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const PIN = '7306';

export const pin: Mission = {
  id: 'pin',
  title: { en: 'Four digits', ru: 'Четыре цифры' },
  weakness: { name: { en: 'No limit on attempts', ru: 'Нет ограничения на число попыток' }, cwe: 307 },
  brief: {
    en: 'The fish market has its own panel on the wall, with a PIN of four digits. It was set by the director in person and he told nobody. The panel is patient.',
    ru: 'У рыбного рынка свой щиток на стене, с PIN из четырёх цифр. Директор ставил его лично и никому не сказал. Щиток терпелив.',
  },
  known: [
    { en: 'Unlock: {{curl -d "pin=0000" http://panel.solonets.test/unlock}}', ru: 'Открыть: {{curl -d "pin=0000" http://panel.solonets.test/unlock}}' },
    { en: 'Then: POST /phase, body signal=M-21&phase=EW', ru: 'Потом: POST /phase, тело signal=M-21&phase=EW' },
  ],
  hints: [
    {
      en: 'How many four digit codes are there? And what happens after the third wrong one? The tenth?',
      ru: 'Сколько всего кодов из четырёх цифр? А что случится после третьей ошибки? После десятой?',
      done: sent(/^fuzz /),
    },
    {
      en: '{{fuzz}} takes a range as well as a list: 0000..9999. It puts each value in place of the word FUZZ and shows the answers that stand out.',
      ru: '{{fuzz}} понимает не только списки, но и диапазоны: 0000..9999. Каждое значение встаёт на место слова FUZZ, а в конце видно ответы, не похожие на другие.',
    },
    {
      en: '{{fuzz 0000..9999 curl -d "pin=FUZZ" http://panel.solonets.test/unlock}}',
      ru: '{{fuzz 0000..9999 curl -d "pin=FUZZ" http://panel.solonets.test/unlock}}',
      done: got(/^HTTP 200[^]*Unlocked/),
    },
    {
      en: 'The panel is open, the cookie is with you: {{curl -d "signal=M-21&phase=EW" http://panel.solonets.test/phase}}',
      ru: 'Щиток открыт, cookie уже у тебя: {{curl -d "signal=M-21&phase=EW" http://panel.solonets.test/phase}}',
    },
  ],
  route: ['E2', 'M-21', 'M-20', 'M-19', 'M-18', 'M-17', 'M-10', 'M-03', 'N2'],
  from: { kind: 'market', name: { en: 'Fish market', ru: 'Рыбный рынок' } },
  to: { kind: 'hotel', name: { en: 'Restaurant', ru: 'Ресторан' } },
  seed: 1,
  lesson: {
    en: 'Ten thousand options are nothing for a loop. Check every place that asks for something short: PINs, codes from messages, coupons, invite numbers. On a real target ask first how many requests are allowed.',
    ru: 'Десять тысяч вариантов для цикла — ничто. Проверяй все места, где спрашивают что-то короткое: PIN, коды из SMS, купоны, номера приглашений. На настоящей цели сначала узнай, сколько запросов разрешено.',
  },
  fix: {
    ask: { en: 'What stops the guessing?', ru: 'Что остановит перебор?' },
    options: [
      {
        code: `if (attempts.get(req.headers['x-forwarded-for']) > 5)
  return tooMany()`,
        why: {
          en: 'Remember the office network: the attacker writes a new address into every request.',
          ru: 'Вспомни офисную сеть: атакующий впишет в каждый запрос новый адрес.',
        },
      },
      {
        code: `if (panel.failures >= 5) {
  if (now() < panel.last + delay(panel.failures)) return tooMany()
}
// delay grows: 1 min, 5 min, 1 hour, and an alarm`,
        ok: true,
        why: {
          en: 'The count belongs to the panel, not to the visitor, so changing the address does not help. At this speed ten thousand codes take years.',
          ru: 'Счётчик принадлежит щитку, а не посетителю, и смена адреса не помогает. С такой скоростью десять тысяч кодов — это годы.',
        },
      },
      {
        code: `await sleep(300) // slow the robots down
return wrongPin()`,
        why: {
          en: 'A hundred requests at once wait their 300 ms together. The whole range takes half a minute.',
          ru: 'Сто запросов сразу ждут свои 300 мс одновременно. Весь диапазон займёт полминуты.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'panel.solonets.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Fish market, signal panel.\nPOST /unlock pin=....');
        const body = readBody(req) ?? {};
        if (req.path === '/unlock') {
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (String(body.pin ?? '') !== PIN) return text(403, 'Wrong PIN. Try again.');
          return text(200, 'Unlocked. POST /phase signal=M-01&phase=NS', { 'set-cookie': 'panel=open-92ce1b' });
        }
        if (req.path !== '/phase') return notFound();
        if (cookies(req).panel !== 'open-92ce1b') return text(401, 'The panel is locked.');
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        return setPhase(ctx, String(body.signal ?? ''), body.phase);
      },
    },
  }),
};
