import { solonets } from '../cities/solonets';
import { json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, denied, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const FERRY = 'http://ferry.solonets.test';
const FULL = 10;

const amar = visitor('10.0.4.24', UA.desk, 'amar');
const granny = visitor('198.51.100.63', UA.phone, 'rider');
const thief = visitor('192.0.2.140', UA.script, 'thief');

const route = ['N4', 'M-05', 'M-12', 'M-11', 'M-10', 'M-17', 'M-16', 'M-15', 'M-08', 'W1'];
const post = (s: Stage, who: Visitor, path: string, body: Record<string, unknown>, tag?: string) => s.send(who, 'POST', `${FERRY}${path}`, { body: JSON.stringify(body), tag });
const buy = (s: Stage, who: Visitor, card: string, tag?: string) => String(JSON.parse(post(s, who, '/buy', { card }, tag).body).ticket);
const turn = (s: Stage, who: Visitor, card: string, id: string, phase: string, tag?: string) => post(s, who, '/phase', { card, signal: id, phase }, tag);
const ride = (s: Stage, who: Visitor, card: string) => (turn(s, who, card, route[1], 'EW').status === 200 ? (id: string, axis: string) => void turn(s, who, card, id, axis) : false);

export const stamps: Mission = {
  id: 'stamps',
  title: { en: 'Ten stamps in one second', ru: 'Десять штампов за секунду' },
  weakness: { name: { en: 'Race between checking and marking', ru: 'Гонка между проверкой и отметкой' }, cwe: 362 },
  brief: {
    en: 'The ferry of Solonets has a loyalty card: one stamp per ticket, and with ten stamps the lights of the port turn green for you all night. It takes a commuter two weeks. On Sunday a card that was eleven minutes old had all ten. The cashier is accused of stamping for friends.',
    ru: 'У парома в Солонце есть карта постоянного пассажира: один билет — один штамп, а за десять штампов светофоры порта всю ночь дают тебе зелёный. Обычно на это уходит две недели. В ночь на воскресенье все десять оказались на карте, которой было одиннадцать минут. Кассира обвиняют, что он штампует по знакомству.',
  },
  known: [
    { en: 'Stamps: which ticket was stamped on which card, and by which of the two servers, a or b', ru: 'Штампы: какой билет на какой карте погасили и какой из двух серверов это сделал, a или b' },
    { en: 'Till: tickets sold and returned', ru: 'Касса: проданные и сданные билеты' },
    { en: 'The back of the ticket says: a stamped ticket may be returned too', ru: 'На обороте билета написано: погашенный билет тоже можно сдать' },
  ],
  hints: [
    { en: 'Most lights were switched by the desk. Find the one card among them.', ru: 'Почти все светофоры переключила диспетчерская. Найди среди них карту.', done: found(1) },
    { en: 'Follow that card into the stamps and look at the times. People do not stamp twice a second.', ru: 'Проследи за этой картой в штампах и посмотри на время. Люди не гасят билеты дважды в секунду.', done: found(2) },
    { en: 'All ten stamps carry the number of one ticket. Somebody sold it.', ru: 'На всех десяти штампах номер одного билета. Кто-то его продал.', done: found(3) },
    { en: 'He had tried it before with fewer hands. Two stamps, one ticket, another card.', ru: 'Раньше он уже пробовал, только поскромнее: два штампа, один билет, другая карта.', done: found(4) },
    {
      en: 'Between “is it used?” and “now it is” there must be no time at all, and there are two servers, so neither can do it alone. Only the database sees both. Then think about what happens to the stamp when the ticket goes back to the till.',
      ru: 'Между «он погашен?» и «теперь погашен» не должно быть никакого промежутка. А серверов два, и в одиночку ни один не справится: обоих видит только база. Потом подумай, что происходит со штампом, когда билет сдают обратно в кассу.',
      done: shut,
    },
  ],
  site: nightOf(solonets),
  route,
  from: { kind: 'market', name: { en: 'Fish market', ru: 'Рыбный рынок' } },
  to: { kind: 'warehouse', name: { en: 'Net loft', ru: 'Сетной склад' } },
  seed: 11,
  lesson: {
    en: 'Looking and marking are two steps, and ten requests fit in between. All ten see an unused ticket. A list in the memory of one server does not help when there are two of them. Let the database do both at once: change the row only where it is still unused, and see whether a row was changed. And every way back, a refund or a cancellation, has to undo everything the way there has done.',
    ru: 'Посмотреть и отметить — это два шага, и между ними помещаются десять запросов. Все десять видят непогашенный билет. Список в памяти одного сервера не поможет, если серверов два. Пусть база делает оба шага разом: меняет строку, только если билет ещё не погашен, и говорит, изменилась ли строка. А любая дорога назад, будь то возврат или отмена, должна отменять всё, что сделала дорога туда.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 3,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'stamps', name: { en: 'Stamps', ru: 'Штампы' } },
      { id: 'till', name: { en: 'Till', ru: 'Касса' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched for the card?', ru: 'Какой светофор первым переключили ради карты?' },
        log: 'signals',
        right: ['first'],
        wrong: { more: { en: 'The right card, but not its first light.', ru: 'Карта та, но светофор уже не первый.' }, '*': { en: 'The desk at work.', ru: 'Это работает диспетчерская.' } },
        told: { en: 'the lights obeyed card c-90', ru: 'светофоры слушались карты c-90' },
      },
      {
        ask: { en: 'Which was the first stamp on this card that should have been refused?', ru: 'Какой штамп на этой карте первым должны были не поставить?' },
        log: 'stamps',
        right: ['burst-1'],
        wrong: {
          'burst-0': { en: 'This one is honest: the ticket was still fresh. Look right behind it.', ru: 'Этот честный: билет ещё не был погашен. Смотри сразу за ним.' },
          burst: { en: 'It should have been refused as well, but it was not the first.', ru: 'Его тоже не должны были ставить, но он не первый.' },
          trial: { en: 'The same trick on another card. That comes later.', ru: 'Фокус тот же, но карта другая. До неё ещё дойдём.' },
          'trial-0': { en: 'The same hand, another card.', ru: 'Рука та же, карта другая.' },
          '*': { en: 'One ticket, one stamp. A passenger like any other.', ru: 'Один билет, один штамп. Обычный пассажир.' },
        },
        told: { en: 'two servers stamped one ticket within the same second', ru: 'два сервера погасили один билет в одну и ту же секунду' },
      },
      {
        ask: { en: 'How many tickets did he pay for? Show the sale.', ru: 'Сколько билетов он купил? Покажи продажу.' },
        log: 'till',
        right: ['sale'],
        wrong: {
          trial: { en: 'A ticket of his, but for the other card.', ru: 'Билет тоже его, но для другой карты.' },
          '*': { en: 'Somebody else’s ticket: compare the numbers.', ru: 'Чужой билет: сравни номера.' },
        },
        told: { en: 'one ticket for the whole card', ru: 'один билет на всю карту' },
      },
      {
        ask: { en: 'Where did he first get two stamps for one ticket?', ru: 'Где у него впервые вышло два штампа за один билет?' },
        log: 'stamps',
        right: ['trial'],
        wrong: {
          'trial-0': { en: 'This is the honest half of it. The second one is right there.', ru: 'Это честная половина. Вторая совсем рядом.' },
          'burst-0': { en: 'By then he already knew that it works.', ru: 'К этому времени он уже знал, что получится.' },
          'burst-1': { en: 'By then he already knew that it works.', ru: 'К этому времени он уже знал, что получится.' },
          burst: { en: 'By then he already knew that it works.', ru: 'К этому времени он уже знал, что получится.' },
          '*': { en: 'An honest stamp.', ru: 'Честный штамп.' },
        },
        told: { en: 'half an hour earlier he had tried it with two', ru: 'за полчаса до этого он попробовал на двух' },
      },
    ],
    file: 'ferry.js',
    code: [
      `app.post('/stamp', async (req, res) => {
  const { card, ticket } = req.body`,
      {
        id: 'mark',
        variants: [
          {
            code: `  const t = await db.ticket(ticket)
  if (t.used) return res.status(409).end()
  await db.stamp(card)
  await db.run('UPDATE tickets SET used = 1 WHERE id = ?', ticket)`,
            why: { en: 'Everybody who looks before the first one has marked sees a fresh ticket.', ru: 'Все, кто посмотрел раньше, чем первый поставил отметку, видят свежий билет.' },
          },
          {
            code: `  const t = await db.ticket(ticket)
  if (t.used) return res.status(409).end()
  await db.run('UPDATE tickets SET used = 1 WHERE id = ?', ticket)
  await db.stamp(card)`,
            why: { en: 'The order is better, but between looking and marking there is still a gap, and all ten go through it.', ru: 'Порядок лучше, но между проверкой и отметкой по-прежнему щель, и все десять в неё проходят.' },
          },
          {
            code: `  if (busy.has(ticket)) return res.status(409).end()
  busy.add(ticket)
  const t = await db.ticket(ticket)
  if (t.used) return res.status(409).end()
  await db.run('UPDATE tickets SET used = 1 WHERE id = ?', ticket)
  await db.stamp(card)`,
            why: { en: 'busy lives in the memory of one server. The other server has its own, so two stamps get through for each ticket.', ru: 'busy живёт в памяти одного сервера. У второго свой, поэтому за каждый билет проходят два штампа.' },
          },
          {
            code: `  const done = await db.run(
    'UPDATE tickets SET used = 1 WHERE id = ?', ticket)
  if (!done.changes) return res.status(409).end()
  await db.stamp(card)`,
            why: { en: 'The row is changed every time, whether it was used or not. The check is always happy.', ru: 'Строка меняется каждый раз, погашен билет или нет. Проверка всегда довольна.' },
          },
          {
            code: `  const done = await db.run(
    'UPDATE tickets SET used = 1 WHERE id = ? AND used = 0', ticket)
  if (!done.changes) return res.status(409).end()
  await db.stamp(card)`,
            why: { en: 'The database looks and marks in one go. Only one of ten finds used = 0.', ru: 'База проверяет и отмечает за один ход. Только один из десяти застанет used = 0.' },
          },
        ],
      },
      `  res.json(await db.card(card))
})

app.post('/return', async (req, res) => {
  const t = await db.ticket(req.body.ticket)
  if (!t || t.returned) return res.status(409).end()`,
      {
        id: 'back',
        variants: [
          { code: '  await till.refund(t)', why: { en: 'The money goes back and the stamp stays. Ten rounds with the same coin make a full card.', ru: 'Деньги возвращаются, а штамп остаётся. Десять кругов с одной монетой — и карта полная.' } },
          {
            code: `  if (t.used) return res.status(409).end()
  await till.refund(t)`,
            why: { en: 'No free stamps, but the back of the ticket promises that a stamped one may be returned.', ru: 'Бесплатных штампов нет, но на обороте билета обещано, что погашенный можно сдать.' },
          },
          {
            code: `  if (await returns.today(req.ip) >= 3) return res.status(429).end()
  await till.refund(t)`,
            why: { en: 'Three per address and day. He has more than one address.', ru: 'Три возврата в день с одного адреса. А адресов у него больше одного.' },
          },
          {
            code: `  if (t.used) await db.unstamp(t.card)
  await till.refund(t)`,
            why: { en: 'With the money the stamp goes back as well.', ru: 'Вместе с деньгами возвращается и штамп.' },
          },
        ],
      },
      `  res.end()
})`,
    ],
    check: {
      kind: 'copy',
      text: {
        en: 'He has his ten stamps and no reason to come again. But the card hangs framed in a bar, people have counted the seconds on it, and a student in a blue car has written a program for it.',
        ru: 'Свои десять штампов он получил, возвращаться ему незачем. Но карта висит в рамке в портовом баре, по ней посчитали секунды, и студент на синей машине уже написал программу.',
      },
    },
    waves: [
      {
        name: { en: 'Ten stamps at once with one ticket', ru: 'Десять штампов разом по одному билету' },
        run: (s) => {
          const ticket = buy(s, thief, 'c-91');
          s.together(() => { for (let i = 0; i < FULL; i++) post(s, thief, '/stamp', { card: 'c-91', ticket }); });
          return ride(s, thief, 'c-91');
        },
      },
      {
        name: { en: 'Five tickets, each of them twice at once', ru: 'Пять билетов, каждый дважды в один миг' },
        run: (s) => {
          for (let k = 0; k < FULL / 2; k++) {
            const ticket = buy(s, thief, 'c-92');
            s.together(() => { for (let i = 0; i < 4; i++) post(s, thief, '/stamp', { card: 'c-92', ticket }); });
            s.now += 2;
          }
          return ride(s, thief, 'c-92');
        },
      },
      {
        name: { en: 'Buy, stamp, return, ten times with one coin', ru: 'Купить, погасить, сдать — десять кругов с одной монетой' },
        run: (s) => {
          for (let k = 0; k < FULL; k++) {
            const who = { ...thief, ip: `192.0.2.${141 + (k >> 1)}` };
            const ticket = buy(s, who, 'c-93');
            post(s, who, '/stamp', { card: 'c-93', ticket });
            if (post(s, who, '/return', { ticket }).status !== 200) return false;
            s.now += 5;
          }
          return ride(s, thief, 'c-93');
        },
      },
    ],
    guests: [
      {
        name: { en: 'A commuter with ten paid tickets has green lights', ru: 'Пассажир с десятью оплаченными билетами едет на зелёный' },
        works: (s) => {
          for (let k = 0; k < FULL; k++) if (post(s, granny, '/stamp', { card: 'c-12', ticket: buy(s, granny, 'c-12') }).status !== 200) return false;
          return turn(s, granny, 'c-12', 'M-20', 'NS').status === 200;
        },
        broken: { en: 'an honest full card is worth nothing', ru: 'честно заполненная карта ничего не даёт' },
      },
      {
        name: { en: 'An old lady returns a ticket she has stamped by mistake', ru: 'Старушка сдаёт билет, который погасила по ошибке' },
        works: (s) => {
          const ticket = buy(s, granny, 'c-13');
          post(s, granny, '/stamp', { card: 'c-13', ticket });
          return post(s, granny, '/return', { ticket }).status === 200;
        },
        broken: { en: 'she is sent away with the ticket in her hand', ru: 'её отправляют домой с билетом в руке' },
      },
    ],
    hosts: (patch, s) => {
      const cards = new Map<string, number>();
      const tickets = new Map<string, { card: string; used: boolean; returned: boolean }>();
      const busy = [new Set<string>(), new Set<string>()];
      const returns = new Map<string, number>();
      let [n, turnOf] = [4410, 0];
      return {
        'ferry.solonets.test': logged(s, 'access', (req, ctx) => {
          const body = form(req) as Record<string, string>;
          const { card, ticket } = body;
          if (tokenOf(req) === 'desk-2') return turnLight(s, ctx, 'desk', body.signal, body.phase);
          if (req.path === '/buy') {
            const id = `t${++n}`;
            tickets.set(id, { card, used: false, returned: false });
            s.log('till', `sold ${id} for ${card}`, req.ip);
            return json(201, { ticket: id });
          }
          if (req.path === '/stamp') {
            // The two servers take turns.
            const at = turnOf++ % 2;
            const t = tickets.get(ticket);
            if (!t) return notFound();
            const how = patch.mark ?? 0;
            const refuse = () => {
              s.log('stamps', `${'ab'[at]} refused ${ticket} on ${card}`, req.ip);
              return json(409, { error: 'used' });
            };
            if (how === 2 && busy[at].has(ticket)) return refuse();
            busy[at].add(ticket);
            // In one instant everybody reads what was there before any of them wrote.
            const seen = s.crowd ? (s.crowd[ticket] ??= t.used) : t.used;
            if (how < 3 && seen) return refuse();
            if (how === 4 && t.used) return refuse();
            t.used = true;
            cards.set(card, (cards.get(card) ?? 0) + 1);
            s.log('stamps', `${'ab'[at]} stamped ${ticket} on ${card}, now ${cards.get(card)}`, req.ip);
            return json(200, { stamps: cards.get(card) });
          }
          if (req.path === '/return') {
            const t = tickets.get(ticket);
            if (!t || t.returned) return json(409, { error: 'returned' });
            if (patch.back === 1 && t.used) return json(409, { error: 'used' });
            if (patch.back === 2) {
              const today = returns.get(req.ip) ?? 0;
              if (today >= 3) return json(429, { error: 'three a day' });
              returns.set(req.ip, today + 1);
            }
            if (patch.back === 3 && t.used) cards.set(t.card, cards.get(t.card)! - 1);
            t.returned = true;
            s.log('till', `returned ${ticket} of ${t.card}`, req.ip);
            return json(200, { ok: true });
          }
          if (req.path !== '/phase') return notFound();
          if (!card) return need('a card');
          if ((cards.get(card) ?? 0) < FULL) return denied('ten stamps first');
          return turnLight(s, ctx, `card ${card}`, body.signal, body.phase);
        }),
      };
    },
    evening(s) {
      s.every('01:22:00', '02:45:00', 200, (i) => s.send(amar, 'POST', `${FERRY}/phase`, { headers: auth('desk-2'), body: JSON.stringify({ signal: s.pick(s.ids), phase: axisOf(i) }) }));
      s.every('01:21:00', '02:45:00', 115, () => {
        const who = visitor(`198.51.100.${10 + Math.floor(s.rnd() * 90)}`, s.pick([UA.phone, UA.desk]), 'rider');
        const card = `c-${10 + Math.floor(s.rnd() * 70)}`;
        const ticket = buy(s, who, card);
        s.at(s.now + 25 + Math.floor(s.rnd() * 30), () => post(s, who, '/stamp', { card, ticket }));
        if (s.rnd() < 0.2) s.at(s.now + 90, () => post(s, who, '/return', { ticket }));
      });
      const burst = (card: string, ticket: string, times: number, tags: string[]) => s.together(() => { for (let i = 0; i < times; i++) post(s, thief, '/stamp', { card, ticket }, tags[i] ?? tags.at(-1)); });
      s.at('01:34:50', () => {
        const ticket = buy(s, thief, 'c-88', 'trial');
        s.at('01:35:22', () => burst('c-88', ticket, 2, ['trial-0', 'trial']));
      });
      s.at('02:04:07', () => {
        const ticket = buy(s, thief, 'c-90', 'sale');
        s.at('02:04:31', () => burst('c-90', ticket, FULL, ['burst-0', 'burst-1', 'burst']));
      });
      route.slice(1, -1).forEach((id, k) => s.at(`02:15:${String(2 + k * 6).padStart(2, '0')}`, () => turn(s, thief, 'c-90', id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
