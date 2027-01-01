import { got, sent } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const PRICE = 3;

export const twice: Mission = {
  id: 'twice',
  title: { en: 'One welcome gift', ru: 'Один подарок новичку' },
  weakness: { name: { en: 'Race condition', ru: 'Состояние гонки' }, cwe: 362 },
  brief: {
    en: 'The taxi drivers of Zarnitsa buy green light with points. A newcomer gets one point as a gift, once. A pass costs three. The accounts are kept carefully: the gift is checked before it is given. Before, that is the word.',
    ru: 'Таксисты Зарницы покупают зелёный свет за баллы. Новичку дарят один балл, один раз. Пропуск стоит три. Учёт аккуратный: перед выдачей подарок проверяют. Перед выдачей — вот это и важно.',
  },
  known: [
    { en: 'Sign up: {{curl -X POST http://taxi.zarnitsa.test/join}}', ru: 'Записаться: {{curl -X POST http://taxi.zarnitsa.test/join}}' },
    { en: 'The gift: {{curl -X POST http://taxi.zarnitsa.test/gift}}', ru: 'Подарок: {{curl -X POST http://taxi.zarnitsa.test/gift}}' },
    { en: 'The pass: {{curl -X POST http://taxi.zarnitsa.test/pass}}', ru: 'Пропуск: {{curl -X POST http://taxi.zarnitsa.test/pass}}' },
    { en: 'Then: POST /phase, body signal=M-03&phase=NS', ru: 'Потом: POST /phase, тело signal=M-03&phase=NS' },
  ],
  hints: [
    {
      en: 'Look at how the gift is given: {{http://taxi.zarnitsa.test/source}}. Between the check and the note that the gift is gone some time passes.',
      ru: 'Посмотри, как выдают подарок: {{http://taxi.zarnitsa.test/source}}. Между проверкой и отметкой, что подарок выдан, проходит время.',
      done: got(/await bank\.add/),
    },
    {
      en: 'If several requests arrive in the same instant, each of them still sees that there was no gift. The console can send them so: {{together}} and then the usual curl. The gift must not have been taken before. Too late? Sign up again.',
      ru: 'Если несколько запросов придут в одно мгновение, каждый увидит, что подарка ещё не было. Консоль так умеет: {{together}}, а дальше обычный curl. Подарок не должен быть взят раньше. Уже взят? Запишись заново.',
      done: sent(/^together/),
    },
    {
      en: 'A new driver first: {{curl -X POST http://taxi.zarnitsa.test/join}} Then {{together 5 curl -X POST http://taxi.zarnitsa.test/gift}} and buy the pass: {{curl -X POST http://taxi.zarnitsa.test/pass}}',
      ru: 'Сначала новый водитель: {{curl -X POST http://taxi.zarnitsa.test/join}} Потом {{together 5 curl -X POST http://taxi.zarnitsa.test/gift}} и купи пропуск: {{curl -X POST http://taxi.zarnitsa.test/pass}}',
      done: got(/The pass is yours/),
    },
    { en: '{{curl -d "signal=M-03&phase=NS" http://taxi.zarnitsa.test/phase}}', ru: '{{curl -d "signal=M-03&phase=NS" http://taxi.zarnitsa.test/phase}}' },
  ],
  route: ['N2', 'M-03', 'M-09', 'M-15', 'M-21', 'M-27', 'M-28', 'M-22', 'M-23', 'M-24', 'E3'],
  from: { kind: 'petrol', name: { en: 'Petrol', ru: 'Заправка' } },
  to: { kind: 'villa', name: { en: 'Lake house', ru: 'Дом у озера' } },
  seed: 4,
  lesson: {
    en: 'Check first, write afterwards: in the gap between the two many requests fit. Look for everything that may be done once or only while there is enough: gifts, coupons, votes, withdrawals. Send the same request several times at once.',
    ru: 'Сначала проверить, потом записать: в зазор между ними помещается много запросов. Ищи всё, что можно сделать один раз или пока хватает остатка: подарки, купоны, голоса, списания. Отправь один и тот же запрос несколько раз одновременно.',
  },
  fix: {
    ask: { en: 'How is the gift given only once?', ru: 'Как выдать подарок только один раз?' },
    options: [
      {
        code: `if (await hasGift(user)) return sorry()
await sleep(random(50))`,
        why: {
          en: 'The gap has become wider. Send more requests and some of them will fit.',
          ru: 'Зазор стал шире. Пошли побольше запросов, и часть из них в него попадёт.',
        },
      },
      {
        code: `const { rowCount } = await db.query(
  'UPDATE users SET gift = true, points = points + 1 WHERE id = $1 AND NOT gift', [user.id])
if (!rowCount) return sorry()`,
        ok: true,
        why: {
          en: 'The check and the note are one step of the database, and nobody can get in between.',
          ru: 'Проверка и отметка — одно действие базы, и вклиниться между ними никто не может.',
        },
      },
      {
        code: `button.disabled = true // in the page, after the first click`,
        why: { en: 'Nobody has to use the button.', ru: 'Пользоваться кнопкой никто не обязан.' },
      },
    ],
  },
  create: () => {
    const drivers: { gift: boolean; points: number; pass: boolean }[] = [];
    return {
      hosts: {
        'taxi.zarnitsa.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Green for taxis.\nPOST /join\nPOST /gift   one point, once\nPOST /pass   three points\nPOST /phase  signal, phase\nGET  /source we have nothing to hide');
          if (req.path === '/source') {
            return text(200, `app.post('/gift', async (req, res) => {\n  if (req.user.gift) return res.status(409).send('You have had yours.')\n  await bank.add(req.user, 1)      // takes about 30 ms\n  req.user.gift = true\n  await req.user.save()\n  res.send('A point for you.')\n})`);
          }
          if (!['/join', '/gift', '/pass', '/phase'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (req.path === '/join') {
            drivers.push({ gift: false, points: 0, pass: false });
            return text(200, 'Welcome, driver. Your gift is waiting.', { 'set-cookie': `driver=d${drivers.length}` });
          }
          const me = drivers[Number(/^d(\d+)$/.exec(cookies(req).driver ?? '')?.[1] ?? 0) - 1];
          if (!me) return text(401, 'Join first.');
          if (req.path === '/gift') {
            // Whoever comes in the same instant has read the same line.
            const read = (req.crowd ?? {}) as { gift?: boolean };
            read.gift ??= me.gift;
            if (read.gift) return text(409, 'You have had yours.');
            me.points++;
            me.gift = true;
            return text(200, `A point for you. Points: ${me.points}`);
          }
          if (req.path === '/pass') {
            if (me.pass) return text(200, 'The pass is yours already.');
            if (me.points < PRICE) return text(402, `A pass costs ${PRICE} points, you have ${me.points}.`);
            me.points -= PRICE;
            me.pass = true;
            return text(200, 'The pass is yours. POST /phase signal=M-01&phase=NS');
          }
          if (!me.pass) return text(403, 'Only with a pass.');
          const body = readBody(req) ?? {};
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
      },
    };
  },
};
