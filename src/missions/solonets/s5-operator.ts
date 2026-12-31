import { got } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

type Doc = Record<string, string>;

const USERS: Doc[] = [
  { name: 'display', pass: 'hall-3-screen', role: 'viewer' },
  { name: 'm.vale', pass: 'Kelp!forest_61', role: 'operator' },
  { name: 'p.lind', pass: 'nets&nets&nets', role: 'viewer' },
];

/** One condition of a document query: a plain value or a set of operators. */
function fits(value: string, want: unknown): boolean {
  if (want === null || typeof want !== 'object') return value === want;
  return Object.entries(want).every(([op, arg]) => {
    switch (op) {
      case '$eq':
        return value === arg;
      case '$ne':
        return value !== arg;
      case '$gt':
        return value > String(arg ?? '');
      case '$gte':
        return value >= String(arg ?? '');
      case '$lt':
        return value < String(arg ?? '');
      case '$lte':
        return value <= String(arg ?? '');
      case '$in':
        return Array.isArray(arg) && arg.includes(value);
      case '$nin':
        return Array.isArray(arg) && !arg.includes(value);
      case '$regex':
        return new RegExp(String(arg)).test(value);
      default:
        throw new Error(`unknown operator: ${op}`);
    }
  });
}

/** `pass[$ne]=x` in a form becomes { pass: { $ne: 'x' } }, as many body parsers do. */
function nest(form: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(form)) {
    const m = /^(\w+)\[(\$\w+)\]$/.exec(k);
    if (m) out[m[1]] = { ...(out[m[1]] as object), [m[2]]: v };
    else out[k] = v;
  }
  return out;
}

export const operatorQuery: Mission = {
  id: 'operator',
  title: { en: 'Anything but nothing', ru: 'Что угодно, кроме пустоты' },
  weakness: { name: { en: 'NoSQL injection', ru: 'NoSQL-инъекция' }, cwe: 943 },
  brief: {
    en: 'After the story in Veresk the port threw SQL away. The new desk keeps users in a document database and takes JSON. No quotes to break out of. The developers are sure that this closes the topic.',
    ru: 'После истории в Вереске порт отказался от SQL. Новый пульт держит пользователей в документной базе и принимает JSON. Кавычек, из которых можно выбраться, больше нет. Разработчики уверены, что тема закрыта.',
  },
  known: [
    {
      en: `Login: {{curl -d '{"name":"guest","pass":"guest"}' http://port.solonets.test/login}}`,
      ru: `Вход: {{curl -d '{"name":"guest","pass":"guest"}' http://port.solonets.test/login}}`,
    },
    { en: 'Who works here: {{http://port.solonets.test/team}}', ru: 'Кто здесь работает: {{http://port.solonets.test/team}}' },
    { en: 'Then: POST /phase, {"signal":"M-22","phase":"EW"}', ru: 'Потом: POST /phase, {"signal":"M-22","phase":"EW"}' },
  ],
  hints: [
    {
      en: 'In JSON a value does not have to be a string. Send an object instead of the password and read the error.',
      ru: 'В JSON значение не обязано быть строкой. Пришли вместо пароля объект и прочитай ошибку.',
      done: got(/users\.findOne/),
    },
    {
      en: 'Document databases take conditions as objects: {{$gt}}, {{$ne}}, {{$regex}}. “Not equal to an empty string” fits every password.',
      ru: 'Документные базы принимают условия объектами: {{$gt}}, {{$ne}}, {{$regex}}. «Не равно пустой строке» подходит к любому паролю.',
    },
    {
      en: `{{curl -d '{"name":"m.vale","pass":{"$ne":""}}' http://port.solonets.test/login}}`,
      ru: `{{curl -d '{"name":"m.vale","pass":{"$ne":""}}' http://port.solonets.test/login}}`,
      done: got(/"role": "operator"/),
    },
    {
      en: `You are the operator now: {{curl -d '{"signal":"M-22","phase":"EW"}' http://port.solonets.test/phase}}`,
      ru: `Теперь ты оператор: {{curl -d '{"signal":"M-22","phase":"EW"}' http://port.solonets.test/phase}}`,
    },
  ],
  route: ['W3', 'M-22', 'M-23', 'M-16', 'M-17', 'M-18', 'M-11', 'M-12', 'M-05', 'M-06', 'N5'],
  from: { kind: 'depot', name: { en: 'Boat yard', ru: 'Верфь' } },
  to: { kind: 'museum', name: { en: 'Archive', ru: 'Архив' } },
  seed: 1,
  lesson: {
    en: 'Injection is not about quotes. It happens wherever input can change the structure of a query and not just a value in it. Send the wrong type everywhere: an object, an array, a number, null.',
    ru: 'Инъекция — это не про кавычки. Она есть везде, где ввод меняет структуру запроса, а не только значение внутри. Подсовывай не тот тип всюду: объект, массив, число, null.',
  },
  fix: {
    ask: { en: 'How should the login look a user up?', ru: 'Как входу искать пользователя?' },
    options: [
      {
        code: `const { name, pass } = req.body
if (typeof name !== 'string' || typeof pass !== 'string')
  return badRequest()
const user = await users.findOne({ name })
if (!user || !await verify(user.hash, pass)) return no()`,
        ok: true,
        why: {
          en: 'Only strings get in, and the password never takes part in the query: it is checked against a hash.',
          ru: 'Внутрь попадают только строки, а пароль в запросе вообще не участвует: его сверяют с хешем.',
        },
      },
      {
        code: `if (JSON.stringify(req.body).includes('$ne'))
  return badRequest()
const user = await users.findOne(req.body)`,
        why: {
          en: '$gt, $regex and $nin say hello. So does "\\u0024ne", which is the same key after parsing.',
          ru: 'Привет от $gt, $regex и $nin. И от "\\u0024ne": после разбора это тот же самый ключ.',
        },
      },
      {
        code: `const user = await users.findOne({
  name: req.body.name, pass: req.body.pass })
if (!user) { await sleep(500); return no() }`,
        why: {
          en: 'The object still travels into the query as it is. The pause only delays the entrance.',
          ru: 'Объект по-прежнему уходит в запрос как есть. Пауза лишь откладывает вход.',
        },
      },
    ],
  },
  create: () => {
    const sessions = new Map<string, Doc>();
    return {
      hosts: {
        'port.solonets.test': (req, ctx) => {
          if (req.path === '/team') {
            return json(200, [
              { name: 'display', job: 'screen in hall 3' },
              { name: 'm.vale', job: 'signals, operator' },
              { name: 'p.lind', job: 'accounting' },
            ]);
          }
          if (req.path !== '/login' && req.path !== '/phase') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST with a JSON body' });
          const body = readBody(req);
          if (!body) return json(400, { error: 'body is not valid JSON' });
          if (req.path === '/login') {
            const { name, pass } = nest(body);
            if (name === undefined || pass === undefined) return json(400, { error: 'need name and pass' });
            let user;
            try {
              user = USERS.find((u) => fits(u.name, name) && fits(u.pass, pass));
            } catch (e) {
              return json(500, { error: `users.findOne: ${(e as Error).message}` });
            }
            if (!user) return json(401, { error: 'no such user or wrong password' });
            const sid = `p${sessions.size + 1}`;
            sessions.set(sid, user);
            return json(200, { hello: user.name, role: user.role }, { 'set-cookie': `port=${sid}` });
          }
          const me = sessions.get(cookies(req).port ?? '');
          if (!me) return text(401, 'Log in first.');
          if (me.role !== 'operator') return json(403, { error: `${me.name} is a ${me.role}, need operator` });
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
      },
    };
  },
};
