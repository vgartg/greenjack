import { got } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const crossing: Mission = {
  id: 'crossing',
  title: { en: 'Mind the gap', ru: 'Мосты разводят' },
  weakness: { name: { en: 'Predictable pass numbers', ru: 'Предсказуемые номера пропусков' }, cwe: 340 },
  brief: {
    en: 'Three bridges tie Zaton together, and every one of them opens for ships. You own a boat, the Sardine. It fits under any bridge, so nobody will ever lift one for you. The car has to cross the river, the patrols should not.',
    ru: 'Затон держится на трёх мостах, и каждый разводят для кораблей. У тебя есть лодка «Сардина». Она пройдёт под любым мостом, поэтому ради неё ничего разводить не станут. Машине надо на тот берег, а патрулям не надо.',
  },
  known: [
    { en: 'Harbour: {{http://harbour.zaton.test/arrivals}}', ru: 'Гавань: {{http://harbour.zaton.test/arrivals}}' },
    {
      en: 'Your pass is ZT-0417: {{curl -d "pass=ZT-0417" http://harbour.zaton.test/bridges/B2/raise}}',
      ru: 'Твой пропуск ZT-0417: {{curl -d "pass=ZT-0417" http://harbour.zaton.test/bridges/B2/raise}}',
    },
    {
      en: 'A bridge rings for 2 seconds, waits until it is empty and stays up for 14. Your own car cannot cross it either.',
      ru: 'Мост звонит 2 секунды, ждёт, пока опустеет, и стоит разведённым 14. Твоя машина по нему тоже не проедет.',
    },
  ],
  hints: [
    {
      en: 'The harbour lists ships in the order they came. When did the Sardine come, and who was next?',
      ru: 'Гавань записывает корабли в том порядке, в каком они пришли. Когда пришла «Сардина» и кто был следующим?',
      done: got(/Volna/),
    },
    {
      en: 'Your number is 0417. Numbers are given out one after another, so the ship right after you has a number you can say aloud.',
      ru: 'Твой номер 0417. Номера выдают подряд, так что номер корабля сразу за тобой можно просто назвать вслух.',
    },
    {
      en: '{{curl -d "pass=ZT-0418" http://harbour.zaton.test/bridges/B2/raise}} as soon as the car is across',
      ru: '{{curl -d "pass=ZT-0418" http://harbour.zaton.test/bridges/B2/raise}}, как только машина переедет',
    },
  ],
  route: ['N2', 'M-03', 'M-09', 'M-10', 'M-16', 'M-22', 'M-21', 'M-20', 'M-19', 'W3'],
  from: { kind: 'bank', name: { en: 'River Bank', ru: 'Речбанк' } },
  to: { kind: 'villa', name: { en: 'Summer house', ru: 'Дача' } },
  seed: 27,
  chase: { patrols: [{ gate: 'N0', after: 3 }, { gate: 'S4', after: 4 }] },
  gear: { bridges: [{ id: 'B1', street: 'M-08:M-14' }, { id: 'B2', street: 'M-10:M-16' }, { id: 'B3', street: 'M-12:M-18' }] },
  lesson: {
    en: 'A number that is given out in order is a name, not a secret. When you get an order number, an invite or a reset link, get two in a row and compare. If you can guess the third, so can everybody.',
    ru: 'Номер, который выдают по порядку, — это имя, а не секрет. Получив номер заказа, приглашение или ссылку для сброса, возьми два подряд и сравни. Если можешь угадать третий, угадает кто угодно.',
  },
  fix: {
    ask: { en: 'What should a pass look like?', ru: 'Каким должен быть пропуск?' },
    options: [
      {
        code: `pass = 'ZT-' + md5(String(counter))`,
        why: {
          en: 'Looks random, but it is still 1, 2, 3. Whoever guesses the recipe computes them all.',
          ru: 'Выглядит случайным, но внутри всё те же 1, 2, 3. Кто угадает рецепт, посчитает все.',
        },
      },
      {
        code: `pass = 'ZT-' + (1000 + randomInt(9000))`,
        why: {
          en: 'Not in order any more, but only nine thousand options. The fish market in Solonets had ten.',
          ru: 'Уже не подряд, но вариантов всего девять тысяч. На рыбном рынке в Солонце было десять.',
        },
      },
      {
        code: `pass = 'ZT-' + randomBytes(16).toString('hex')
// and the pass is tied to the captain's account`,
        ok: true,
        why: {
          en: 'Nothing to guess, and a pass somebody has overheard is useless without the account.',
          ru: 'Угадывать нечего, а подслушанный пропуск без учётной записи бесполезен.',
        },
      },
    ],
  },
  create: () => {
    const ships = [
      { pass: 415, name: 'Heron', height: 9 },
      { pass: 416, name: 'Tern', height: 3 },
      { pass: 417, name: 'Sardine', height: 1 },
      { pass: 418, name: 'Volna', height: 14 },
      { pass: 419, name: 'Pike', height: 2 },
    ];
    const gone = new Set([415]);
    return {
      hosts: {
        'harbour.zaton.test': (req, ctx) => {
          if (req.path === '/' || req.path === '/arrivals') {
            return text(
              200,
              `Arrivals, in order\n${ships.map((s) => `  ${s.name.padEnd(9)}${String(s.height).padStart(2)} m  ${gone.has(s.pass) ? 'left' : 'in harbour'}`).join('\n')}\n\nCaptains: POST /bridges/B1/raise with your pass. Lifted for 8 m and more.`,
            );
          }
          const m = /^\/bridges\/(B\d)\/raise$/.exec(req.path);
          if (!m) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST pass=ZT-....' });
          const no = Number(/^ZT-(\d{4})$/.exec(String(readBody(req)?.pass ?? ''))?.[1] ?? NaN);
          const ship = ships.find((s) => s.pass === no);
          if (!ship) return json(403, { error: 'no such pass' });
          if (gone.has(no)) return json(403, { error: `${ship.name} has left the harbour` });
          if (ship.height < 8) return json(403, { error: `${ship.name} is ${ship.height} m high and fits under every bridge` });
          return order(ctx, 'bridge', m[1]);
        },
      },
    };
  },
};
