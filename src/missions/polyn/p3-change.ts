import { got, sent } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

/** A day pass, in hundredths of a token. */
const PRICE = 100;

export const change: Mission = {
  id: 'change',
  title: { en: 'Keep the change', ru: 'Сдачи не надо' },
  weakness: { name: { en: 'Rounding in your favour', ru: 'Округление в твою пользу' }, cwe: 1339 },
  brief: {
    en: 'The toll roads of Polyn take tokens. A token costs one coin, a day pass with the right to switch lights costs one token. The exchange counts money in hundredths and is very proud of its exact sums. Your purse is empty.',
    ru: 'На платных дорогах Полыни расплачиваются жетонами. Жетон стоит одну монету, дневной пропуск с правом переключать светофоры — один жетон. Обменник считает деньги до сотых и очень гордится точностью. Твой кошелёк пуст.',
  },
  known: [
    { en: 'The purse: {{http://toll.polyn.test/purse}}', ru: 'Кошелёк: {{http://toll.polyn.test/purse}}' },
    { en: 'Exchange: {{curl -d "coins=1" http://toll.polyn.test/exchange}}', ru: 'Обмен: {{curl -d "coins=1" http://toll.polyn.test/exchange}}' },
    { en: 'The pass: POST {{http://toll.polyn.test/pass}}', ru: 'Пропуск: POST {{http://toll.polyn.test/pass}}' },
  ],
  hints: [
    {
      en: 'You cannot pay a whole coin. And what does a tiny part of one cost? {{curl -d "coins=0.001" http://toll.polyn.test/exchange}}',
      ru: 'Целой монеты у тебя нет. А сколько стоит её крошечная часть? {{curl -d "coins=0.001" http://toll.polyn.test/exchange}}',
      done: sent(/coins=0?\.00\d/),
    },
    {
      en: 'The coins are rounded down and the tokens to the nearest. Find a sum that costs nothing and still gives something: {{curl -d "coins=0.006" http://toll.polyn.test/exchange}}',
      ru: 'Монеты округляют вниз, а жетоны до ближайшего. Найди сумму, которая ничего не стоит, но что-то даёт: {{curl -d "coins=0.006" http://toll.polyn.test/exchange}}',
      done: got(/"paid": "0\.00",\s*"received": "0\.01"/),
    },
    {
      en: 'A hundredth is not much, so do it a hundred times: {{fuzz 001..100 curl -d "coins=0.006&n=FUZZ" http://toll.polyn.test/exchange}}',
      ru: 'Одна сотая — это мало, поэтому повтори сто раз: {{fuzz 001..100 curl -d "coins=0.006&n=FUZZ" http://toll.polyn.test/exchange}}',
      done: got(/"tokens": "[1-9]/),
    },
    {
      en: 'Buy the pass, {{curl -X POST http://toll.polyn.test/pass}}, and switch: {{curl -d "signal=M-06&phase=NS" http://toll.polyn.test/lights}}',
      ru: 'Купи пропуск, {{curl -X POST http://toll.polyn.test/pass}}, и переключай: {{curl -d "signal=M-06&phase=NS" http://toll.polyn.test/lights}}',
    },
  ],
  route: ['N5', 'M-06', 'M-12', 'M-11', 'M-10', 'M-16', 'M-22', 'M-28', 'S3'],
  from: { kind: 'bank', name: { en: 'Exchange', ru: 'Обменник' } },
  to: { kind: 'petrol', name: { en: 'Petrol station', ru: 'Заправка' } },
  seed: 4,
  lesson: {
    en: 'Two sums of one deal were rounded in different ways, and the difference went to whoever asked often enough. Wherever there is money, points or limits, try very small, very large and fractional numbers, and compare both sides of the deal to the last digit.',
    ru: 'Две суммы одной сделки округлили по-разному, и разница досталась тому, кто не поленился повторить. Везде, где есть деньги, баллы или лимиты, пробуй очень маленькие, очень большие и дробные числа и сравнивай обе стороны сделки до последнего знака.',
  },
  fix: {
    ask: { en: 'How should the exchange count?', ru: 'Как считать обменнику?' },
    options: [
      {
        code: `const paid = Math.round(coins * 100) / 100;
const received = Math.round(coins * 100) / 100;`,
        why: {
          en: 'Both sides agree now, but 0.005 in binary is a little more or less than it looks, and the next currency with another rate brings the gap back.',
          ru: 'Теперь обе стороны совпадают, но 0.005 в двоичном виде чуть больше или меньше, чем кажется, а следующая валюта с другим курсом вернёт зазор.',
        },
      },
      {
        code: `limiter.take(user.id, { perMinute: 10 });`,
        why: { en: 'The deal still gives money away, only slower. Patience is cheap.', ru: 'Сделка всё так же раздаёт деньги, просто медленнее. Терпение стоит дёшево.' },
      },
      {
        code: `if (!/^\\d+(\\.\\d\\d?)?$/.test(coins)) return res.sendStatus(400);
const cents = toCents(coins);          // whole numbers only
if (cents < 1) return res.sendStatus(400);
await move(user, { coins: -cents, tokens: +cents });`,
        ok: true,
        why: {
          en: 'Money is a whole number of the smallest unit, finer sums are refused, and what one side gets is exactly what the other side gives.',
          ru: 'Деньги — это целое число самых мелких единиц, более мелкие суммы не принимаются, и одна сторона получает ровно то, что отдала другая.',
        },
      },
    ],
  },
  create: () => {
    let tokens = 0;
    const money = (n: number) => (n / 100).toFixed(2);
    return {
      hosts: {
        'toll.polyn.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Toll roads of Polyn.\nGET  /purse\nPOST /exchange  coins (1 coin = 1 token)\nPOST /pass      a day pass, 1.00 token\nPOST /lights    signal, phase, for holders of a pass');
          if (req.path === '/purse') return json(200, { coins: '0.00', tokens: money(tokens) });
          if (!['/exchange', '/pass', '/lights'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (req.path === '/exchange') {
            const raw = String((readBody(req) ?? {}).coins ?? '');
            if (!/^\d{0,6}(\.\d{1,8})?$/.test(raw) || !raw) return json(400, { error: 'coins must be a number, for example 2.50' });
            const paid = Math.floor(Number(raw) * 100 + 1e-9);
            if (paid > 0) return json(402, { error: `this costs ${money(paid)}, your purse holds 0.00` });
            const received = Math.round(Number(raw) * 100);
            tokens = Math.min(tokens + received, 100000);
            return json(200, { paid: money(paid), received: money(received), tokens: money(tokens) });
          }
          if (req.path === '/pass') {
            if (tokens < PRICE) return json(402, { error: `a pass costs ${money(PRICE)}, you have ${money(tokens)}` });
            tokens -= PRICE;
            return json(200, { pass: 'day', use: 'POST /lights with signal and phase' }, { 'set-cookie': 'pass=day-5b0e71' });
          }
          if (cookies(req).pass !== 'day-5b0e71') return json(401, { error: 'no pass' });
          const body = readBody(req) ?? {};
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
      },
    };
  },
};
