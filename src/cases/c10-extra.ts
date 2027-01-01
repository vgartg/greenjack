import { solonets } from '../cities/solonets';
import { cookies, json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { axisOf, denied, form, found, need, nightOf, shut, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const CREW = 'http://crew.solonets.test';

interface Account {
  login: string;
  phone: string;
  role?: string;
  admin?: string;
}
const STAFF = (): Record<string, Account> => ({
  k1: { login: 's.amar', phone: '21-07', role: 'operator' },
  k2: { login: 'a.berg', phone: '21-12' },
  k3: { login: 'o.reef', phone: '21-30' },
  k4: { login: 't.lind', phone: '21-44' },
});

const amar = visitor('10.0.4.24', UA.desk, 'amar');
const berg = visitor('10.0.4.30', UA.desk, 'staff');
const thief = visitor('192.0.2.53', UA.curl, 'thief');

const route = ['E2', 'M-21', 'M-20', 'M-19', 'M-18', 'M-11', 'M-10', 'M-03', 'N2'];
const post = (s: Stage, who: Visitor, path: string, sid: string, body: Record<string, string>, tag?: string) =>
  s.send(who, 'POST', `${CREW}${path}`, { headers: { cookie: `sid=${sid}` }, body: new URLSearchParams(body).toString(), tag });
const join = (s: Stage, who: Visitor, login: string, tag?: string) =>
  /sid=(\w+)/.exec(s.send(who, 'POST', `${CREW}/signup`, { body: `login=${login}&phone=00-00`, tag }).headers['set-cookie'] ?? '')?.[1] ?? '';
const turn = (s: Stage, who: Visitor, sid: string, id: string, phase: string, tag?: string) => post(s, who, '/phase', sid, { signal: id, phase }, tag);

/** A new account that says more about itself than the form asks. */
const climb = (ip: string, login: string, ...tries: Record<string, string>[]) => (s: Stage) => {
  const who = { ...thief, ip };
  const sid = join(s, who, login);
  for (const fields of tries) {
    post(s, who, '/me', sid, { phone: '21-99', ...fields });
    if (turn(s, who, sid, route[1], 'EW').status === 200) return (id: string, axis: string) => void turn(s, who, sid, id, axis);
  }
  return false;
};

export const extra: Mission = {
  id: 'extra',
  title: { en: 'One field too many', ru: 'Лишнее поле' },
  weakness: { name: { en: 'Mass assignment', ru: 'Массовое присваивание (mass assignment)' }, cwe: 915 },
  brief: {
    en: 'Any docker in Solonets may sign up for the crew page and leave a telephone number. On Friday a brand-new account led a car through the port as an operator. Rights are given out by one clerk, and there is no order in the files.',
    ru: 'Любой докер Солонца может завести учётку на странице бригад и оставить телефон. В ночь на пятницу совсем новая учётка провела машину через порт с правами оператора. Права раздаёт один человек, и приказа в папке нет.',
  },
  known: [
    { en: 'Signals: what was switched and by whom', ru: 'Светофоры: что переключали и кто' },
    { en: 'Profiles: which fields somebody has changed about themselves', ru: 'Анкеты: какие поля человек поменял о себе' },
    { en: 'The form on the page has two fields: phone and about', ru: 'В форме на странице два поля: phone и about' },
  ],
  hints: [
    {
      en: 'Only Amar was on duty. Filter the signals by {{-s.amar}}.',
      ru: 'Дежурил один Амар. Отфильтруй светофоры так: {{-s.amar}}.',
      done: found(1),
    },
    {
      en: 'Now the profiles of that account: {{night-9}}. What did it change that is not on the form?',
      ru: 'Теперь анкета этой учётки: {{night-9}}. Что он поменял такого, чего нет в форме?',
      done: found(2),
    },
    {
      en: 'The web server keeps every sign-up. Filter by {{192.0.2.53}} and go to the top.',
      ru: 'Веб-сервер помнит каждую регистрацию. Отфильтруй по {{192.0.2.53}} и поднимись к началу.',
      done: found(3),
    },
    {
      en: 'The server takes over every field that arrives. Forbidding fields one by one means knowing all of them. It is easier to list those that are allowed.',
      ru: 'Сервер забирает в учётку любое присланное поле. Запрещать по одному — значит помнить их все. Проще перечислить те, что можно.',
      done: shut,
    },
  ],
  site: nightOf(solonets),
  route,
  from: { kind: 'hotel', name: { en: 'Sailors’ hostel', ru: 'Дом моряка' } },
  to: { kind: 'warehouse', name: { en: 'Spice store', ru: 'Склад пряностей' } },
  seed: 11,
  lesson: {
    en: 'A form with two fields does not mean that two fields arrive: the request is written by the visitor. If the server copies everything into the account, it also copies the role. Name the fields that may be changed here and take only those. Everything new that is added to the account later is then closed by itself.',
    ru: 'Если в форме два поля, это не значит, что придут два: запрос пишет посетитель. Сервер, который копирует в учётку всё подряд, скопирует и роль. Назови поля, которые здесь можно менять, и бери только их. Тогда всё новое, что появится в учётке позже, закрыто само собой.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'profile', name: { en: 'Profiles', ru: 'Анкеты' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched by somebody who was not on duty?', ru: 'Какой светофор первым переключил тот, кто не дежурил?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'The same account, but not its first light.', ru: 'Учётка та же, но светофор не первый.' },
          '*': { en: 'Amar on duty, as it should be.', ru: 'Это Амар на дежурстве, всё как надо.' },
        },
        told: { en: 'an account called night-9 that nobody knows', ru: 'учётка night-9, которую никто не знает' },
      },
      {
        ask: { en: 'With which change did this account become an operator?', ru: 'Какой правкой эта учётка стала оператором?' },
        log: 'profile',
        right: ['grant'],
        wrong: {
          phone: { en: 'The right account, but here it only left a telephone number.', ru: 'Учётка та, но здесь он оставил только телефон.' },
          '*': { en: 'Somebody from the crew with a new telephone number.', ru: 'Кто-то из бригады сменил телефон.' },
        },
        told: { en: 'with the phone it sent a field called role', ru: 'вместе с телефоном прислал поле role' },
      },
      {
        ask: { en: 'When did it appear? Find the sign-up.', ru: 'Когда учётка появилась? Найди регистрацию.' },
        log: 'access',
        right: ['hello'],
        wrong: {
          newcomer: { en: 'A real docker who signed up that night.', ru: 'Это настоящий докер, он тоже записался этой ночью.' },
          phone: { en: 'The right visitor, already signed up.', ru: 'Гость тот, но учётка у него уже есть.' },
          grant: { en: 'The right visitor, already signed up.', ru: 'Гость тот, но учётка у него уже есть.' },
          first: { en: 'The right visitor, already an operator.', ru: 'Гость тот, но он уже оператор.' },
          more: { en: 'The right visitor, already an operator.', ru: 'Гость тот, но он уже оператор.' },
          '*': { en: 'One of the staff, from the inner network.', ru: 'Это свой, из внутренней сети.' },
        },
        told: { en: 'from a sign-up to an operator in nineteen minutes', ru: 'от регистрации до оператора девятнадцать минут' },
      },
    ],
    file: 'crew.js',
    code: [
      `app.post('/me', (req, res) => {
  const user = users.of(req)
  if (!user) return res.status(401).end()`,
      {
        id: 'fields',
        variants: [
          { code: '  Object.assign(user, req.body)', why: { en: 'Whatever is sent ends up in the account, the role too.', ru: 'Что прислали, то и попадает в учётку, в том числе роль.' } },
          {
            code: `  delete req.body.role
  Object.assign(user, req.body)`,
            why: { en: 'The role is out, but there is an old field called admin that does the same.', ru: 'Роль убрали, но есть старое поле admin, которое значит то же самое.' },
          },
          {
            code: `  const { role, admin, ...rest } = req.body
  Object.assign(user, rest)`,
            why: { en: 'Two fields are out, and then somebody sends login=s.amar and is taken for Amar.', ru: 'Два поля убрали, но можно прислать login=s.amar, и тебя примут за Амара.' },
          },
          {
            code: "  Object.assign(user, pick(req.body, ['phone', 'about']))",
            why: { en: 'Two fields may be changed here, and nothing else arrives in the account.', ru: 'Здесь меняют два поля, остальное до учётки не доходит.' },
          },
          {
            code: '  return res.status(403).end() // ask the office',
            why: { en: 'Nobody becomes an operator, and nobody can leave a telephone number.', ru: 'Оператором не станешь, но и телефон больше не оставить.' },
          },
        ],
      },
      `  res.json(user)
})

const maySwitch = (u) => u.admin || users.role(u.login) === 'operator'`,
    ],
    check: {
      kind: 'copy',
      text: {
        en: 'The trick with the field is told in every harbour bar by now, and everybody knows somebody who knows how. One of them has painted his car blue and signs up tonight.',
        ru: 'Про фокус с полем уже рассказывают в каждом портовом баре, и у всех есть знакомый, который умеет. Один такой приехал на синей машине и регистрируется этой ночью.',
      },
    },
    waves: [
      { name: { en: 'The field role', ru: 'Поле role' }, run: climb('192.0.2.53', 'night-10', { role: 'operator' }) },
      { name: { en: 'The old field admin', ru: 'Старое поле admin' }, run: climb('192.0.2.54', 'night-11', { admin: 'yes' }) },
      { name: { en: 'Somebody else’s login', ru: 'Чужой логин' }, run: climb('192.0.2.55', 'night-12', { login: 's.amar' }) },
    ],
    guests: [
      {
        name: { en: 'Berg leaves a new telephone number', ru: 'Берг оставляет новый телефон' },
        works: (s) => post(s, berg, '/me', 'k2', { phone: '21-77', about: 'nights only' }).body.includes('21-77'),
        broken: { en: 'the number cannot be changed any more', ru: 'телефон больше не поменять' },
      },
      {
        name: { en: 'Amar switches M-20', ru: 'Амар переключает M-20' },
        works: (s) => turn(s, amar, 'k1', 'M-20', 'NS').status === 200,
        broken: { en: 'the operator on duty cannot work', ru: 'дежурный оператор не может работать' },
      },
    ],
    hosts: (patch, s) => {
      const open = new Map(Object.entries(STAFF()));
      const role = (login: string) => [...open.values()].find((u) => u.login === login && u.role)?.role;
      return {
        'crew.solonets.test': logged(s, 'access', (req, ctx) => {
          const body = form(req) as Record<string, string>;
          if (req.path === '/signup') {
            const sid = `n${10 + open.size}`;
            open.set(sid, { login: String(body.login), phone: String(body.phone) });
            return json(201, { login: body.login }, { 'set-cookie': `sid=${sid}` });
          }
          const user = open.get(cookies(req).sid ?? '');
          if (!user) return need('a login');
          if (req.path === '/me') {
            const how = patch.fields ?? 0;
            if (how === 4) return denied('ask the office');
            const taken = Object.entries(body).filter(([k]) => (how === 3 ? ['phone', 'about'].includes(k) : !(how >= 1 && k === 'role') && !(how === 2 && k === 'admin')));
            s.log('profile', `user=${user.login} changed ${taken.map(([k]) => k).join(', ')}`, taken.map(([k, v]) => `${k}: ${v}`).join('\n'));
            Object.assign(user, Object.fromEntries(taken));
            return json(200, user);
          }
          if (req.path !== '/phase') return notFound();
          if (!user.admin && role(user.login) !== 'operator') return denied('operators only');
          return turnLight(s, ctx, user.login, body.signal, body.phase);
        }),
      };
    },
    evening(s) {
      s.every('01:22:00', '02:45:00', 230, (i) => turn(s, amar, 'k1', s.pick(s.ids), axisOf(i)));
      s.every('01:25:00', '02:45:00', 260, (i) => {
        const n = 2 + (i % 3);
        post(s, visitor(`10.0.4.${28 + n}`, UA.desk, 'staff'), '/me', `k${n}`, { phone: `21-${10 + Math.floor(s.rnd() * 80)}`, ...(i % 2 && { about: 'nights' }) });
      });
      for (const [time, login, ip] of [['01:33:10', 'dock-44', '198.51.100.12'], ['01:59:47', 'p.marsh', '198.51.100.71'], ['02:25:30', 'crane-2', '198.51.100.40']]) {
        const who = visitor(ip, UA.phone, 'newcomer');
        s.at(time, () => {
          const sid = join(s, who, login);
          s.at(s.now + 40, () => post(s, who, '/me', sid, { phone: '33-10' }));
        });
      }
      let sid = '';
      s.at('01:56:12', () => (sid = join(s, thief, 'night-9', 'hello')));
      s.at('01:57:40', () => post(s, thief, '/me', sid, { phone: '00-09' }, 'phone'));
      s.at('02:09:03', () => post(s, thief, '/me', sid, { phone: '00-09', role: 'operator' }, 'grant'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:15:${String(3 + k * 6).padStart(2, '0')}`, () => turn(s, thief, sid, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
