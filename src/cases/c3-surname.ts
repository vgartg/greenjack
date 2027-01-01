import { kremen } from '../cities/kremen';
import { cookies, json, notFound, text } from '../net/http';
import { query, SqlError, type Db } from '../net/sql';
import type { Mission } from '../missions/types';
import { axisOf, denied, form, found, need, nightOf, shut, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const BOOK = 'http://book.kremen.test';
const STAFF = [
  { name: "O'Brien Conor", phone: '2-14', login: 'c.obrien', pass: 'nightowl88', role: 'viewer' },
  { name: 'Grach Dora', phone: '2-20', login: 'd.grach', pass: 'slag-heap-9', role: 'operator' },
  { name: 'Ivanov Pavel', phone: '3-07', login: 'p.ivanov', pass: 'copper.sun', role: 'viewer' },
  { name: 'Union Street depot', phone: '4-40', login: 'depot', pass: 'bus-only-12', role: 'viewer' },
  { name: 'Smelter gate', phone: '5-01', login: 'gate5', pass: 'hot-iron-5', role: 'viewer' },
];

const conor = visitor('10.0.4.31', UA.desk, 'conor');
const depot = visitor('10.0.4.12', UA.desk, 'staff');
const dora = visitor('10.0.4.18', UA.desk, 'dora');
const thief = visitor('192.0.2.77', UA.script, 'thief');

const route = ['N0', 'M-01', 'M-02', 'M-03', 'M-04', 'M-10', 'M-16', 'M-17', 'M-18', 'E2'];

const ask = (s: Stage, who: Visitor, name: string, tag?: string) => s.send(who, 'GET', `${BOOK}/search?name=${encodeURIComponent(name)}`, { tag });
function enter(s: Stage, who: Visitor, user: string, pass: string, tag?: string) {
  const res = s.send(who, 'POST', `${BOOK}/login`, { body: new URLSearchParams({ user, pass }).toString(), tag });
  return res.status === 200 ? res.headers['set-cookie'] : null;
}
const turn = (s: Stage, who: Visitor, cookie: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'POST', `${BOOK}/phase`, { headers: { cookie }, body: `signal=${id}&phase=${phase}`, tag });

/** Signs in with whatever was learnt about the operator. */
function withPass(s: Stage, pass: string | undefined) {
  const cookie = pass && enter(s, thief, 'd.grach', pass);
  return cookie ? (id: string, axis: string) => void turn(s, thief, cookie, id, axis) : false;
}
const leak = (s: Stage, union: string) => withPass(s, /"d\.grach",\s*"phone": "([^"]+)"/.exec(ask(s, thief, union).body)?.[1]);

/** Guesses the password letter by letter from "found" and "not found". */
function blind(s: Stage) {
  let pass = '';
  for (let next = true; next && pass.length < 20; ) {
    next = false;
    for (const c of 'abcdefghijklmnopqrstuvwxyz0123456789-.') {
      if (!/Grach/.test(ask(s, thief, `Grach%' AND pass LIKE '${pass}${c}%' --`).body)) continue;
      pass += c;
      next = true;
      break;
    }
  }
  return withPass(s, pass);
}

export const surname: Mission = {
  id: 'surname',
  title: { en: 'Not every quote is an attack', ru: 'Не всякая кавычка — взлом' },
  weakness: { name: { en: 'SQL injection', ru: 'SQL-инъекция' }, cwe: 89 },
  brief: {
    en: 'In Kremen somebody read the passwords of the staff out of the phone book, of all places. The database log is full of errors about a broken quote, and the whole shift already points at Conor O’Brien.',
    ru: 'В Кремне кто-то вытащил пароли сотрудников не откуда-нибудь, а из телефонной книги. Журнал базы полон ошибок про сломанную кавычку, и вся смена уже косится на Конора О’Брайена.',
  },
  known: [
    { en: 'Web server: searches and logins. Open a line to see the address decoded', ru: 'Веб-сервер: поиски и входы. Раскрой строку, и увидишь адрес в раскодированном виде' },
    { en: 'Database: only errors get here', ru: 'База: сюда попадают только ошибки' },
    { en: 'Logins: who has signed in', ru: 'Входы: кто вошёл' },
  ],
  hints: [
    {
      en: 'An error means the theft failed. Look for a successful search whose answer is far too long: {{/search 200}}, the last number is the size.',
      ru: 'Ошибка значит, что кража не удалась. Ищи успешный поиск со слишком длинным ответом: {{/search 200}}, последнее число и есть размер.',
      done: found(1),
    },
    {
      en: 'In the database log take away Conor: {{-10.0.4.31}}.',
      ru: 'В журнале базы убери Конора: {{-10.0.4.31}}.',
      done: found(2),
    },
    {
      en: 'The list had one operator in it. The real one sits at 10.0.4.18: {{user=d.grach -10.0.4.18}}',
      ru: 'В украденном списке был один оператор. Настоящий сидит на 10.0.4.18: {{user=d.grach -10.0.4.18}}',
      done: found(3),
    },
    {
      en: 'Do not hunt for bad words: the depot on Union Street is in the book too, and without the word union one can still ask for the password letter by letter. Keep the text apart from the query.',
      ru: 'Не гоняйся за плохими словами: в книге есть и автобаза на Union Street, а пароль можно выспросить и без слова union, по одной букве. Отдели текст от запроса.',
      done: shut,
    },
  ],
  site: nightOf(kremen),
  route,
  from: { kind: 'office', name: { en: 'Exchange', ru: 'АТС' } },
  to: { kind: 'villa', name: { en: 'Cottage', ru: 'Коттедж' } },
  seed: 2,
  lesson: {
    en: 'Errors in the log tell you where the hole is, not who used it: an honest surname trips over it as well. The theft itself was answered with a calm 200. Filters for words lose against the next spelling and hurt real people. A query with a placeholder needs no filter, because text is never read as a command.',
    ru: 'Ошибки в журнале показывают, где дыра, но не кто ею воспользовался: о неё спотыкается и честная фамилия. На саму кражу сервер спокойно ответил 200. Фильтры по словам проигрывают новому написанию и мешают живым людям. Запросу с подстановкой фильтр не нужен: текст никогда не читается как команда.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
      { id: 'db', name: { en: 'Database', ru: 'База' } },
      { id: 'auth', name: { en: 'Logins', ru: 'Входы' } },
    ],
    questions: [
      {
        ask: { en: 'In which request did the book give the passwords away?', ru: 'Каким запросом у книги выманили пароли?' },
        log: 'access',
        right: ['leak'],
        wrong: {
          union: { en: 'Union Street is a street, and this is its bus depot. Open the line.', ru: 'Union Street — это улица, и тут ищут её автобазу. Раскрой строку.' },
          conor: { en: 'Conor looks for himself and gets an error. Nothing was given away.', ru: 'Конор ищет сам себя и получает ошибку. Ничего не утекло.' },
          probe: { en: 'The right guest, but the answer was an error 500. He had not got it right yet.', ru: 'Гость тот самый, но в ответ получил ошибку 500. Тут у него ещё не сложилось.' },
          staff: { en: 'An ordinary search with an ordinary short answer.', ru: 'Обычный поиск с обычным коротким ответом.' },
          look: { en: 'He is only looking around here.', ru: 'Здесь он только осматривается.' },
          'probe-0': { en: 'His first try, and it ended in an error 500.', ru: 'Это первая его проба, и кончилась она ошибкой 500.' },
          hit: { en: 'Here he already has the password. Where did he get it?', ru: 'Здесь пароль у него уже есть. А откуда?' },
          first: { en: 'Here he is already driving.', ru: 'Здесь он уже ведёт машину.' },
          more: { en: 'Here he is already driving.', ru: 'Здесь он уже ведёт машину.' },
          '*': { en: 'This is not a search at all.', ru: 'Это вообще не поиск.' },
        },
        told: { en: 'a second query was glued to the search, and it read the passwords', ru: 'к поиску приклеили второй запрос, и он прочитал пароли' },
      },
      {
        ask: { en: 'How did he know the search was broken? Find his first error.', ru: 'Откуда он узнал, что поиск дырявый? Найди его первую ошибку.' },
        log: 'db',
        right: ['probe-0'],
        wrong: {
          conor: { en: 'O’Brien really has a quote in his name, and he sits in the inner network.', ru: 'У О’Брайена кавычка и правда в фамилии, и сидит он во внутренней сети.' },
          probe: { en: 'His second try. There was one before it.', ru: 'Это уже вторая проба. Была и раньше.' },
        },
        told: { en: 'a single quote, and the database complained aloud', ru: 'одна кавычка, и база пожаловалась вслух' },
      },
      {
        ask: { en: 'Whose name did he then sign in with?', ru: 'Под чьим именем он потом вошёл?' },
        log: 'auth',
        right: ['hit'],
        wrong: {
          dora: { en: 'This is Dora herself, at her own desk.', ru: 'Это сама Дора, за своим столом.' },
          conor: { en: 'Conor came to work, that is all.', ru: 'Конор просто пришёл на работу.' },
          staff: { en: 'One of the staff, from the inner network.', ru: 'Это свой, из внутренней сети.' },
        },
        told: { en: 'as d.grach, with her real password', ru: 'как d.grach, с её настоящим паролем' },
      },
    ],
    file: 'search.js',
    code: [
      `app.get('/search', (req, res) => {
  const { name } = req.query`,
      {
        id: 'query',
        variants: [
          {
            code: `const sql = \`SELECT name, phone FROM staff
    WHERE name LIKE '%\${name}%'\`
  const rows = db.all(sql)`,
            why: { en: 'The name is glued into the query and read as part of it.', ru: 'Имя вклеивают в запрос, и база читает его как часть команды.' },
          },
          {
            code: `if (/union select/i.test(name)) return res.status(400).end()
  const rows = db.all(\`SELECT name, phone FROM staff
    WHERE name LIKE '%\${name}%'\`)`,
            why: { en: 'A comment instead of the space is enough: UNION/**/SELECT.', ru: 'Хватает комментария вместо пробела: UNION/**/SELECT.' },
          },
          {
            code: `if (/union/i.test(name)) return res.status(400).end()
  const rows = db.all(\`SELECT name, phone FROM staff
    WHERE name LIKE '%\${name}%'\`)`,
            why: { en: 'The password comes out letter by letter without that word, and the depot on Union Street is gone from the book.', ru: 'Пароль вытянули по буквам без этого слова, а автобаза на Union Street пропала из книги.' },
          },
          {
            code: `const safe = name.replaceAll("'", '')
  const rows = db.all(\`SELECT name, phone FROM staff
    WHERE name LIKE '%\${safe}%'\`)`,
            why: { en: 'This attack is over, but O’Brien cannot be found any more. And a field without quotes, a number for instance, stays open.', ru: 'Эта атака остановлена, но О’Брайена больше не найти. А поле без кавычек, например число, останется дырявым.' },
          },
          {
            code: `const rows = db.all(
    'SELECT name, phone FROM staff WHERE name LIKE ?',
    ['%' + name + '%'])`,
            why: { en: 'The text travels beside the query. A quote is a letter like any other.', ru: 'Текст едет отдельно от запроса. Кавычка стала обычной буквой.' },
          },
        ],
      },
      `  res.json(rows)
})`,
    ],
    check: {
      kind: 'bench',
      text: {
        en: 'He has the passwords and will not open the phone book a second time. So the recorded requests are run against a copy of the server, with a few more that others would think of.',
        ru: 'Пароли он уже унёс и в телефонную книгу больше не полезет. Поэтому записанные запросы прогонят на копии сервера и добавят к ним те, что придумали бы другие.',
      },
    },
    waves: [
      { name: { en: 'The same query', ru: 'Тот же запрос' }, run: (s) => leak(s, "x' UNION SELECT login, pass FROM staff --") },
      { name: { en: 'The same with a comment for a space', ru: 'То же, но с комментарием вместо пробела' }, run: (s) => leak(s, "x' UNION/**/SELECT login, pass FROM staff --") },
      { name: { en: 'Letter by letter, without UNION', ru: 'По буквам, без слова UNION' }, run: blind },
    ],
    guests: [
      {
        name: { en: 'Conor O’Brien looks for himself', ru: 'Конор О’Брайен ищет сам себя' },
        works: (s) => {
          const res = ask(s, conor, "O'Brien");
          // Before the fix he could not either, but the morning after he should.
          return res.status === 200 && res.body.includes('2-14');
        },
        broken: { en: 'the book does not know him', ru: 'книга его не знает' },
      },
      {
        name: { en: 'A search for the depot on Union Street', ru: 'Поиск автобазы на Union Street' },
        works: (s) => ask(s, depot, 'Union Street').body.includes('4-40'),
        broken: { en: 'the depot is no longer found', ru: 'автобаза больше не находится' },
      },
    ],
    hosts: (patch, s) => {
      const open = new Map<string, string>();
      const db: Db = { staff: STAFF };
      return {
        'book.kremen.test': logged(s, 'access', (req, ctx) => {
          const body = form(req);
          if (req.path === '/search') {
            const name = req.query.name ?? '';
            const bad = patch.query === 1 ? /union select/i : patch.query === 2 ? /union/i : null;
            if (bad?.test(name)) return json(400, { error: 'bad word' });
            if (patch.query === 4) {
              return json(200, STAFF.filter((x) => x.name.toLowerCase().includes(name.toLowerCase())).map(({ name, phone }) => ({ name, phone })));
            }
            const text = patch.query === 3 ? name.replaceAll("'", '') : name;
            try {
              return json(200, query(db, `SELECT name, phone FROM staff WHERE name LIKE '%${text}%'`));
            } catch (e) {
              if (!(e instanceof SqlError)) throw e;
              s.log('db', `${req.ip} error: ${e.message}`, `... WHERE name LIKE '%${text}%'`);
              return json(500, { error: 'database error' });
            }
          }
          if (req.path === '/login') {
            const user = STAFF.find((x) => x.login === body.user && x.pass === body.pass);
            s.log('auth', `${user ? 'ok' : 'fail'} user=${body.user} ${req.ip}`, req.ua);
            if (!user) return json(401, { error: 'wrong password' });
            const sid = `k${10 + open.size}`;
            open.set(sid, user.login);
            return text(200, 'welcome', { 'set-cookie': `sid=${sid}` });
          }
          if (req.path !== '/phase') return notFound();
          const me = STAFF.find((x) => x.login === open.get(cookies(req).sid ?? ''));
          if (!me) return need('a login');
          if (me.role !== 'operator') return denied('operators only');
          return turnLight(s, ctx, me.login, body.signal, body.phase);
        }),
      };
    },
    evening(s) {
      const names = ['Ivanov', 'Smelter', 'Grach', 'gate', 'Pavel', 'Dora', 'depot', 'Conor'];
      const desks = ['10.0.4.12', '10.0.4.14', '10.0.4.22', '10.0.4.25'];
      s.every('01:25:00', '02:40:00', 75, () => ask(s, visitor(s.pick(desks), UA.desk, 'staff'), s.pick(names)));
      for (const time of ['01:38:20', '02:03:15', '02:26:48']) s.at(time, () => ask(s, depot, 'Union Street', 'union'));
      for (const time of ['01:33:04', '01:33:19', '01:58:40', '02:05:31', '02:28:12']) s.at(time, () => ask(s, conor, "O'Brien"));
      s.at('01:27:10', () => enter(s, conor, 'c.obrien', 'nightowl88'));
      for (const [time, i] of [['01:30:44', 2], ['01:52:09', 4], ['02:22:30', 3]] as const) {
        s.at(time, () => enter(s, visitor(desks[i - 1], UA.desk, 'staff'), STAFF[i].login, STAFF[i].pass));
      }
      let hers = '';
      s.at('01:29:02', () => (hers = enter(s, dora, 'd.grach', 'slag-heap-9')!));
      s.every('01:32:00', '02:38:00', 420, (i) => turn(s, dora, hers, s.pick(s.ids), axisOf(i)));
      s.at('01:55:10', () => ask(s, thief, 'Ivanov', 'look'));
      s.at('01:55:58', () => ask(s, thief, "Ivanov'", 'probe-0'));
      s.at('02:01:22', () => ask(s, thief, "x' UNION SELECT pass FROM staff --", 'probe'));
      s.at('02:04:47', () => ask(s, thief, "x' UNION SELECT login, pass FROM staff --", 'leak'));
      let his = '';
      s.at('02:09:13', () => (his = enter(s, thief, 'd.grach', 'slag-heap-9', 'hit')!));
      route.slice(1, -1).forEach((id, k) => s.at(`02:17:${String(6 + k * 5).padStart(2, '0')}`, () => turn(s, thief, his, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
