import type { Axis } from '../city/map';
import { polyn } from '../cities/polyn';
import { json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { axisOf, denied, form, found, nightOf, shut, turnLight, UA, visitor } from './people';
import { clock, logged, seconds, type Stage } from './stage';
import type { Visitor } from './types';

const RELAY = 'http://relay.polyn.test';

interface Order {
  signal: string;
  phase: string;
  made: number;
  seal: string;
}
/** Stands in for an HMAC: nobody without the key gets it right. */
const sealOf = (signal: string, phase: string, made: number) => {
  let h = 0x2f6e2b1;
  for (const c of `steppe/${signal}/${phase}/${made}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
};
const order = (signal: string, phase: string, made: number): Order => ({ signal, phase, made, seal: sealOf(signal, phase, made) });

const mast = visitor('10.0.9.2', 'field-radio/3', 'mast');
const far = visitor('10.0.9.14', 'field-radio/1', 'far');
const thief = visitor('192.0.2.88', UA.script, 'thief');

const route = ['N5', 'M-06', 'M-05', 'M-04', 'M-03', 'M-02', 'M-01', 'M-07', 'M-13', 'M-19', 'W3'];
const send = (s: Stage, who: Visitor, o: Order, tag?: string) => s.send(who, 'POST', `${RELAY}/order`, { body: JSON.stringify(o), tag });

/** Everything that went over the air, sent once more after a while. */
const replay = (ip: string, wait: number, live: boolean) => (s: Stage) => {
  const tape = new Map<string, Order>();
  for (const id of s.ids) {
    for (const axis of ['NS', 'EW']) {
      const o = order(id, axis, s.now);
      tape.set(`${id} ${axis}`, o);
      if (live) send(s, mast, o);
    }
  }
  s.now += wait;
  const who = { ...thief, ip };
  return (id: string, axis: Axis) => void send(s, who, tape.get(`${id} ${axis}`)!);
};

const ROUTE_AT = '01:31:05';

export const echo: Mission = {
  id: 'echo',
  title: { en: 'The same order twice', ru: 'Приказ, который повторился' },
  weakness: { name: { en: 'A signed order can be replayed', ru: 'Подписанную команду можно повторить (replay)' }, cwe: 294 },
  brief: {
    en: 'In Polyn orders for the lights go by radio, each with a seal that nobody can forge. On Thursday nine orders with perfect seals opened the road along the railway, though the radio operator had given none of them that hour. The key has not been stolen: it lies in a safe, and so does the safe’s key.',
    ru: 'В Полыни команды светофорам идут по радио, каждая с печатью, которую не подделать. В ночь на четверг девять команд с безупречными печатями открыли дорогу вдоль железной дороги, а радист в этот час их не отдавал. Ключ не украден: он лежит в сейфе, и ключ от сейфа тоже в сейфе.',
  },
  known: [
    { en: 'Orders: what was ordered, when it was made and its seal', ru: 'Команды: что приказано, когда составлено и с какой печатью' },
    { en: 'Web server: who brought it to the relay', ru: 'Веб-сервер: кто принёс команду на ретранслятор' },
    { en: 'An order takes a second from the mast, up to ten from the far post', ru: 'Команда идёт секунду с мачты и до десяти секунд с дальнего поста' },
  ],
  hints: [
    {
      en: 'Every line has two times: when it came and when it was made. Look at {{02:16}} and compare them.',
      ru: 'В каждой строке два времени: когда команда пришла и когда составлена. Посмотри на {{02:16}} и сравни.',
      done: found(1),
    },
    {
      en: 'A seal is never the same for two orders. Filter by the seal of that line, or by the time it was made: {{made=01:31:05}}',
      ru: 'У двух разных команд печати не совпадают. Отфильтруй по печати из той строки или по времени составления: {{made=01:31:05}}',
      done: found(2),
    },
    {
      en: 'In the web server the operator is always inside, 10.0.9.x. Take him away: {{-10.0.9.}}',
      ru: 'В журнале веб-сервера радист всегда внутри сети, 10.0.9.x. Убери его: {{-10.0.9.}}',
      done: found(3),
    },
    {
      en: 'The seal says who wrote the order, not when it is used. An order has to grow old quickly, and while it is fresh it may be used once. But the far post needs its ten seconds.',
      ru: 'Печать говорит, кто составил команду, но не говорит, который раз её несут. Команда должна быстро стареть, а пока свежая, срабатывать один раз. Но дальнему посту нужны его десять секунд.',
      done: shut,
    },
  ],
  site: nightOf(polyn),
  route,
  from: { kind: 'hospital', name: { en: 'Field hospital', ru: 'Полевой госпиталь' } },
  to: { kind: 'depot', name: { en: 'Engine shed', ru: 'Паровозное депо' } },
  seed: 11,
  lesson: {
    en: 'A signature proves who wrote a message and that nobody has changed it. It does not prove that the message is new. Whoever can listen can play it again. So the time of the order is signed as well, old orders are refused, and a fresh one is remembered until it is old. Without the memory a replay within the same minute works.',
    ru: 'Подпись доказывает, кто написал сообщение и что его не меняли. Что оно новое, она не доказывает: кто слышал, тот может проиграть запись. Поэтому время команды тоже подписывают, старым отказывают, а свежие помнят, пока не состарятся. Без такой памяти повтор в ту же минуту пройдёт.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'orders', name: { en: 'Orders', ru: 'Команды' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Show the first order that came much later than it was made.', ru: 'Покажи первую команду, которая пришла намного позже, чем составлена.' },
        log: 'orders',
        right: ['first'],
        wrong: {
          more: { en: 'That one is late as well, but it is not the first.', ru: 'Эта тоже опоздала, но она не первая.' },
          far: { en: 'Nine seconds. The far post has an old radio, it is always like this.', ru: 'Девять секунд. На дальнем посту старая рация, так всегда.' },
          '*': { en: 'Made and delivered within a second.', ru: 'Составлена и доставлена в ту же секунду.' },
        },
        told: { en: 'three quarters of an hour between the seal and the order', ru: 'между печатью и приказом три четверти часа' },
      },
      {
        ask: { en: 'The same order had been there before. Find it, with the same seal.', ru: 'Эта же команда уже приходила. Найди её по той же печати.' },
        log: 'orders',
        right: ['orig-0'],
        wrong: {
          orig: { en: 'One of those that were repeated, but not this one: compare the seals.', ru: 'Её тоже потом повторили, но печать другая. Сравни.' },
          first: { en: 'This is the repetition. Where is the original?', ru: 'Это повтор. А где оригинал?' },
          more: { en: 'This is a repetition of another order.', ru: 'Это повтор другой команды.' },
          '*': { en: 'The seal is a different one.', ru: 'Печать тут другая.' },
        },
        told: { en: 'the order was real, and it was played twice', ru: 'команда настоящая, просто её проиграли дважды' },
      },
      {
        ask: { en: 'Somebody was listening to the relay. Find the first time.', ru: 'Кто-то слушал ретранслятор. Найди, когда это началось.' },
        log: 'access',
        right: ['hello'],
        wrong: {
          listen: { en: 'He is listening here too, but he began earlier.', ru: 'Здесь он тоже слушает, но начал раньше.' },
          first: { en: 'By now he has his recording.', ru: 'Запись у него уже есть.' },
          more: { en: 'By now he has his recording.', ru: 'Запись у него уже есть.' },
          '*': { en: 'The radio operator or the far post, both from the inner network.', ru: 'Это радист или дальний пост, оба из внутренней сети.' },
        },
        told: { en: 'the page with the live orders was open to everybody', ru: 'страница с живым эфиром была открыта всем' },
      },
    ],
    file: 'relay.js',
    code: [
      `app.post('/order', (req, res) => {
  const o = req.body
  if (!hmac.ok(o, KEY)) return res.status(403).end()`,
      {
        id: 'fresh',
        variants: [
          { code: '  // the seal is right, what else?', why: { en: 'A right seal stays right for ever.', ru: 'Верная печать остаётся верной всегда.' } },
          {
            code: `  if (o.seal === last) return res.status(409).end()
  last = o.seal`,
            why: { en: 'Only the very last order is remembered. One other in between, and the old one works again.', ru: 'Помнят только самую последнюю команду. Одна другая между ними, и старая снова годится.' },
          },
          {
            code: '  if (now() - o.made > 600) return res.status(408).end()',
            why: { en: 'Ten minutes are a long time. He repeats an order after two.', ru: 'Десять минут — это долго. Он повторяет команду через две.' },
          },
          {
            code: `  if (now() - o.made > 30 || seen.has(o.seal))
    return res.status(409).end()
  seen.add(o.seal, 30)`,
            why: { en: 'An old order is refused for its age, a fresh one because it has been here before.', ru: 'Старой команде откажут по возрасту, свежей — потому что она уже была.' },
          },
          {
            code: '  if (now() - o.made > 1) return res.status(408).end()',
            why: { en: 'The repetition is too late, and so is every order from the far post.', ru: 'Повтор опаздывает, но опаздывает и каждая команда с дальнего поста.' },
          },
        ],
      },
      `  lights.set(o.signal, o.phase)
  res.end()
})`,
    ],
    check: {
      kind: 'bench',
      text: {
        en: 'There is nobody to wait for: he has his melons and the tape is at the bottom of the river. So the radio club sets up a relay in a barn and plays the recording of that night to it, sooner and later.',
        ru: 'Ждать некого: дело сделано, плёнка на дне реки. Поэтому радиокружок собрал в сарае второй ретранслятор и проигрывает ему запись той ночи, раньше и позже.',
      },
    },
    waves: [
      { name: { en: 'The tape of yesterday', ru: 'Вчерашняя запись' }, run: replay('192.0.2.88', 86400, false) },
      { name: { en: 'A tape two minutes old', ru: 'Запись двухминутной давности' }, run: replay('192.0.2.89', 120, true) },
      { name: { en: 'Five seconds after the original', ru: 'Через пять секунд после оригинала' }, run: replay('192.0.2.90', 5, true) },
    ],
    guests: [
      {
        name: { en: 'The mast switches M-20 and back', ru: 'Мачта переключает M-20 и обратно' },
        works: (s) => ['NS', 'EW'].every((axis) => send(s, mast, order('M-20', axis, s.now)).status === 200),
        broken: { en: 'the radio operator’s orders are refused', ru: 'команды радиста не принимают' },
      },
      {
        name: { en: 'The far post with its nine seconds', ru: 'Дальний пост со своими девятью секундами' },
        works: (s) => send(s, far, order('M-30', 'NS', s.now - 9)).status === 200,
        broken: { en: 'its orders always come too late', ru: 'его команды всегда опаздывают' },
      },
    ],
    hosts: (patch, s) => {
      const seen = new Set<string>();
      let last = '';
      return {
        'relay.polyn.test': logged(s, 'access', (req, ctx) => {
          if (req.path === '/live') return json(200, { orders: 'live' });
          if (req.path !== '/order') return notFound();
          const o = form(req) as unknown as Order;
          const line = (what: string) => s.log('orders', `${what} ${o.signal} ${o.phase} made=${clock(o.made)} seal=${o.seal}`, req.ua);
          const refuse = (why: string) => {
            line(why);
            return json(409, { error: why });
          };
          if (o.seal !== sealOf(o.signal, o.phase, o.made)) return denied('wrong seal');
          const age = s.now - o.made;
          if (patch.fresh === 1 && o.seal === last) return refuse('again');
          last = o.seal;
          if (patch.fresh === 2 && age > 600) return refuse('old');
          if (patch.fresh === 4 && age > 1) return refuse('old');
          if (patch.fresh === 3) {
            if (age > 30 || seen.has(o.seal)) return refuse('again');
            seen.add(o.seal);
          }
          line('done');
          return turnLight(s, ctx, 'radio', o.signal, o.phase);
        }),
      };
    },
    evening(s) {
      const mid = route.slice(1, -1);
      const axis = (k: number) => axisOf(k + 1);
      const from = seconds(ROUTE_AT);
      s.every('01:22:00', '02:45:00', 110, (i) => send(s, mast, order(s.pick(s.ids), axisOf(i), Math.floor(s.now))));
      s.every('01:24:00', '02:45:00', 400, (i) => send(s, far, order(s.pick(s.ids), axisOf(i), Math.floor(s.now) - 9)));
      // The morning round of the mast along the railway, half an hour too early that night.
      mid.forEach((id, k) => s.at(from + k * 8, () => send(s, mast, order(id, axis(k), from + k * 8), k ? 'orig' : 'orig-0')));
      const listen = (time: string, tag: string) => s.at(time, () => s.send(thief, 'GET', `${RELAY}/live`, { tag }));
      listen('01:26:44', 'hello');
      for (const time of ['01:30:58', '01:32:40', '01:51:16', '02:12:03']) listen(time, 'listen');
      mid.forEach((id, k) => s.at(`02:16:${String(4 + k * 5).padStart(2, '0')}`, () => send(s, thief, order(id, axis(k), from + k * 8), k ? 'more' : 'first')));
    },
  },
};
