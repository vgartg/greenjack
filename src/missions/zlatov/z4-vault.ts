import { got } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import { query, SqlError, type Db } from '../../net/sql';
import { airport } from '../../cities/sites/airport';
import type { Mission } from '../types';

const WORD = '417';

export const vault: Mission = {
  id: 'vault',
  title: { en: 'The big night', ru: 'Большая ночь' },
  weakness: { name: { en: 'Second-order SQL injection and a short code', ru: 'Отложенная SQL-инъекция и короткий код' }, cwe: 89 },
  chain: [
    { name: { en: 'Stored (second-order) SQL injection', ru: 'Отложенная SQL-инъекция' }, cwe: 89 },
    { name: { en: 'No limit on attempts', ru: 'Нет ограничения на число попыток' }, cwe: 307 },
  ],
  brief: {
    en: 'The mint. After tonight the crew retires, provided it picks up two friends and gets to the airport. Signing up for the night shift is open to everyone and the form is safe: every parameter is bound. Three patrols, and one of them waits ahead of you.',
    ru: 'Монетный двор. После этой ночи команда уходит на покой, если заберёт двоих друзей и доберётся до аэропорта. Записаться в ночную смену может любой, и форма надёжна: все параметры переданы отдельно. Патрулей три, и один ждёт впереди.',
  },
  known: [
    { en: 'Sign up: {{curl -d "name=alex&pass=1234" http://shift.zlatov.test/join}}', ru: 'Записаться: {{curl -d "name=alex&pass=1234" http://shift.zlatov.test/join}}' },
    { en: 'Your card: {{http://shift.zlatov.test/card}}', ru: 'Твоя карточка: {{http://shift.zlatov.test/card}}' },
    { en: 'Then: POST /phase, body signal=M-25&phase=NS', ru: 'Потом: POST /phase, тело signal=M-25&phase=NS' },
  ],
  hints: [
    {
      en: 'The form stores your name exactly as it is. Who reads it afterwards? Sign up as {{o\'brien}} and look at your card.',
      ru: 'Форма сохраняет имя ровно таким, какое оно есть. А кто его потом читает? Запишись как {{o\'brien}} и посмотри на карточку.',
      done: got(/Card printer/),
    },
    {
      en: 'The card puts the stored name into a query of its own, and here the quote works. The first row decides your role: {{curl -d "name=x\' UNION SELECT \'operator\' --&pass=1" http://shift.zlatov.test/join}}',
      ru: 'Карточка вставляет сохранённое имя в собственный запрос, и вот тут кавычка срабатывает. Роль решает первая строка: {{curl -d "name=x\' UNION SELECT \'operator\' --&pass=1" http://shift.zlatov.test/join}}',
    },
    {
      en: 'The role changes only when the card is printed: {{http://shift.zlatov.test/card}}',
      ru: 'Роль меняется, только когда печатают карточку: {{http://shift.zlatov.test/card}}',
      done: got(/"role": "operator"/),
    },
    {
      en: 'The word of the night is three digits: {{fuzz 000..999 curl -d "word=FUZZ" http://shift.zlatov.test/start}}',
      ru: 'Пароль ночи — три цифры: {{fuzz 000..999 curl -d "word=FUZZ" http://shift.zlatov.test/start}}',
      done: got(/shift has started/),
    },
    {
      en: '{{curl -d "signal=M-25&phase=EW" http://shift.zlatov.test/phase}}',
      ru: '{{curl -d "signal=M-25&phase=EW" http://shift.zlatov.test/phase}}',
    },
  ],
  site: airport,
  route: ['W4', 'M-25', 'M-26', 'M-20', 'M-14', 'M-08', 'M-02', 'M-03', 'M-09', 'M-11', 'M-05', 'M-06', 'E0'],
  from: { kind: 'bank', name: { en: 'The Mint', ru: 'Монетный двор' } },
  via: [{ after: 'M-20', place: { kind: 'villa', name: { en: 'Safecracker', ru: 'Медвежатник' } } }, { after: 'M-03', place: { kind: 'hotel', name: { en: 'Accountant', ru: 'Бухгалтер' } } }],
  to: { kind: 'warehouse', name: { en: 'Hangar 5', ru: 'Ангар 5' } },
  seed: 6,
  chase: {
    patrols: [
      { gate: 'W3', after: 4 },
      { gate: 'S5', after: 6 },
      { gate: 'N2', after: 14 },
    ],
  },
  lesson: {
    en: 'The hole was not where the data came in but where it was used later. That is why a scanner that looks at the next answer misses it. Leave a quote in every field you may fill in, then walk through all the pages that show it: cards, reports, exports, admin lists.',
    ru: 'Дыра была не там, где данные вошли, а там, где их использовали позже. Поэтому сканер, который смотрит на следующий ответ, её не видит. Оставь кавычку в каждом поле, которое можно заполнить, и пройди по всем страницам, где оно всплывёт: карточки, отчёты, выгрузки, списки админа.',
  },
  fix: {
    ask: { en: 'The join form is already safe. What about the card?', ru: 'Форма записи уже безопасна. А что с карточкой?' },
    options: [
      {
        code: `// join: forbid quotes in names
if (/['";]/.test(name)) return badRequest()`,
        why: {
          en: 'O’Brien cannot get a job, and the names already stored stay dangerous.',
          ru: 'О’Брайен не устроится на работу, а уже сохранённые имена останутся опасными.',
        },
      },
      {
        code: `// card
db.get('SELECT role FROM staff WHERE name = ?', [me.name])
// start: 5 wrong words and the card is blocked`,
        ok: true,
        why: {
          en: 'What comes out of your own database is somebody’s input too. Every query binds its values, not only the first one.',
          ru: 'То, что пришло из собственной базы, — тоже чей-то ввод. Значения передаёт отдельно каждый запрос, а не только первый.',
        },
      },
      {
        code: `// card: hide the error text
catch (e) { return text(500, 'Sorry') }`,
        why: {
          en: 'It was the error that helped, but the query is still open. Now you have to guess for a few minutes longer.',
          ru: 'Ошибка помогала, но запрос по-прежнему открыт. Просто гадать придётся на несколько минут дольше.',
        },
      },
    ],
  },
  create: () => {
    const db: Db = {
      staff: [
        { name: 'b.gold', role: 'operator' },
        { name: 'r.amber', role: 'operator' },
      ],
    };
    const members: { name: string; pass: string; role: string; started: boolean }[] = [];
    return {
      hosts: {
        'shift.zlatov.test': (req, ctx) => {
          const post = req.method === 'POST';
          const body = readBody(req) ?? {};
          const me = members[Number(/^m(\d+)$/.exec(cookies(req).shift ?? '')?.[1] ?? 0) - 1];
          switch (req.path) {
            case '/':
              return text(200, 'Night shift.\nPOST /join   name, pass\nGET  /card\nPOST /start  word of the night, 3 digits, operators only\nPOST /phase  signal, phase');
            case '/join': {
              if (!post) return json(405, { error: 'use POST' });
              if (!body.name || !body.pass) return text(400, 'Need name and pass.');
              members.push({ name: String(body.name), pass: String(body.pass), role: 'newcomer', started: false });
              return text(200, `Welcome. Your name is stored as: ${body.name}\nSee /card`, { 'set-cookie': `shift=m${members.length}` });
            }
            case '/card': {
              if (!me) return text(401, 'Join first.');
              const sql = `SELECT role FROM staff WHERE name = '${me.name}'`;
              try {
                const [row] = query(db, sql);
                me.role = String(row?.role ?? 'newcomer');
                return json(200, { name: me.name, role: me.role });
              } catch (e) {
                if (!(e instanceof SqlError)) throw e;
                return text(500, `Card printer: ${e.message}\nQuery: ${sql}`);
              }
            }
            case '/start':
              if (!me) return text(401, 'Join first.');
              if (!post) return json(405, { error: 'use POST' });
              if (me.role !== 'operator') return text(403, `Your card says ${me.role}. Operators only.`);
              if (String(body.word ?? '') !== WORD) return text(403, 'Wrong word.');
              me.started = true;
              return text(200, 'The shift has started. POST /phase signal=M-01&phase=NS');
            case '/phase':
              if (!me?.started) return text(401, 'Your shift has not started.');
              if (!post) return json(405, { error: 'use POST' });
              return setPhase(ctx, String(body.signal ?? ''), body.phase);
            default:
              return notFound();
          }
        },
      },
    };
  },
};
