import { got } from '../steps';
import { badJson, order, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { query, SqlError, type Db } from '../../net/sql';
import type { Mission } from '../types';

const DOOR = '4826';
const PASS = 'dragon';

export const everything: Mission = {
  id: 'everything',
  title: { en: 'Greenjack', ru: 'Greenjack' },
  weakness: { name: { en: 'Six small holes in one city', ru: 'Шесть небольших дыр в одном городе' }, cwe: 693 },
  brief: {
    en: 'The last job: the vault of the river port. Everything in the city answers tonight, and so does every patrol. No single trick is enough, you need a pair that works together. There are at least three such pairs.',
    ru: 'Последнее дело: хранилище речного порта. Сегодня отвечает всё, что подключено к сети, и на вызов едут все патрули. Одного фокуса не хватит, нужна пара, которая работает вместе. Таких пар не меньше трёх.',
  },
  known: [
    { en: 'All services: {{http://hub.zaton.test/}}', ru: 'Все службы: {{http://hub.zaton.test/}}' },
    { en: 'You need not open all of them. Look around first, then choose.', ru: 'Открывать все не нужно. Сначала осмотрись, потом выбирай.' },
  ],
  hints: [],
  ways: [
    {
      id: 'air',
      name: { en: 'Send them away and wait inside', ru: 'Отослать и переждать' },
      tools: ['radio', 'garage'],
      weakness: { name: { en: 'Weak password and a talkative lock', ru: 'Слабый пароль и болтливый замок' }, cwe: 203 },
      hints: [
        {
          en: 'The radio wants a password a tired person can remember, so it is on every list of common words: {{@words}}.',
          ru: 'Радио просит пароль, который запомнит уставший человек. Такой есть в любом списке частых слов: {{@words}}.',
          part: 'radio',
        },
        {
          en: '{{fuzz @words curl -d "pass=FUZZ&at=M-05" http://hub.zaton.test/radio}}',
          ru: '{{fuzz @words curl -d "pass=FUZZ&at=M-05" http://hub.zaton.test/radio}}',
          part: 'radio',
        },
        {
          en: 'The door tells you more about a wrong code than it should: try two different ones.',
          ru: 'Дверь говорит о неверном коде больше, чем нужно: попробуй два разных.',
          done: got(/right_from_the_left/),
          part: 'garage',
        },
        {
          en: 'The door counts the digits that are right from the left, so find them one by one, ten tries each: {{fuzz 0..9 curl -d "code=FUZZ" http://hub.zaton.test/doors/G1}}',
          ru: 'Дверь считает верные цифры слева, так что находи их по одной, по десять попыток на каждую: {{fuzz 0..9 curl -d "code=FUZZ" http://hub.zaton.test/doors/G1}}',
          part: 'garage',
        },
        {
          en: `{{curl -d "code=${DOOR}" http://hub.zaton.test/doors/G1}}`,
          ru: `{{curl -d "code=${DOOR}" http://hub.zaton.test/doors/G1}}`,
          part: 'garage',
        },
      ],
    },
    {
      id: 'water',
      name: { en: 'Water and rubbish', ru: 'Вода и мусор' },
      tools: ['bridge', 'truck'],
      weakness: { name: { en: 'Somebody else’s pass and an order that says it is paid', ru: 'Чужой пропуск и заказ, который сам себя оплатил' }, cwe: 639 },
      hints: [
        {
          en: 'The bridge asks for a captain’s code. Your pass is number 31. Whose is 30?',
          ru: 'Мост просит код капитана. У тебя пропуск номер 31. А чей 30?',
          done: got(/KR-77-VOLNA/),
          part: 'bridge',
        },
        {
          en: '{{curl -d "code=KR-77-VOLNA" http://hub.zaton.test/bridges/B2}}',
          ru: '{{curl -d "code=KR-77-VOLNA" http://hub.zaton.test/bridges/B2}}',
          part: 'bridge',
        },
        {
          en: 'Order a truck and read the bill. Who decides that it has been paid?',
          ru: 'Закажи мусоровоз и прочитай счёт. Кто решает, что он оплачен?',
          done: got(/"paid": /),
          part: 'truck',
        },
        {
          en: 'Send a field of the bill back with the value you like better.',
          ru: 'Верни поле из счёта с тем значением, которое тебе больше нравится.',
          part: 'truck',
        },
        {
          en: `{{curl -d '{"street":"M-14:M-15","paid":true}' http://hub.zaton.test/trucks}}`,
          ru: `{{curl -d '{"street":"M-14:M-15","paid":true}' http://hub.zaton.test/trucks}}`,
          part: 'truck',
        },
      ],
    },
    {
      id: 'dark',
      name: { en: 'Dark and green', ru: 'Темно и зелено' },
      tools: ['light', 'power'],
      weakness: { name: { en: 'SQL injection and trust in a header', ru: 'SQL-инъекция и доверие к заголовку' }, cwe: 89 },
      hints: [
        {
          en: 'The lights obey the control room, wherever a request says it comes from. Such things are said in the header {{X-Forwarded-For}}.',
          ru: 'Светофоры слушаются диспетчерскую, а откуда пришёл запрос, верят на слово. Говорят об этом в заголовке {{X-Forwarded-For}}.',
          part: 'light',
        },
        {
          en: '{{curl -H "X-Forwarded-For: 10.0.0.5" -d "phase=NS" http://hub.zaton.test/lights/M-10}}',
          ru: '{{curl -H "X-Forwarded-For: 10.0.0.5" -d "phase=NS" http://hub.zaton.test/lights/M-10}}',
          part: 'light',
        },
        {
          en: 'The grid looks up feeders by name, in a database. Your own feeder is P9. Put a quote after its name.',
          ru: 'Электросеть ищет линии по имени, в базе данных. Твоя линия — P9. Поставь кавычку после её имени.',
          done: got(/"sql": /),
          part: 'power',
        },
        {
          en: `The error shows the query. Close the name and add a condition of your own: {{curl -d "feeder=P1' OR id='P1" http://hub.zaton.test/grid/off}}`,
          ru: `Ошибка показывает запрос. Закрой имя и допиши своё условие: {{curl -d "feeder=P1' OR id='P1" http://hub.zaton.test/grid/off}}`,
          part: 'power',
        },
      ],
    },
  ],
  route: ['N5', 'M-06', 'M-05', 'M-04', 'M-10', 'M-16', 'M-15', 'M-14', 'M-20', 'M-19', 'M-25', 'W4'],
  from: { kind: 'bank', name: { en: 'Port vault', ru: 'Хранилище' } },
  via: [{ after: 'M-05', place: { kind: 'hotel', name: { en: 'The crew', ru: 'Команда' } } }],
  to: { kind: 'warehouse', name: { en: 'Boathouse', ru: 'Эллинг' } },
  seed: 2,
  chase: { patrols: [{ gate: 'W0', after: 2 }, { gate: 'E0', after: 5 }] },
  gear: {
    radio: true,
    trucks: 2,
    bridges: [{ id: 'B2', street: 'M-10:M-16' }],
    power: { id: 'P1', street: 'M-11:M-10', feeds: ['M-04', 'M-05', 'M-06', 'M-10', 'M-11', 'M-12'] },
    garage: { id: 'G1', after: 'M-16', name: { en: 'Net loft', ru: 'Сетной сарай' } },
  },
  lesson: {
    en: 'None of these holes looks terrible in a report. Together they hand over a city. When you write up findings, show what they do in combination: that is what gets them fixed.',
    ru: 'В отчёте ни одна из этих дыр не выглядит страшной. Вместе они отдают целый город. Описывая находки, показывай, что получается из их сочетания: именно после этого их чинят.',
  },
  fix: {
    ask: { en: 'The city can afford one thing this year. Which?', ru: 'В этом году город потянет что-то одно. Что выбрать?' },
    options: [
      {
        code: `// close the worst hole first
SELECT id FROM feeders WHERE id = ? AND owner = ?`,
        why: {
          en: 'Right, and it has to be done, but five ways into the city stay open.',
          ru: 'Верно, и сделать это нужно, но остальные пять входов в город останутся открытыми.',
        },
      },
      {
        code: `// one door in front of all services
hub.use(login, limitAttempts, checkRole)
hub.on('order', (o) => audit.write(o))
// and no service answers past the hub`,
        ok: true,
        why: {
          en: 'It does not repair every query, but nobody without a role gets to them any more, guessing is over, and what happened can be seen.',
          ru: 'Каждый запрос это не починит, но без роли до них уже никто не доберётся, перебор закончится, а всё случившееся будет видно.',
        },
      },
      {
        code: `hub.disconnectFromInternet()`,
        why: { en: 'The camera in Veresk and the plough in Kremen send their regards.', ru: 'Камера из Вереска и снегоуборщик из Кремня передают привет.' },
      },
    ],
  },
  create: () => {
    const db: Db = {
      feeders: [
        { id: 'P1', owner: 'city' },
        { id: 'P9', owner: 'guest' },
      ],
    };
    const passes: Record<string, object> = {
      30: { pass: 30, ship: 'Volna', height_m: 14, code: 'KR-77-VOLNA' },
      31: { pass: 31, ship: 'Sardine', height_m: 1, code: 'KR-78-SARDINE' },
    };
    return {
      hosts: {
        'hub.zaton.test': (req, ctx) => {
          if (req.path === '/') {
            return text(
              200,
              `Zaton, all services
  POST /lights/M-10      phase        control room only
  POST /radio           pass, at     report to the patrols
  GET  /passes/31                    your harbour pass
  POST /bridges/B2      code         captains
  POST /trucks          street       paid orders
  POST /doors/G1        code         four digits
  POST /grid/off        feeder       owners, yours is P9`,
            );
          }
          const pass = /^\/passes\/(\d+)$/.exec(req.path);
          if (pass) return passes[pass[1]] ? json(200, passes[pass[1]]) : notFound();
          const m = /^\/(lights|radio|bridges|trucks|doors|grid)(?:\/([\w:-]+))?$/.exec(req.path);
          if (!m) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req);
          if (!body) return badJson();
          const [, service, id = ''] = m;
          if (service === 'lights') {
            const from = req.headers['x-forwarded-for'] ?? '198.51.100.23';
            if (!/^10\.0\.0\.\d+$/.test(from)) return json(403, { error: `${from} is not the control room (10.0.0.x)` });
            return setPhase(ctx, id, body.phase);
          }
          if (service === 'radio') {
            if (body.pass !== PASS) return json(403, { error: 'wrong password' });
            return order(ctx, 'radio', String(body.at ?? ''));
          }
          if (service === 'bridges') {
            if (body.code === 'KR-78-SARDINE') return json(403, { error: 'Sardine is 1 m high and fits under every bridge' });
            if (body.code !== 'KR-77-VOLNA') return json(403, { error: 'unknown code' });
            return order(ctx, 'bridge', id);
          }
          if (service === 'trucks') {
            const bill = { street: '', paid: false, ...body };
            if (bill.paid !== true) return json(402, { ...bill, price: 900, error: 'pay at the counter' });
            return order(ctx, 'truck', String(bill.street));
          }
          if (service === 'doors') {
            const code = String(body.code ?? '');
            if (code === DOOR) return order(ctx, 'garage', id);
            let right = 0;
            while (right < 4 && code[right] === DOOR[right]) right++;
            return json(403, { error: 'wrong code', right_from_the_left: right });
          }
          if (id !== 'off') return notFound();
          const sql = `SELECT id FROM feeders WHERE owner = 'guest' AND id = '${String(body.feeder ?? '')}'`;
          try {
            const [row] = query(db, sql);
            if (!row) return json(403, { error: 'not your feeder' });
            if (row.id !== 'P1') return json(200, { feeder: row.id, off: true, note: 'a stall at the fair is dark now' });
            return order(ctx, 'power', 'P1');
          } catch (e) {
            if (!(e instanceof SqlError)) throw e;
            return json(500, { error: e.message, sql });
          }
        },
      },
    };
  },
};
