import { sent } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const MAC = '618';
const PASS = 'BREAD-7';

export const bread: Mission = {
  id: 'bread',
  title: { en: 'Fresh bread at night', ru: 'Свежий хлеб среди ночи' },
  weakness: { name: { en: 'The time of the visitor, and a signature cut short', ru: 'Время от гостя и обрезанная подпись' }, cwe: 807 },
  chain: [
    { name: { en: 'Trust in the time the visitor sends', ru: 'Доверие ко времени, которое прислал гость' }, cwe: 807 },
    { name: { en: 'Signature cut down to three digits', ru: 'Подпись, обрезанная до трёх цифр' }, cwe: 326 },
  ],
  brief: {
    en: 'Posts, then the tram, then posts again: three walls behind one car. A baker has lent you a pass for the posts, good from six to ten in the morning. The depot takes orders for the points with a code at the end. It is twenty to eleven at night.',
    ru: 'Столбики, потом трамвай, потом снова столбики: три стены за одной машиной. Пекарь одолжил пропуск через столбики, он действует с шести до десяти утра. Депо принимает заказы на стрелки с кодом в конце. Сейчас без двадцати одиннадцать вечера.',
  },
  known: [
    { en: `The terminal at the posts: {{curl -d '{"pass":"${PASS}","post":"K3","time":"22:40"}' http://posts.yasen.test/open}}`, ru: `Терминал у столбиков: {{curl -d '{"pass":"${PASS}","post":"K3","time":"22:40"}' http://posts.yasen.test/open}}` },
    { en: 'Orders for the points: {{http://depot.yasen.test/orders}}', ru: 'Заказы на стрелки: {{http://depot.yasen.test/orders}}' },
    { en: 'Points Y3 are at M-17.', ru: 'Стрелка Y3 — на M-17.' },
  ],
  hints: [
    {
      en: 'The terminal tells you why it refuses. Where does it know the time from?',
      ru: 'Терминал говорит, почему отказал. А откуда он знает, который час?',
      part: 'post',
      done: sent(/"time": ?"0[6-9]:/),
    },
    {
      en: `{{curl -d '{"pass":"${PASS}","post":"K3","time":"07:15"}' http://posts.yasen.test/open}}`,
      ru: `{{curl -d '{"pass":"${PASS}","post":"K3","time":"07:15"}' http://posts.yasen.test/open}}`,
      part: 'post',
    },
    {
      en: 'The code is made with a real key, but only three digits of it are left. How many are there? And {{/check}} says right or wrong as often as you ask.',
      ru: 'Код посчитан с настоящим ключом, но от него оставили три цифры. Сколько их всего? А {{/check}} отвечает «да» или «нет» сколько угодно раз.',
      part: 'tram',
      done: sent(/^fuzz .*\/check/),
    },
    {
      en: `{{fuzz 000..999 curl "http://depot.yasen.test/check?order=Y3:side&code=FUZZ"}} and with the one that stands out: {{curl -d "order=Y3:side&code=${MAC}" http://depot.yasen.test/orders}}`,
      ru: `{{fuzz 000..999 curl "http://depot.yasen.test/check?order=Y3:side&code=FUZZ"}} и с тем, который выделяется: {{curl -d "order=Y3:side&code=${MAC}" http://depot.yasen.test/orders}}`,
      part: 'tram',
    },
  ],
  route: ['N4', 'M-05', 'M-11', 'M-17', 'M-23', 'M-22', 'M-21', 'M-27', 'S2'],
  from: { kind: 'depot', name: { en: 'Night bakery', ru: 'Ночная пекарня' } },
  to: { kind: 'market', name: { en: 'Corner shop', ru: 'Лавка на углу' } },
  seed: 1,
  chase: { patrols: [{ gate: 'N5', after: 3 }] },
  gear: { posts: true, tram: 'Y3' },
  lesson: {
    en: 'The terminal asked the visitor for the time, and the depot threw away most of its own signature to make it short. Both had a good lock and took out the one part that made it one. Look at what you send and ask of every field: why does the server not know this itself?',
    ru: 'Терминал спросил время у гостя, а депо выбросило почти всю собственную подпись, чтобы было покороче. У обоих был хороший замок, и оба вынули из него главное. Смотри, что отправляешь, и спрашивай о каждом поле: почему сервер не знает этого сам?',
  },
  fix: {
    ask: { en: 'What should the depot change?', ru: 'Что поменять в депо?' },
    options: [
      {
        code: `code = hmac(key, order).slice(0, 4)   // one digit more`,
        why: { en: 'Ten thousand instead of a thousand: ten times as long, still a minute.', ru: 'Десять тысяч вместо тысячи: в десять раз дольше, но всё равно минута.' },
      },
      {
        code: `code = hmac(key, order + '|' + number)   // all 64 digits
if (!timingSafeEqual(code, given)) return 403   // and no /check`,
        ok: true,
        why: { en: 'The whole code cannot be tried out, and with a number inside each order works once.', ru: 'Целый код не переберёшь, а с номером внутри каждый заказ сработает один раз.' },
      },
      {
        code: `code = sha256(order).slice(0, 3)   // a stronger hash`,
        why: { en: 'Now there is not even a key in it, and it is as short as before.', ru: 'Теперь в нём нет даже ключа, а длина та же.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'posts.yasen.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Terminal at the posts.\nPOST /open   {"pass", "post", "time"}\nThe app fills in the time of your phone.');
        if (req.path !== '/open') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        if (!body) return json(400, { error: 'body is not valid JSON' });
        if (body.pass !== PASS) return json(403, { error: 'no such pass' });
        const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(body.time ?? ''));
        if (!time) return json(400, { error: 'time must look like 07:15' });
        const hour = Number(time[1]);
        if (hour < 6 || hour >= 10) return json(403, { error: `pass ${PASS} is good from 06:00 to 10:00, and it is ${time[0]}` });
        return order(ctx, 'post', String(body.post ?? ''));
      },
      'depot.yasen.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Tram depot. Orders for the points: /orders');
        const write = req.path === '/orders' && req.method === 'POST';
        if (req.path === '/orders' && !write) return text(200, 'POST /orders             order=Y3:side  code=...\nGET  /check?order=&code=  is the code right?\n\ncode: the last three digits of HMAC(key, order), so that it fits on the screen of the driver.\n\nToday:\n22:10  Y3:straight  code 207  ok\n22:24  Y3:straight  code 207  ok');
        if (req.path !== '/check' && !write) return notFound();
        const { order: what, code } = (write ? readBody(req) : req.query) ?? {};
        const m = /^(Y\d):(side|straight)$/.exec(String(what ?? ''));
        if (!m) return json(400, { error: 'order is like Y3:side or Y3:straight' });
        const right = String(code ?? '') === (m[2] === 'side' ? MAC : '207');
        if (!write) return json(200, { order: m[0], code: right ? 'right' : 'wrong' });
        if (!right) return json(403, { error: 'wrong code' });
        if (m[2] === 'straight') return json(200, { points: m[1], way: 'straight on, as they are' });
        return order(ctx, 'tram', m[1]);
      },
    },
  }),
};
