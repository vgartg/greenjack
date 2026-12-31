import { setPhase } from '../common';
import { cookies, html, json, notFound, readBody, text } from '../../net/http';
import { query, SqlError, type Db } from '../../net/sql';
import { got } from '../steps';
import type { Mission } from '../types';

export const login: Mission = {
  id: 'login',
  title: { en: 'The name with a quote', ru: 'Имя с кавычкой' },
  weakness: { name: { en: 'SQL injection', ru: 'SQL-инъекция' }, cwe: 89 },
  brief: {
    en: 'The dispatch desk still runs on a login page from 2009. Conor from the night shift complains that he cannot log in with his full surname, and nobody knows why.',
    ru: 'Диспетчерская до сих пор живёт на странице входа из 2009 года. Конор из ночной смены жалуется, что не может войти под своей полной фамилией, и никто не понимает почему.',
  },
  known: [
    { en: 'Desk: {{http://desk.veresk.test/}}', ru: 'Диспетчерская: {{http://desk.veresk.test/}}' },
    { en: "Conor's surname is O'Brien", ru: "Фамилия Конора: O'Brien" },
  ],
  hints: [
    {
      en: `Log in the way Conor does: {{curl -d "user=o'brien&pass=x" http://desk.veresk.test/login}} and read the error closely.`,
      ru: `Войди так, как это делает Конор: {{curl -d "user=o'brien&pass=x" http://desk.veresk.test/login}} и внимательно прочитай ошибку.`,
      done: got(/Database error/),
    },
    {
      en: 'Your quote ends the string and the rest becomes SQL. -- turns the password check into a comment. The first row found is the one that logs in, so pick somebody useful from {{/staff}}.',
      ru: 'Твоя кавычка закрывает строку, а всё дальше — уже SQL. -- превращает проверку пароля в комментарий. Входит первая найденная строка, поэтому выбери на {{/staff}} кого-то полезного.',
    },
    {
      en: `{{curl -d "user=n.orlova' --&pass=x" http://desk.veresk.test/login}}`,
      ru: `{{curl -d "user=n.orlova' --&pass=x" http://desk.veresk.test/login}}`,
      done: got(/Your role: operator/),
    },
    {
      en: 'You are logged in as an operator, the answer names the next address: {{curl -d "signal=M-35&phase=NS" http://desk.veresk.test/phase}}',
      ru: 'Ты вошёл как оператор, следующий адрес написан в ответе: {{curl -d "signal=M-35&phase=NS" http://desk.veresk.test/phase}}',
    },
  ],
  route: ['S6', 'M-35', 'M-28', 'M-21', 'M-20', 'M-19', 'M-18', 'M-11', 'M-04', 'N3'],
  from: { kind: 'hotel', name: { en: 'Hotel', ru: 'Гостиница' } },
  to: { kind: 'museum', name: { en: 'Library', ru: 'Библиотека' } },
  seed: 54,
  lesson: {
    en: 'A surname broke the query, which means input was being read as code. That is the whole bug. A single quote in every field is the cheapest test there is, and a database error in the answer is a gift.',
    ru: 'Фамилия сломала запрос, значит ввод читается как код. В этом вся ошибка. Одинарная кавычка в каждом поле — самая дешёвая проверка, а ошибка базы в ответе — просто подарок.',
  },
  fix: {
    ask: { en: 'Which query is safe?', ru: 'Какой запрос безопасен?' },
    options: [
      {
        code: `const name = user.replace("'", '')
db.get(\`SELECT * FROM users WHERE name = '\${name}'\`)`,
        why: {
          en: "replace with a string removes only the first quote, and Conor O'Brien still cannot log in.",
          ru: 'replace со строкой убирает только первую кавычку, а Конор так и не сможет войти.',
        },
      },
      {
        code: `try {
  db.get(\`SELECT * FROM users WHERE name = '\${user}'\`)
} catch { return error('Something went wrong') }`,
        why: {
          en: 'Hiding the error makes the attack slower, not impossible. Blind injection works without messages.',
          ru: 'Без текста ошибки атака станет медленнее, но не исчезнет. Слепая инъекция обходится без сообщений.',
        },
      },
      {
        code: `db.get('SELECT * FROM users WHERE name = ?', [user])`,
        ok: true,
        why: {
          en: "The query and the data travel separately, so a quote is just a character. Conor gets in too. Passwords should be compared as hashes in code, not in SQL.",
          ru: 'Запрос и данные передаются отдельно, и кавычка остаётся просто символом. Конор тоже войдёт. Пароли при этом сравнивают в коде по хешу, а не в SQL.',
        },
      },
    ],
  },
  create: () => {
    const db: Db = {
      users: [
        { id: 1, name: 'kiosk', pass: 'lobby-screen-4', role: 'viewer' },
        { id: 2, name: 'c.obrien', pass: 'nightowl!88', role: 'viewer' },
        { id: 3, name: 'n.orlova', pass: 'Zeb-ra_7719', role: 'operator' },
      ],
    };
    const sessions = new Map<string, { name: unknown; role: unknown }>();
    return {
      hosts: {
        'desk.veresk.test': (req, ctx) => {
          const post = req.method === 'POST';
          const me = sessions.get(cookies(req).desk ?? '');
          const body = readBody(req) ?? {};
          switch (req.path) {
            case '/':
              return html(
                200,
                '<h1>Dispatch desk</h1>\n<form method="post" action="/login">\n  <input name="user"> <input name="pass" type="password">\n</form>\n<a href="/staff">Who is on shift</a>',
              );
            case '/staff':
              return html(
                200,
                '<ul>\n  <li>kiosk: lobby screen, viewer</li>\n  <li>c.obrien: night shift, viewer</li>\n  <li>n.orlova: shift lead, operator</li>\n</ul>',
              );
            case '/login': {
              if (!post) return json(405, { error: 'use POST' });
              const sql = `SELECT name, role FROM users WHERE name = '${body.user ?? ''}' AND pass = '${body.pass ?? ''}'`;
              try {
                const [row] = query(db, sql);
                if (!row) return text(401, 'Wrong user or password.');
                const sid = `s${sessions.size + 1}`;
                sessions.set(sid, { name: row.name, role: row.role });
                return text(200, `Hello, ${row.name}. Your role: ${row.role}.\nSignals: POST /phase signal=M-01&phase=NS`, {
                  'set-cookie': `desk=${sid}`,
                });
              } catch (e) {
                if (!(e instanceof SqlError)) throw e;
                return text(500, `Database error: ${e.message}\nQuery: ${sql}`);
              }
            }
            case '/phase':
              if (!me) return text(401, 'Log in first.');
              if (!post) return json(405, { error: 'use POST' });
              if (me.role !== 'operator') return text(403, `${me.name} is a ${me.role}. Operators only.`);
              return setPhase(ctx, String(body.signal ?? ''), body.phase);
            default:
              return notFound();
          }
        },
      },
    };
  },
};
