import { got, sent } from '../steps';
import { setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const header: Mission = {
  id: 'header',
  title: { en: 'Calling from the office', ru: 'Звоню из офиса' },
  weakness: { name: { en: 'Trust in a client-supplied address', ru: 'Доверие к адресу, который прислал клиент' }, cwe: 290 },
  brief: {
    en: 'No passwords here at all: the desk serves the office network and turns everybody else away. The desk stands behind a proxy, so it has to be told where a visitor comes from.',
    ru: 'Паролей здесь нет вовсе: пульт обслуживает офисную сеть, а остальных разворачивает. Стоит он за прокси, поэтому о том, откуда пришёл посетитель, ему кто-то рассказывает.',
  },
  known: [
    { en: 'Desk: {{http://office.solonets.test/}}', ru: 'Пульт: {{http://office.solonets.test/}}' },
    {
      en: 'Switching: POST /phase, body signal=M-01&phase=NS',
      ru: 'Переключение: POST /phase, тело signal=M-01&phase=NS',
    },
  ],
  hints: [
    {
      en: 'Read the refusal to the end. Which address does the desk see, and how did it learn it?',
      ru: 'Дочитай отказ до конца. Какой адрес видит пульт и откуда он его узнал?',
      done: got(/You came from/),
    },
    {
      en: 'A proxy passes the visitor’s address in the header {{X-Forwarded-For}}. Nobody stops you from sending that header yourself.',
      ru: 'Прокси передаёт адрес посетителя в заголовке {{X-Forwarded-For}}. Никто не мешает прислать этот заголовок самому.',
      done: sent(/^x-forwarded-for: /m),
    },
    {
      en: '{{curl -H "X-Forwarded-For: 10.20.0.5" -d "signal=M-01&phase=NS" http://office.solonets.test/phase}}',
      ru: '{{curl -H "X-Forwarded-For: 10.20.0.5" -d "signal=M-01&phase=NS" http://office.solonets.test/phase}}',
    },
  ],
  route: ['N0', 'M-01', 'M-08', 'M-15', 'M-16', 'M-17', 'M-24', 'M-23', 'M-22', 'W3'],
  from: { kind: 'office', name: { en: 'Office', ru: 'Офис' } },
  to: { kind: 'petrol', name: { en: 'Petrol', ru: 'Заправка' } },
  seed: 1,
  lesson: {
    en: 'A header is text that anyone can type. Whenever a site treats you by address, country or “internal” status, try X-Forwarded-For, X-Real-IP, Forwarded and the like.',
    ru: 'Заголовок — это текст, который может написать кто угодно. Если сайт делит людей по адресу, стране или признаку «свой», попробуй X-Forwarded-For, X-Real-IP, Forwarded и их родственников.',
  },
  fix: {
    ask: { en: 'Where should the visitor’s address come from?', ru: 'Откуда брать адрес посетителя?' },
    options: [
      {
        code: `const ip = req.headers['x-forwarded-for']
  .split(',')[0].trim()
if (!OFFICE.contains(ip)) return forbidden()`,
        why: {
          en: 'This is the hole itself: the first item of the list is written by the client.',
          ru: 'Это и есть сама дыра: первый элемент списка пишет клиент.',
        },
      },
      {
        code: `// one proxy of ours stands in front
const seen = req.headers['x-forwarded-for'].split(',')
const ip = fromProxy(req) ? seen.at(-1).trim()
                          : req.socket.remoteAddress
if (!OFFICE.contains(ip) || !req.user) return forbidden()`,
        ok: true,
        why: {
          en: 'The last item was added by our own proxy, and only its word counts. A login on top: being in the office is not the same as being allowed.',
          ru: 'Последний элемент дописал наш собственный прокси, верим только ему. И сверху вход по учётке: находиться в офисе ещё не значит иметь право.',
        },
      },
      {
        code: `const ip = req.headers['x-real-ip']
        ?? req.headers['x-forwarded-for']
if (!OFFICE.contains(ip)) return forbidden()`,
        why: {
          en: 'Another header, the same author.',
          ru: 'Заголовок другой, автор тот же.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'office.solonets.test': (req, ctx) => {
        const ip = (req.headers['x-forwarded-for'] ?? '203.0.113.50').split(',')[0].trim();
        if (!/^10\.20\.\d{1,3}\.\d{1,3}$/.test(ip)) {
          return text(403, `Office network only (10.20.0.0/16).\nYou came from ${ip}, says the proxy (x-forwarded-for).`);
        }
        if (req.path === '/') return text(200, `Good morning, ${ip}.\nPOST /phase signal=M-01&phase=NS`);
        if (req.path !== '/phase') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req) ?? {};
        return setPhase(ctx, String(body.signal ?? ''), body.phase);
      },
    },
  }),
};
