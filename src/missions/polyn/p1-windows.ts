import { got, sent } from '../steps';
import { setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const PRICE = 5000;

export const windows: Mission = {
  id: 'windows',
  title: { en: 'Three windows', ru: 'Три окна' },
  weakness: { name: { en: 'A step that can be skipped', ru: 'Шаг, который можно пропустить' }, cwe: 841 },
  brief: {
    en: 'In Polyn everything has a price. A permit to switch the lights costs 5000, and there are three windows for it: apply, pay, collect. Each window sends you on to the next one. You have no money, but you know how to walk.',
    ru: 'В Полыни всё платное. Разрешение переключать светофоры стоит 5000, и выдают его в трёх окнах: подать заявку, оплатить, забрать. Каждое окно отправляет к следующему. Денег у тебя нет, зато ходить ты умеешь.',
  },
  known: [
    { en: 'The rules: {{http://permit.polyn.test/}}', ru: 'Порядок: {{http://permit.polyn.test/}}' },
    { en: 'The first window: {{curl -d "name=me" http://permit.polyn.test/apply}}', ru: 'Первое окно: {{curl -d "name=me" http://permit.polyn.test/apply}}' },
  ],
  hints: [
    {
      en: 'Apply at the first window and read where it sends you: {{curl -d "name=me" http://permit.polyn.test/apply}}',
      ru: 'Подай заявку в первом окне и прочитай, куда тебя отправят: {{curl -d "name=me" http://permit.polyn.test/apply}}',
      done: got(/"next": "POST \/pay/),
    },
    {
      en: 'The second window wants money. What does the third one ask for, and does it know whether you have been to the second?',
      ru: 'Второму окну нужны деньги. А что спрашивает третье, и знает ли оно, что ты был(а) во втором?',
      done: sent(/\/collect\b/),
    },
    {
      en: 'Go straight to the third window with the number of your application: {{curl -d "number=1" http://permit.polyn.test/collect}}',
      ru: 'Иди сразу в третье окно с номером заявки: {{curl -d "number=1" http://permit.polyn.test/collect}}',
      done: got(/"permit": "P-/),
    },
    {
      en: '{{curl -d "permit=P-1&signal=M-07&phase=EW" http://permit.polyn.test/lights}}',
      ru: '{{curl -d "permit=P-1&signal=M-07&phase=EW" http://permit.polyn.test/lights}}',
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-09', 'M-03', 'M-04', 'M-05', 'N4'],
  from: { kind: 'market', name: { en: 'Melon stall', ru: 'Бахча' } },
  to: { kind: 'office', name: { en: 'Toll office', ru: 'Дорожная касса' } },
  seed: 3,
  lesson: {
    en: 'Each window checked its own paper and trusted that the visitor had come from the one before. But the order lives in the page, and requests can be sent in any order. Write down the steps of every purchase or sign-up and try to leave one out, repeat one, or swap two.',
    ru: 'Каждое окно проверяло свою бумажку и верило, что посетитель пришёл из предыдущего. Но порядок живёт только на странице, а запросы можно отправлять в любом. Выпиши шаги любой покупки или регистрации и попробуй один пропустить, повторить или поменять местами.',
  },
  fix: {
    ask: { en: 'What should the third window do?', ru: 'Что должно делать третье окно?' },
    options: [
      {
        code: `if (!req.headers.referer?.endsWith('/pay'))
  return res.sendStatus(403);`,
        why: {
          en: 'The address of the page before is written by the visitor. curl -H "Referer: ..." and the window is happy.',
          ru: 'Адрес предыдущей страницы пишет сам посетитель. curl -H "Referer: ..." и окно довольно.',
        },
      },
      {
        code: `const a = await Application.findById(number);
if (a?.state !== 'paid') return res.sendStatus(402);
a.state = 'issued';`,
        ok: true,
        why: {
          en: 'The state is kept on the server and only the payment itself can change it to "paid". In whatever order you walk, the third window looks it up.',
          ru: 'Состояние хранится на сервере, и перевести его в «оплачено» может только сама оплата. В каком порядке ни ходи, третье окно его проверит.',
        },
      },
      {
        code: `<button disabled={!paid}>Collect the permit</button>`,
        why: { en: 'The button is on the visitor\'s side. The window behind it is open as before.', ru: 'Кнопка находится на стороне посетителя. Окно за ней открыто, как и раньше.' },
      },
    ],
  },
  create: () => {
    const made: { name: string; issued: boolean }[] = [];
    return {
      hosts: {
        'permit.polyn.test': (req, ctx) => {
          if (req.path === '/') return text(200, `Permits for the lights, ${PRICE} each.\n\nWindow 1  POST /apply    name\nWindow 2  POST /pay      number, amount\nWindow 3  POST /collect  number\n\nWith a permit: POST /lights  permit, signal, phase\nPlease go from window to window in this order.`);
          if (!['/apply', '/pay', '/collect', '/lights'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req) ?? {};
          if (req.path === '/apply') {
            if (!body.name) return json(400, { error: 'name is empty' });
            if (made.length < 1000) made.push({ name: String(body.name).slice(0, 40), issued: false });
            return json(200, { number: made.length, price: PRICE, next: 'POST /pay with number and amount' });
          }
          if (req.path === '/lights') {
            const n = Number(/^P-(\d{1,4})$/.exec(String(body.permit ?? ''))?.[1] ?? 0);
            if (!made[n - 1]?.issued) return json(403, { error: 'no such permit' });
            return setPhase(ctx, String(body.signal ?? ''), body.phase);
          }
          const one = made[Number(body.number) - 1];
          if (!one) return json(404, { error: 'no application with this number' });
          if (req.path === '/pay') return json(402, { error: `Your purse holds 0, the permit costs ${PRICE}`, next: 'POST /collect when it is paid' });
          one.issued = true;
          return json(200, { permit: `P-${Number(body.number)}`, name: one.name, use: 'POST /lights with permit, signal, phase' });
        },
      },
    };
  },
};
