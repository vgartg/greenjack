import { got } from '../steps';
import { badJson, order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const double: Mission = {
  id: 'double',
  title: { en: 'The double', ru: 'Двойник' },
  weakness: { name: { en: 'A payment message from anybody (unsigned webhook)', ru: 'Сообщение об оплате от кого угодно (вебхук без подписи)' }, cwe: 345 },
  brief: {
    en: 'Zlatov has an orange taxi, the same model and the same colour. Patrols follow whichever orange car is closer, and then spend twelve seconds looking at the papers of an innocent driver. A taxi sets off once the bank reports that the ride is paid. You are not going to pay.',
    ru: 'В Златове есть оранжевое такси, та же модель и тот же цвет. Патруль гонится за той оранжевой машиной, что ближе, а потом двенадцать секунд изучает документы ни в чём не виноватого таксиста. Такси выезжает, когда банк сообщит, что поездка оплачена. Платить ты не собираешься.',
  },
  known: [
    { en: 'Orders: {{http://taxi.zlatov.test/}}', ru: 'Заказы: {{http://taxi.zlatov.test/}}' },
    {
      en: `Ordering a ride: {{curl -d '{"to":"M-10"}' http://taxi.zlatov.test/orders}}`,
      ru: `Так заказывают поездку: {{curl -d '{"to":"M-10"}' http://taxi.zlatov.test/orders}}`,
    },
    {
      en: 'The taxi comes in at the edge of the town that is nearest to the junction you name. It has to come between you and the patrols.',
      ru: 'Такси въезжает с той окраины, что ближе к названному перекрёстку. Оно должно оказаться между тобой и патрулями.',
    },
  ],
  hints: [
    {
      en: 'Order a ride and look at the answer: the car waits for somebody. Who tells the taxi office that the money has come, and where?',
      ru: 'Закажи поездку и посмотри на ответ: машина чего-то ждёт. Кто и куда сообщает таксопарку, что деньги пришли?',
      done: got(/waiting for the bank/),
    },
    {
      en: '{{http://taxi.zlatov.test/for-banks}} explains to the bank what its message looks like. Does anything in it prove that it comes from the bank?',
      ru: '{{http://taxi.zlatov.test/for-banks}} объясняет банку, как должно выглядеть сообщение. Есть ли в нём хоть что-то, что доказывает: пишет банк?',
      done: got(/POST \/hooks\/paid/),
    },
    {
      en: `{{curl -d '{"order":1071,"to":"M-10","status":"paid"}' http://taxi.zlatov.test/hooks/paid}}`,
      ru: `{{curl -d '{"order":1071,"to":"M-10","status":"paid"}' http://taxi.zlatov.test/hooks/paid}}`,
    },
  ],
  route: ['E2', 'M-18', 'M-17', 'M-16', 'M-15', 'M-21', 'M-20', 'M-26', 'S1'],
  from: { kind: 'hotel', name: { en: 'Grand Hotel', ru: 'Гранд-отель' } },
  to: { kind: 'depot', name: { en: 'River station', ru: 'Речной вокзал' } },
  seed: 20,
  chase: { patrols: [{ gate: 'W4', after: 4 }, { gate: 'W0', after: 4 }] },
  gear: { taxi: true },
  lesson: {
    en: 'The bank never came into it. An address that other services write to can be written to by anybody, so every such message needs a signature with a shared secret, and the order has to be looked up before it is believed. The same message worked twice, too.',
    ru: 'Банк в этом вообще не участвовал. На адрес, куда пишут другие сервисы, может написать кто угодно, поэтому каждому такому сообщению нужна подпись общим секретом, а сам заказ надо сверить, прежде чем верить. И одно сообщение сработало не один раз.',
  },
  fix: {
    ask: { en: 'How does the taxi office know that the bank is writing?', ru: 'Как таксопарку понять, что пишет банк?' },
    options: [
      {
        code: `app.post('/hooks/' + LONG_RANDOM_PATH, paid)`,
        why: {
          en: 'An address is not a secret: it stands in journals, in the settings of the bank and in this very page for banks.',
          ru: 'Адрес не секрет: он лежит в журналах, в настройках банка и на той самой странице для банков.',
        },
      },
      {
        code: `if (req.body.from !== 'City Bank') return deny()`,
        why: { en: 'Anybody can write that they are the bank. You would, too.', ru: 'Написать, что ты банк, может каждый. И ты бы так и написал.' },
      },
      {
        code: `const mac = hmac(SHARED, req.rawBody)
if (!equal(mac, req.headers['x-signature'])) return deny()
const order = await orders.take(req.body.order, 'waiting')
if (!order) return deny()   // unknown or paid before
send(order.to)`,
        ok: true,
        why: {
          en: 'The signature proves who writes, the order is taken from our own table, and a second copy finds nothing that waits.',
          ru: 'Подпись доказывает, кто пишет, адрес берётся из собственной таблицы, а второй копии уже нечего оплачивать.',
        },
      },
    ],
  },
  create: () => {
    let last = 1070;
    return {
      hosts: {
        'taxi.zlatov.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Orange Taxi, Zlatov. One car, always clean.\n\nPOST /orders   {"to": "M-10"}\nThe car leaves when the bank tells us that you have paid.\n\nFor banks: /for-banks');
          if (req.path === '/for-banks') return text(200, 'Dear bank, when somebody has paid, please tell us:\n\nPOST /hooks/paid   {"order": 1070, "to": "M-22", "status": "paid"}\n\nWe believe you at once. No key needed, we have known each other for years.');
          if (req.path !== '/orders' && req.path !== '/hooks/paid') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req);
          if (!body) return badJson();
          const to = String(body.to ?? '');
          if (!ctx.has(to)) return json(404, { error: `no junction ${to || '(empty)'}` });
          if (req.path === '/orders') return json(201, { order: ++last, to, price: 300, status: 'waiting for the bank' });
          const n = Number(body.order);
          if (!Number.isInteger(n) || n < 1000 || n > last) return json(404, { error: 'no such order' });
          if (body.status !== 'paid') return json(200, { order: n, status: 'still waiting' });
          return order(ctx, 'taxi', to);
        },
      },
    };
  },
};
