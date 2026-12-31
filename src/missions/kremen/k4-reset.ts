import { got } from '../steps';
import { bearer, setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const TOKEN = 'temp-14';
const STEP = 37;

export const reset: Mission = {
  id: 'reset',
  title: { en: 'Forgot my password', ru: 'Забыли пароль' },
  weakness: { name: { en: 'IDOR, then predictable reset codes', ru: 'IDOR, затем предсказуемые коды сброса' }, cwe: 340 },
  chain: [
    { name: { en: 'Access to other people’s records (IDOR)', ru: 'Доступ к чужим записям (IDOR)' }, cwe: 639 },
    { name: { en: 'Predictable codes', ru: 'Предсказуемые коды' }, cwe: 340 },
    { name: { en: 'Weak password recovery', ru: 'Слабое восстановление пароля' }, cwe: 640 },
  ],
  brief: {
    en: 'You are a temp in the repair office: you file tickets and read your messages. Who runs the lights here is a secret. If an operator forgets a password, the system sends a code of five digits to their phone, not to yours.',
    ru: 'Ты временный сотрудник ремонтной конторы: заводишь заявки и читаешь свои сообщения. Кто здесь управляет светофорами — тайна. Если оператор забыл пароль, система пришлёт код из пяти цифр ему на телефон, а не тебе.',
  },
  known: [
    {
      en: `Your ticket: {{curl -H "Authorization: Bearer ${TOKEN}" http://repair.kremen.test/tickets/118}}`,
      ru: `Твоя заявка: {{curl -H "Authorization: Bearer ${TOKEN}" http://repair.kremen.test/tickets/118}}`,
    },
    {
      en: `Your messages: {{curl -H "Authorization: Bearer ${TOKEN}" http://repair.kremen.test/messages}}`,
      ru: `Твои сообщения: {{curl -H "Authorization: Bearer ${TOKEN}" http://repair.kremen.test/messages}}`,
    },
    {
      en: 'Forgotten password: {{curl -d "login=temp.14" http://login.kremen.test/forgot}}',
      ru: 'Забытый пароль: {{curl -d "login=temp.14" http://login.kremen.test/forgot}}',
    },
  ],
  hints: [
    {
      en: 'Tickets are numbered. Somebody who runs the lights has surely complained about something too: {{119}}, {{117}}, {{116}}...',
      ru: 'Заявки пронумерованы. Тот, кто управляет светофорами, наверняка тоже на что-нибудь жаловался: {{119}}, {{117}}, {{116}}...',
      done: got(/"signals, operator"/),
    },
    {
      en: 'Ask for a code for yourself twice and compare the two messages. Then ask for one for the operator. You will not see it, but do you need to?',
      ru: 'Запроси код для себя дважды и сравни два сообщения. Потом запроси код для оператора. Ты его не увидишь, но нужно ли?',
      done: got(/Your code: \d+[^]*Your code: \d+/),
    },
    {
      en: `Each code is ${STEP} more than the last. After your own code N: {{curl -d "login=l.flint" http://login.kremen.test/forgot}} , {{curl -d "login=l.flint&code=N+${STEP}&pass=new" http://login.kremen.test/reset}}`,
      ru: `Каждый код больше прошлого на ${STEP}. После своего кода N: {{curl -d "login=l.flint" http://login.kremen.test/forgot}} , {{curl -d "login=l.flint&code=N+${STEP}&pass=new" http://login.kremen.test/reset}}`,
      done: got(/Password changed/),
    },
    {
      en: '{{curl -d "login=l.flint&pass=new" http://login.kremen.test/login}}',
      ru: '{{curl -d "login=l.flint&pass=new" http://login.kremen.test/login}}',
      done: got(/Your role: operator/),
    },
    {
      en: '{{curl -d "signal=M-26&phase=NS" http://login.kremen.test/phase}}',
      ru: '{{curl -d "signal=M-26&phase=NS" http://login.kremen.test/phase}}',
    },
  ],
  route: ['S1', 'M-26', 'M-20', 'M-14', 'M-08', 'M-02', 'M-03', 'M-04', 'M-05', 'M-06', 'E0'],
  from: { kind: 'garage', name: { en: 'Repair office', ru: 'Ремконтора' } },
  to: { kind: 'office', name: { en: 'Head office', ru: 'Контора' } },
  seed: 1,
  lesson: {
    en: 'The ticket gave a name, your own codes gave the rule, and the rule gave somebody else’s code. Whenever a system hands out numbers, collect three in a row and look at the differences.',
    ru: 'Заявка дала имя, твои собственные коды дали правило, а правило дало чужой код. Когда система раздаёт номера, собери три подряд и посмотри на разницу.',
  },
  fix: {
    ask: { en: 'How should the reset code be made?', ru: 'Как делать код для сброса?' },
    options: [
      {
        code: `code = md5(login + currentMinute()).slice(0, 5)`,
        why: {
          en: 'Whoever knows the login and has a watch computes the same thing.',
          ru: 'Тот, кто знает логин и имеет часы, посчитает то же самое.',
        },
      },
      {
        code: `const token = randomBytes(32).toString('base64url')
save(sha256(token), login, { minutes: 15, uses: 1 })
send(login, token)`,
        ok: true,
        why: {
          en: 'Random, short-lived, good for one use, and the database holds only a hash. And each ticket should open only for its author.',
          ru: 'Случайный, живёт недолго, годится на один раз, а в базе только хеш. И каждая заявка должна открываться только своему автору.',
        },
      },
      {
        code: `code = Math.floor(Math.random() * 90000) + 10000`,
        why: {
          en: 'Math.random can be computed forward from a few outputs, and ninety thousand options can be counted through.',
          ru: 'Math.random вычисляется вперёд по нескольким выданным числам, а девяносто тысяч вариантов можно и перебрать.',
        },
      },
    ],
  },
  create: () => {
    const tickets: Record<string, { author: string; job: string; text: string }> = {
      116: { author: 'i.marl', job: 'accounts', text: 'The printer prints only odd pages.' },
      117: { author: 'l.flint', job: 'signals, operator', text: 'Chair at the light desk squeaks. The whole shift hears it.' },
      118: { author: 'temp.14', job: 'temporary', text: 'I cannot find the coffee.' },
      119: { author: 'g.stone', job: 'night desk, on leave until March', text: 'Please water the ficus.' },
    };
    const roles: Record<string, string> = { 'temp.14': 'temp', 'l.flint': 'operator', 'i.marl': 'clerk', 'g.stone': 'locked' };
    const passwords: Record<string, string> = { 'temp.14': 'temp.14' };
    const codes: Record<string, string> = {};
    const inbox: string[] = [];
    let last = 41250;
    let sessions = 0;
    const online: Record<string, string> = {};
    return {
      hosts: {
        'repair.kremen.test': (req) => {
          if (bearer(req.headers.authorization) !== TOKEN) return json(401, { error: 'bad or missing token' });
          if (req.path === '/messages') return json(200, { to: 'temp.14', messages: inbox });
          const id = /^\/tickets\/(\d+)$/.exec(req.path)?.[1];
          if (!id) return notFound();
          return Object.hasOwn(tickets, id) ? json(200, { id: Number(id), ...tickets[id] }) : json(404, { error: `no ticket ${id}` });
        },
        'login.kremen.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'POST /login login, pass\nPOST /forgot login\nPOST /reset login, code, pass\nPOST /phase signal, phase');
          if (!['/login', '/forgot', '/reset', '/phase'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req) ?? {};
          const login = String(body.login ?? '');
          if (req.path === '/phase') {
            const me = online[cookies(req).login ?? ''];
            if (!me) return text(401, 'Log in first.');
            if (roles[me] !== 'operator') return text(403, `${me} is a ${roles[me]}, need operator.`);
            return setPhase(ctx, String(body.signal ?? ''), body.phase);
          }
          if (!Object.hasOwn(roles, login)) return text(404, 'No such login.');
          if (roles[login] === 'locked') return text(423, 'This account is frozen until its owner is back.');
          if (req.path === '/forgot') {
            last += STEP;
            codes[login] = String(last);
            if (login === 'temp.14') inbox.push(`Your code: ${last}`);
            return text(200, `A code of 5 digits is on its way to the phone of ${login}.\nPOST /reset login, code, pass`);
          }
          if (req.path === '/reset') {
            if (!codes[login] || String(body.code ?? '') !== codes[login]) {
              delete codes[login];
              return text(403, 'Wrong code. Ask for a new one.');
            }
            if (!body.pass) return text(400, 'Need a new pass.');
            delete codes[login];
            passwords[login] = String(body.pass);
            return text(200, 'Password changed. POST /login');
          }
          if (!passwords[login] || passwords[login] !== String(body.pass ?? '')) return text(401, 'Wrong password.');
          const sid = `k${++sessions}`;
          online[sid] = login;
          return text(200, `Hello, ${login}. Your role: ${roles[login]}.`, { 'set-cookie': `login=${sid}` });
        },
      },
    };
  },
};
