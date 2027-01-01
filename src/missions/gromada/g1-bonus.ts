import { setPhase } from '../common';
import { got, sent } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const PRICES: Record<string, number> = { coffee: 5, wash: 15, tyres: 30 };
const GOLD = 1000;

export const bonus: Mission = {
  id: 'bonus',
  title: { en: 'Gold card', ru: 'Золотая карта' },
  weakness: { name: { en: 'Integer underflow', ru: 'Переполнение числа вниз' }, cwe: 191 },
  brief: {
    en: 'Every driver in Gromada collects points. With a thousand of them the card turns gold, and a gold driver may ask for a green light. You have twenty. On the way there is a roundabout: no lights on it, Rook lets the others go first, and that does not count as a stop.',
    ru: 'В Громаде каждый водитель копит баллы. За тысячу карта становится золотой, а золотым разрешено просить зелёный. У тебя двадцать. По дороге будет кольцо: светофоров на нём нет, Грач пропускает тех, кто едет по кругу, и остановкой это не считается.',
  },
  known: [
    { en: 'The drivers’ club: {{http://club.gromada.test/}}', ru: 'Клуб водителей: {{http://club.gromada.test/}}' },
    { en: 'Your card: {{http://club.gromada.test/card}}', ru: 'Твоя карта: {{http://club.gromada.test/card}}' },
  ],
  hints: [
    {
      en: 'Points cannot be earned today, only spent. Spend some and watch the number on the card.',
      ru: 'Заработать баллы сегодня негде, можно только тратить. Потрать немного и следи за числом на карте.',
      done: sent(/\/spend/),
    },
    {
      en: 'The club never says “not enough”. The card stores the points in two bytes, and two bytes know no minus. What comes before zero?',
      ru: 'Клуб ни разу не сказал «не хватает». Баллы лежат в двух байтах, а два байта не знают минуса. Что идёт перед нулём?',
      done: got(/"points": 6\d{4}/),
    },
    {
      en: 'Buy more than you can pay for: {{curl -d "item=tyres" http://club.gromada.test/spend}}, and then ask as a gold driver: {{curl -d "signal=M-08&phase=EW" http://club.gromada.test/green}}',
      ru: 'Купи больше, чем можешь оплатить: {{curl -d "item=tyres" http://club.gromada.test/spend}}, а потом проси как золотой водитель: {{curl -d "signal=M-08&phase=EW" http://club.gromada.test/green}}',
    },
  ],
  route: ['W1', 'M-08', 'M-09', 'M-10', 'M-11', 'M-12', 'M-13', 'M-06', 'N5'],
  from: { kind: 'market', name: { en: 'Pizzeria', ru: 'Пиццерия' } },
  to: { kind: 'hotel', name: { en: 'Safe flat', ru: 'Явочная квартира' } },
  seed: 1,
  lesson: {
    en: 'Twenty minus thirty became 65526, since the number had nowhere to go below zero. Where something is counted, take away more than there is, and try zero, a minus and a very large number as well.',
    ru: 'Двадцать минус тридцать стало 65526: ниже нуля этому числу идти некуда. Там, где что-то считают, отними больше, чем есть, и заодно попробуй ноль, минус и очень большое число.',
  },
  fix: {
    ask: { en: 'What does the till have to do before it takes points away?', ru: 'Что должна сделать касса, прежде чем списать баллы?' },
    options: [
      {
        code: `uint32_t points;   // instead of uint16_t`,
        why: { en: 'Below zero there are four billion now instead of sixty-five thousand. The card is even more golden.', ru: 'Теперь ниже нуля не шестьдесят пять тысяч, а четыре миллиарда. Карта стала ещё золотее.' },
      },
      {
        code: `if (price > card.points)
  return refuse("not enough points");
card.points -= price;`,
        ok: true,
        why: { en: 'The comparison comes before the subtraction, so the number never gets below zero.', ru: 'Сравнение стоит до вычитания, и число никогда не уходит ниже нуля.' },
      },
      {
        code: `card.points -= price;
if (card.points < 0) card.points = 0;`,
        why: { en: 'A number without a sign is never less than zero. This line will never run.', ru: 'Число без знака никогда не меньше нуля. Эта строка не сработает ни разу.' },
      },
    ],
  },
  create: () => {
    let points = 20;
    const card = () => ({ driver: 'guest-4410', points, level: points >= GOLD ? 'gold' : 'paper' });
    return {
      hosts: {
        'club.gromada.test': (req, ctx) => {
          if (req.path === '/') return text(200, `Drivers’ club of Gromada.\n\nGET  /card\nPOST /spend   item=${Object.keys(PRICES).join(' | ')}   (${Object.values(PRICES).join(', ')} points)\nPOST /green   signal, phase   for gold cards, from ${GOLD} points\n\nController: 8-bit, card memory: 2 bytes for points.`);
          if (req.path === '/card') return json(200, card());
          if (req.method !== 'POST') return ['/spend', '/green'].includes(req.path) ? json(405, { error: 'use POST' }) : notFound();
          const body = readBody(req) ?? {};
          if (req.path === '/spend') {
            const price = Object.hasOwn(PRICES, String(body.item)) ? PRICES[String(body.item)] : 0;
            if (!price) return json(400, { error: `item: ${Object.keys(PRICES).join(', ')}` });
            points = (points - price) & 0xffff;
            return json(200, { bought: body.item, paid: price, ...card() });
          }
          if (req.path !== '/green') return notFound();
          if (points < GOLD) return json(403, { error: `gold begins at ${GOLD} points, you have ${points}` });
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
      },
    };
  },
};
