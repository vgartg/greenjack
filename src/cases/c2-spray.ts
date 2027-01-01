import { solonets } from '../cities/solonets';
import { json, notFound, text } from '../net/http';
import { cookies } from '../net/http';
import type { Mission } from '../missions/types';
import { axisOf, denied, form, found, need, nightOf, shut, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const PORT = 'http://port.solonets.test';
const USERS: Record<string, { pass: string; operator?: boolean; otp: string }> = {
  'a.berg': { pass: 'tea&salt-91', otp: '204118' },
  'j.korn': { pass: 'Kite_over_pier', otp: '663102' },
  kiosk: { pass: 'lobby-2024', otp: '-' },
  'm.vale': { pass: 'harbour2026', operator: true, otp: '731904' },
  'o.reef': { pass: 'nine-gulls', otp: '118340' },
  's.amar': { pass: 'boat.boat.fish', operator: true, otp: '590027' },
  't.lind': { pass: 'quiet-tide-3', otp: '447215' },
};

const kiosk = visitor('10.0.7.9', 'lobby-kiosk/1.0', 'kiosk');
const vale = visitor('10.0.4.21', UA.desk, 'vale');
const stranger = (n: number, tag = 'spray'): Visitor => visitor(`192.0.2.${n}`, 'okhttp/3.12.1', tag);

const route = ['W3', 'M-22', 'M-23', 'M-16', 'M-17', 'M-18', 'M-11', 'M-12', 'M-05', 'M-06', 'N5'];

/** Signs in and returns the cookie, or null. */
function enter(s: Stage, who: Visitor, user: string, pass: string, code = '', tag = who.tag): string | null {
  const body = new URLSearchParams({ user, pass, ...(code && { code }) }).toString();
  const res = s.send(who, 'POST', `${PORT}/login`, { body, tag });
  return res.status === 200 ? res.headers['set-cookie'] : null;
}
const turn = (s: Stage, who: Visitor, cookie: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'POST', `${PORT}/phase`, { headers: { cookie }, body: `signal=${id}&phase=${phase}`, tag });

/** One popular password, one try for each account, every try from a new address. */
function spray(s: Stage, pause: number, from: number) {
  let n = from;
  for (const user of Object.keys(USERS)) {
    const who = stranger(n++);
    const cookie = enter(s, who, user, 'harbour2026');
    if (cookie) {
      // Not every account may touch the lights.
      if (turn(s, who, cookie, 'M-01', 'NS').status === 200) return (id: string, axis: string) => void turn(s, who, cookie, id, axis);
    }
    s.now += pause;
  }
  return false;
}

export const sprayed: Mission = {
  id: 'spray',
  title: { en: 'One try each', ru: 'По одной попытке' },
  weakness: { name: { en: 'A password alone is enough (password spraying)', ru: 'Хватает одного пароля (распыление паролей)' }, cwe: 308 },
  brief: {
    en: 'Operator Vale went home at two. At twenty past two her account led a car through the port. Nobody has guessed her password a thousand times: the alarm for that stayed silent.',
    ru: 'Оператор Вейл ушла домой в два. В двадцать минут третьего под её учёткой через порт провели машину. Никто не подбирал её пароль тысячу раз: сигнализация на такой случай молчала.',
  },
  known: [
    { en: 'Logins: who tried to sign in and whether it worked', ru: 'Входы: кто пытался войти и что вышло' },
    { en: 'Signals: what was switched and by whom', ru: 'Светофоры: что переключали и кто' },
    { en: 'Staff sign in from 10.0.x.x, some also from home', ru: 'Свои входят с 10.0.x.x, некоторые ещё и из дома' },
  ],
  hints: [
    {
      en: 'Take away what you can explain: {{fail -kiosk}}. Look at what the rest have in common: a new address and a new name each time, at an even pace.',
      ru: 'Убери то, что понятно: {{fail -kiosk}}. Посмотри, что общего у оставшихся: каждый раз новый адрес и новое имя, и ровный шаг по времени.',
      done: found(1),
    },
    {
      en: 'He went through the accounts in alphabetical order. Where the pace goes on but the line says ok, the password has fitted: {{192.0.2.}}',
      ru: 'Он шёл по учёткам по алфавиту. Там, где шаг тот же, а в строке стоит ok, пароль подошёл: {{192.0.2.}}',
      done: found(2),
    },
    {
      en: 'Vale herself switched lights until two. Filter by {{by m.vale}} and look for the gap.',
      ru: 'До двух светофоры переключала сама Вейл. Оставь {{by m.vale}} и найди разрыв во времени.',
      done: found(3),
    },
    {
      en: 'Every account sees one failure and every address makes one, so counting failures finds nothing. What does the stranger not have, even with the right password?',
      ru: 'На каждую учётку приходится одна ошибка, и на каждый адрес тоже, поэтому счётчики ошибок тут слепы. Чего нет у чужого, даже если пароль верный?',
      done: shut,
    },
  ],
  site: nightOf(solonets),
  route,
  from: { kind: 'depot', name: { en: 'Boat yard', ru: 'Верфь' } },
  to: { kind: 'museum', name: { en: 'Archive', ru: 'Архив' } },
  seed: 1,
  lesson: {
    en: 'Trying many passwords on one account is loud. Trying one popular password on many accounts is called spraying, and counters per account or per address do not see it. A second factor stops it: a guessed password is then only half of the key. Passwords from public lists are best refused when they are set.',
    ru: 'Подбирать много паролей к одной учётке шумно. Пробовать один популярный пароль на многих учётках называется «распыление», и счётчики по учётке или по адресу его не видят. Помогает второй фактор: угаданный пароль становится лишь половиной ключа. А пароли из известных списков лучше не принимать сразу, когда их задают.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'auth', name: { en: 'Logins', ru: 'Входы' } },
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Somebody was trying out accounts. Which was the first try?', ru: 'Кто-то перебирал учётки. Какая попытка была первой?' },
        log: 'auth',
        right: ['spray-0'],
        wrong: {
          kiosk: {
            en: 'The screen in the lobby: one name, one inner address, every two minutes all evening. Somebody changed its password and forgot the screen.',
            ru: 'Это экран в холле: одно имя, внутренний адрес, раз в две минуты весь вечер. Ему сменили пароль, а экран забыли.',
          },
          slip: { en: 'A slip, and right after it the same person gets in from the same address.', ru: 'Опечатка: сразу после неё тот же человек входит с того же адреса.' },
          spray: { en: 'That is him, but he began earlier.', ru: 'Это он, но начал он раньше.' },
          '*': { en: 'This login worked, and it is one of the staff.', ru: 'Этот вход удался, и это кто-то из своих.' },
          hit: { en: 'Here it has already worked. Where did he begin?', ru: 'Тут у него уже получилось. А с чего он начал?' },
        },
        told: { en: 'one try for each account, each from a new address', ru: 'по одной попытке на учётку, каждая с нового адреса' },
      },
      {
        ask: { en: 'Where did the password fit?', ru: 'В какой строке пароль подошёл?' },
        log: 'auth',
        right: ['hit'],
        wrong: {
          vale: { en: 'This is Vale herself: her desk, the start of her shift.', ru: 'Это сама Вейл: её рабочее место, начало смены.' },
          home: { en: 'Amar signs in from home every night, always from this address.', ru: 'Амар каждую ночь входит из дома, и всегда с этого адреса.' },
          spray: { en: 'Here he was turned away.', ru: 'Здесь ему отказали.' },
          'spray-0': { en: 'Here he was turned away.', ru: 'Здесь ему отказали.' },
          '*': { en: 'One of the staff, from the inner network.', ru: 'Это свой, из внутренней сети.' },
        },
        told: { en: 'the popular password was the one of m.vale', ru: 'популярный пароль оказался у m.vale' },
      },
      {
        ask: { en: 'Which light was the first that this stranger switched as Vale?', ru: 'Какой светофор чужой первым переключил под именем Вейл?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          vale: { en: 'This is still Vale, her shift ended at two.', ru: 'Это ещё сама Вейл, её смена до двух.' },
          more: { en: 'The stranger, but not his first light.', ru: 'Это чужой, но светофор у него уже не первый.' },
          home: { en: 'That is Amar, on duty tonight.', ru: 'Это Амар, он сегодня дежурит.' },
        },
        told: { en: 'twelve minutes later the lights obeyed him', ru: 'через двенадцать минут его слушались светофоры' },
      },
    ],
    file: 'login.js',
    code: [
      `app.post('/login', (req, res) => {
  const { name, pass, code } = req.body
  const user = users[name]`,
      {
        id: 'guard',
        variants: [
          { code: '// no limits so far', why: { en: 'A right password opens everything.', ru: 'Верный пароль открывает всё.' } },
          {
            code: 'if (fails.from(req.ip) >= 5) return res.status(429).end()',
            why: { en: 'He makes one mistake per address. The counter never gets to two.', ru: 'Он ошибается один раз с каждого адреса. Счётчик не доходит даже до двух.' },
          },
          {
            code: 'if (fails.of(name) >= 5) return res.status(423).end()',
            why: {
              en: 'Each account sees one mistake, so nothing locks. But now anybody can lock Vale out by failing five times in her name.',
              ru: 'На учётку приходится одна ошибка, и ничего не запирается. Зато теперь любой может запереть Вейл, пять раз ошибившись от её имени.',
            },
          },
          {
            code: `if (user?.operator && !otp.valid(user, code))
    return res.status(401).end()`,
            why: { en: 'The password still fits, but the code is on Vale’s phone.', ru: 'Пароль по-прежнему подходит, но код лежит в телефоне у Вейл.' },
          },
        ],
      },
      `  if (!user || !verify(pass, user.hash)) return fail(req, res)
  res.cookie('sid', open(user)).end()
})`,
    ],
    check: {
      kind: 'copy',
      text: {
        en: 'The story was in the paper, with the word “harbour”. By noon somebody had written a script and posted it on a forum. Another car will try it tonight.',
        ru: 'История попала в газету вместе со словом «гавань». К обеду кто-то написал скрипт и выложил на форум. Этой ночью его опробует уже другая машина.',
      },
    },
    waves: [
      { name: { en: 'The same again', ru: 'То же самое ещё раз' }, run: (s) => spray(s, 20, 11) },
      { name: { en: 'One try an hour', ru: 'По одной попытке в час' }, run: (s) => spray(s, 3600, 120) },
    ],
    guests: [
      {
        name: { en: 'Vale starts her shift', ru: 'Вейл заступает на смену' },
        works: (s) => !!enter(s, vale, 'm.vale', USERS['m.vale'].pass, USERS['m.vale'].otp),
        broken: { en: 'she cannot get in', ru: 'она не может войти' },
      },
      {
        name: { en: 'Vale signs in after a stranger has failed in her name', ru: 'Вейл входит после того, как от её имени ошибался чужой' },
        works: (s) => {
          for (let i = 0; i < 8; i++) enter(s, stranger(200), 'm.vale', `guess${i}`);
          return !!enter(s, vale, 'm.vale', USERS['m.vale'].pass, USERS['m.vale'].otp);
        },
        broken: { en: 'her account is locked because of somebody else', ru: 'её учётка заперта из-за чужих ошибок' },
      },
      {
        name: { en: 'Berg gets in after two slips', ru: 'Берг входит после двух опечаток' },
        works: (s) => {
          const berg = visitor('10.0.4.30', UA.desk, 'slip');
          enter(s, berg, 'a.berg', 'tea&salt-19');
          enter(s, berg, 'a.berg', 'tea&slat-91');
          return !!enter(s, berg, 'a.berg', USERS['a.berg'].pass, USERS['a.berg'].otp);
        },
        broken: { en: 'two slips are enough to be shut out', ru: 'двух опечаток хватило, чтобы остаться за дверью' },
      },
    ],
    hosts: (patch, s) => {
      const fails = new Map<string, number>();
      const open = new Map<string, string>();
      const miss = (key: string) => fails.set(key, (fails.get(key) ?? 0) + 1);
      return {
        'port.solonets.test': logged(s, 'access', (req, ctx) => {
          const body = form(req);
          if (req.path === '/login' && req.method === 'POST') {
            const name = String(body.user ?? '');
            const user = Object.hasOwn(USERS, name) ? USERS[name] : null;
            const refuse = (status: number, why: string) => {
              s.log('auth', `fail user=${name} ${req.ip}`, `${why}\n${req.ua}`);
              return json(status, { error: why });
            };
            if (patch.guard === 1 && (fails.get(req.ip) ?? 0) >= 5) return refuse(429, 'too many tries');
            if (patch.guard === 2 && (fails.get(name) ?? 0) >= 5) return refuse(423, 'account locked');
            if (!user || user.pass !== body.pass) {
              miss(req.ip);
              miss(name);
              return refuse(401, 'wrong password');
            }
            if (patch.guard === 3 && user.operator && body.code !== user.otp) return refuse(401, 'wrong code');
            s.log('auth', `ok user=${name} ${req.ip}`, req.ua);
            const sid = `s${100 + open.size}`;
            open.set(sid, name);
            return text(200, 'welcome', { 'set-cookie': `sid=${sid}` });
          }
          const name = open.get(cookies(req).sid ?? '');
          if (!name) return need('a login');
          if (req.path !== '/phase') return notFound();
          if (!USERS[name].operator) return denied('operators only');
          return turnLight(s, ctx, name, body.signal, body.phase);
        }),
      };
    },
    evening(s) {
      s.every('01:20:00', '02:45:00', 120, () => enter(s, kiosk, 'kiosk', 'lobby-2023'), 4);
      const slips: [string, string, string][] = [['01:22:10', 'a.berg', '10.0.4.30'], ['01:37:41', 'o.reef', '10.0.4.33'], ['02:16:05', 't.lind', '10.0.4.38']];
      for (const [time, user, ip] of slips) {
        const who = visitor(ip, UA.desk, 'slip');
        s.at(time, () => enter(s, who, user, 'oops'));
        s.at(`${time.slice(0, 6)}${Number(time.slice(6)) + 14}`, () => enter(s, who, user, USERS[user].pass));
      }
      let hers = '';
      s.at('01:20:31', () => (hers = enter(s, vale, 'm.vale', USERS['m.vale'].pass)!));
      s.every('01:24:00', '01:58:00', 260, (i) => turn(s, vale, hers, s.pick(s.ids), axisOf(i)));
      const amar = visitor('198.51.100.63', UA.desk, 'home');
      let his = '';
      s.at('01:57:20', () => (his = enter(s, amar, 's.amar', USERS['s.amar'].pass)!));
      s.every('02:01:00', '02:40:00', 250, (i) => turn(s, amar, his, s.pick(s.ids), axisOf(i)));
      Object.keys(USERS).forEach((user, i) => {
        s.at(`02:0${6 + Math.floor((i * 20) / 60)}:${String((i * 20) % 60).padStart(2, '0')}`, () => {
          const cookie = enter(s, stranger(11 + i), user, 'harbour2026', '', user === 'm.vale' ? 'hit' : i ? 'spray' : 'spray-0');
          if (!cookie) return;
          route.slice(1, -1).forEach((id, k) =>
            s.at(`02:19:${String(4 + k * 5).padStart(2, '0')}`, () => turn(s, stranger(11 + i), cookie, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')),
          );
        });
      });
    },
  },
};
