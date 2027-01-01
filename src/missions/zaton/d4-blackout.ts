import { got } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const blackout: Mission = {
  id: 'blackout',
  title: { en: 'Lights out', ru: 'Погасли' },
  weakness: { name: { en: 'Amounts below zero', ru: 'Количество меньше нуля' }, cwe: 1284 },
  brief: {
    en: 'A museum has lost a small painting. Patrols are coming from three sides. The quarter you leave hangs on one substation with six junctions, and anybody in Zaton may reserve a little power, for a stall at the fair, say.',
    ru: 'Музей лишился небольшой картины. Патрули едут с трёх сторон. Квартал, из которого ты выезжаешь, висит на одной подстанции с шестью перекрёстками, а зарезервировать немного энергии может каждый житель, например для палатки на ярмарке.',
  },
  known: [
    { en: 'Grid: {{http://grid.zaton.test/feeders/P1}}', ru: 'Сеть: {{http://grid.zaton.test/feeders/P1}}' },
    { en: 'Reserve: {{curl -d "kw=5" http://grid.zaton.test/feeders/P1/reserve}}', ru: 'Резерв: {{curl -d "kw=5" http://grid.zaton.test/feeders/P1/reserve}}' },
    {
      en: 'Without power the junctions go dark for 16 seconds and cars pass one at a time. This holds up whoever comes into the quarter, so be through first.',
      ru: 'Без тока перекрёстки гаснут на 16 секунд, и машины проезжают по одной. Застрянет каждый, кто заедет в квартал, поэтому проскочи первым.',
    },
  ],
  hints: [
    {
      en: 'A breaker trips when something is wrong with the load. You cannot take too much: large orders are refused. What other wrong amounts are there?',
      ru: 'Автомат выбивает, когда с нагрузкой что-то не так. Взять слишком много не дадут. А какие ещё бывают неправильные количества?',
      done: got(/not more than 20/),
    },
    {
      en: 'The check says “not more than 20”. A number below zero is certainly not more than 20.',
      ru: 'Проверка гласит «не больше 20». Число меньше нуля точно не больше 20.',
    },
    {
      en: '{{curl -d "kw=-900" http://grid.zaton.test/feeders/P1/reserve}}',
      ru: '{{curl -d "kw=-900" http://grid.zaton.test/feeders/P1/reserve}}',
    },
  ],
  route: ['N5', 'M-06', 'M-05', 'M-04', 'M-10', 'M-16', 'M-15', 'M-21', 'M-20', 'M-26', 'S1'],
  from: { kind: 'museum', name: { en: 'Museum', ru: 'Музей' } },
  to: { kind: 'depot', name: { en: 'Removals', ru: 'Грузоперевозки' } },
  seed: 36,
  chase: { patrols: [{ gate: 'S1', after: 3 }, { gate: 'E2', after: 5 }, { gate: 'N0', after: 7 }] },
  gear: { power: { id: 'P1', street: 'M-11:M-12', feeds: ['M-04', 'M-05', 'M-06', 'M-10', 'M-11', 'M-12'] } },
  lesson: {
    en: 'Everybody checks the upper limit and forgets the lower one. Put a minus in front of every amount you may enter: pieces in a basket, points, refunds, transfers. Zero, fractions and very large numbers are worth a try as well.',
    ru: 'Верхнюю границу проверяют все, про нижнюю забывают. Ставь минус перед каждым количеством, которое можно ввести: штуки в корзине, баллы, возвраты, переводы. Ноль, дроби и огромные числа тоже стоит попробовать.',
  },
  fix: {
    ask: { en: 'What should the reserve form accept?', ru: 'Что должна принимать форма резерва?' },
    options: [
      {
        code: `const kw = Math.abs(Number(body.kw))
if (kw > 20) return refuse()`,
        why: {
          en: '-900 is refused now, but -5 quietly turns into 5, and NaN is not more than 20 either.',
          ru: '-900 теперь не пройдёт, но -5 молча превратится в 5, а NaN тоже не больше 20.',
        },
      },
      {
        code: `const kw = Number(body.kw)
if (!Number.isInteger(kw) || kw < 1 || kw > 20) {
  return refuse()
}`,
        ok: true,
        why: {
          en: 'It says what is right instead of listing what is wrong. Minus, NaN, fractions and Infinity all fall through.',
          ru: 'Описано то, что верно, а не то, что неверно. Минус, NaN, дроби и Infinity отсеиваются все сразу.',
        },
      },
      {
        code: `if (body.kw.startsWith('-')) return refuse()`,
        why: { en: 'A space in front of the minus is enough: Number(" -900") is still -900.', ru: 'Хватит пробела перед минусом: Number(" -900") — это всё те же -900.' },
      },
    ],
  },
  create: () => {
    let load = 640;
    return {
      hosts: {
        'grid.zaton.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'City grid.\nGET  /feeders/P1\nPOST /feeders/P1/reserve   kw, up to 20');
          const m = /^\/feeders\/(P\d)(\/reserve)?$/.exec(req.path);
          if (!m) return notFound();
          if (!m[2]) return json(200, { feeder: m[1], load_kw: load, breaker: 'trips above 1000 kW or on reverse power' });
          if (req.method !== 'POST') return json(405, { error: 'use POST kw=5' });
          const kw = Number(readBody(req)?.kw);
          if (Number.isNaN(kw)) return json(400, { error: 'kw must be a number' });
          if (kw > 20) return json(403, { error: 'private orders: not more than 20 kW' });
          if (load + kw < 0) {
            const answer = order(ctx, 'power', m[1]);
            return answer.status === 200 ? json(200, { feeder: m[1], load_kw: load + kw, breaker: 'tripped: reverse power', seconds: 16 }) : answer;
          }
          load = Math.min(980, load + kw);
          return json(200, { feeder: m[1], reserved_kw: kw, load_kw: load });
        },
      },
    };
  },
};
