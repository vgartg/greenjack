import { zlatov } from '../cities/zlatov';
import { cookies, json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { axisOf, denied, form, found, need, nightOf, shut, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const HOST = 'office.zlatov.test';
const OFFICE = `http://${HOST}`;
const LOGINS: Record<string, { pass: string; operator?: boolean }> = {
  'n.window6': { pass: 'six-and-a-half', operator: true },
  'b.sorin': { pass: 'golden-hour-2', operator: true },
  'p.lamp': { pass: 'wick&wax' },
  'i.orlov': { pass: 'badge-0417' },
};
/** A letter of last week that nobody has used, still in a mailbox that leaks. */
const STALE = 'r40aa';

const nina = visitor('10.0.4.26', UA.desk, 'nina');
const sorin = visitor('10.0.4.27', UA.desk, 'staff');
const thief = visitor('192.0.2.35', UA.curl, 'thief');

const route = ['S2', 'M-27', 'M-26', 'M-20', 'M-19', 'M-13', 'M-07', 'W1'];
const post = (s: Stage, who: Visitor, path: string, body: Record<string, string>, headers: Record<string, string> = {}, tag?: string) =>
  s.send(who, 'POST', `${OFFICE}${path}`, { headers, body: new URLSearchParams(body).toString(), tag });
const enter = (s: Stage, who: Visitor, login: string, pass: string, tag?: string) => post(s, who, '/login', { login, pass }, {}, tag).headers['set-cookie'] ?? '';
const turn = (s: Stage, who: Visitor, cookie: string, id: string, phase: string, tag?: string) => post(s, who, '/phase', { signal: id, phase }, { cookie }, tag);

/** The link in the letter that this request brought about. */
const linkIn = (s: Stage) => new URL([...s.rows].reverse().find((r) => r.log === 'mail')?.text.match(/http\S+/)?.[0] ?? 'http://none.test/');
const withToken = (s: Stage, who: Visitor, login: string, token: string, tag?: string) => {
  if (post(s, who, '/reset', { token, pass: 'mine-now' }, {}, tag).status !== 200) return '';
  return enter(s, who, login, 'mine-now', tag);
};
const raid = (s: Stage, who: Visitor, cookie: string) =>
  cookie && turn(s, who, cookie, route[1], 'EW').status === 200 ? (id: string, axis: string) => void turn(s, who, cookie, id, axis) : false;

/** Orders a letter for Nina with a foreign address in it. She clicks, and the token goes there. */
const bait = (ip: string, ...hosts: string[]) => (s: Stage) => {
  const who = { ...thief, ip };
  for (const host of hosts) {
    if (post(s, who, '/forgot', { login: 'n.window6' }, { 'x-forwarded-host': host }).status !== 200) continue;
    const link = linkIn(s);
    if (link.hostname === HOST) continue;
    s.now += 240;
    return raid(s, who, withToken(s, who, 'n.window6', link.searchParams.get('t') ?? ''));
  }
  return false;
};

export const letterhead: Mission = {
  id: 'letterhead',
  title: { en: 'A letter with a wrong address', ru: 'Письмо не с тем адресом' },
  weakness: { name: { en: 'Password reset link built from a request header', ru: 'Ссылка для сброса пароля собрана из заголовка запроса' }, cwe: 640 },
  brief: {
    en: 'The cashier of window six also looks after the lights around the bank, on weekends. On Saturday at a quarter past two she switched seven of them, says the journal. The cashier says she had just got a letter about her password, had pressed the link, seen an error and gone to sleep.',
    ru: 'Кассир шестого окошка по выходным присматривает ещё и за светофорами у банка. В ночь на субботу, в четверть третьего, она, по журналу, переключила шесть из них. Сама она говорит, что получила письмо о пароле, нажала на ссылку, увидела ошибку и легла спать.',
  },
  known: [
    { en: 'Mail: which letters the office has sent, with the links in them', ru: 'Почта: какие письма отправляла контора и какие в них ссылки' },
    { en: 'Web server: every request, with the host its sender named', ru: 'Веб-сервер: все запросы и хост, который назвал отправитель' },
    { en: 'The real address of the office is office.zlatov.test', ru: 'Настоящий адрес конторы — office.zlatov.test' },
  ],
  hints: [
    {
      en: 'Hide the letters with the right address: {{-//office.zlatov.test/}}',
      ru: 'Спрячь письма с верным адресом: {{-//office.zlatov.test/}}',
      done: found(1),
    },
    {
      en: 'Somebody ordered this letter, and it was not the cashier. Filter by {{/forgot}} and look at the host.',
      ru: 'Кто-то это письмо заказал, и не кассир. Отфильтруй по {{/forgot}} и посмотри на хост.',
      done: found(2),
    },
    {
      en: 'In the signals the name is right, so look at the time. She works until two: {{by n.window6 02:}}',
      ru: 'Имя в журнале светофоров верное, поэтому смотри на время. Она работает до двух: {{by n.window6 02:}}',
      done: found(3),
    },
    {
      en: 'The address in the letter must not depend on the request at all. And one more letter is still lying about: a link for a new password should not live for weeks.',
      ru: 'Адрес в письме вообще не должен зависеть от запроса. И ещё одно письмо до сих пор где-то лежит: ссылка на новый пароль не должна жить неделями.',
      done: shut,
    },
  ],
  site: nightOf(zlatov),
  route,
  from: { kind: 'museum', name: { en: 'Mint museum', ru: 'Музей монетного двора' } },
  to: { kind: 'bank', name: { en: 'Window six', ru: 'Шестое окошко' } },
  seed: 11,
  lesson: {
    en: 'The Host header and its relatives are written by whoever sends the request. If the link in a letter is built from them, a stranger decides where the secret in it goes, and the letter itself is perfectly genuine. Take the address from the settings. And let such links live for half an hour and work once: an old letter in somebody’s mailbox is a spare key.',
    ru: 'Заголовок Host и его родню пишет тот, кто шлёт запрос. Если ссылку в письме собирают из них, посторонний решает, куда уйдёт секрет, а само письмо при этом совершенно настоящее. Адрес бери из настроек. И пусть такие ссылки живут полчаса и срабатывают один раз: старое письмо в чужом ящике — это запасной ключ.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'mail', name: { en: 'Mail', ru: 'Почта' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
    ],
    questions: [
      {
        ask: { en: 'Which letter leads somewhere else?', ru: 'Какое письмо ведёт не туда?' },
        log: 'mail',
        right: ['bait'],
        wrong: { '*': { en: 'The link leads to the office, as it should.', ru: 'Ссылка ведёт в контору, как и положено.' } },
        told: { en: 'a genuine letter with a foreign link', ru: 'письмо настоящее, а ссылка чужая' },
      },
      {
        ask: { en: 'Which request ordered this letter?', ru: 'Каким запросом заказали это письмо?' },
        log: 'access',
        right: ['bait'],
        wrong: {
          forgot: { en: 'This one has really forgotten the password: the host is right.', ru: 'Этот пароль забыли по-настоящему: хост верный.' },
          used: { en: 'This comes later: the link has been pressed already.', ru: 'Это уже позже: на ссылку успели нажать.' },
          first: { en: 'This is the result. What began it?', ru: 'Это уже итог. А с чего началось?' },
          more: { en: 'This is the result. What began it?', ru: 'Это уже итог. А с чего началось?' },
          '*': { en: 'One of the staff at work.', ru: 'Это кто-то из своих за работой.' },
        },
        told: { en: 'the stranger named the host, and the office put it into the letter', ru: 'хост назвал посторонний, а контора вписала его в письмо' },
      },
      {
        ask: { en: 'Which was the first light switched in her name but not by her?', ru: 'Какой светофор первым переключили от её имени, но не она?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          nina: { en: 'This is still herself, before two.', ru: 'Это ещё она сама, до двух.' },
          more: { en: 'Not by her, right, but not the first one.', ru: 'Верно, не она, но это не первый.' },
          '*': { en: 'Sorin, who had the shift after her.', ru: 'Это Сорин, он сменил её в два.' },
        },
        told: { en: 'with a new password that she had never chosen', ru: 'с новым паролем, которого она не придумывала' },
      },
    ],
    file: 'forgot.js',
    code: [
      `app.post('/forgot', (req, res) => {
  const user = users.find(req.body.login)`,
      {
        id: 'link',
        variants: [
          { code: "  const host = req.get('x-forwarded-host') ?? req.host", why: { en: 'The sender of the request decides where the link leads.', ru: 'Куда ведёт ссылка, решает отправитель запроса.' } },
          {
            code: `  const host = req.get('x-forwarded-host') ?? req.host
  if (!host.startsWith('office.zlatov.test')) return res.status(400).end()`,
            why: { en: 'office.zlatov.test.parcel.test begins just like that and belongs to somebody else.', ru: 'office.zlatov.test.parcel.test начинается так же, а принадлежит другому.' },
          },
          {
            code: `  const host = req.get('x-forwarded-host') ?? req.host
  if (letters.lastHour(user) >= 1) return res.status(429).end()`,
            why: { en: 'One letter an hour. He needs exactly one.', ru: 'Одно письмо в час. Ему одного и достаточно.' },
          },
          { code: '  const host = config.publicHost', why: { en: 'The address comes from the settings, whatever the request says.', ru: 'Адрес берётся из настроек, что бы ни было в запросе.' } },
          { code: '  return res.status(410).end() // come to window 2', why: { en: 'No letters, no holes. And whoever forgets a password queues at window two.', ru: 'Нет писем, нет и дыры. А забывшие пароль стоят в очереди ко второму окошку.' } },
        ],
      },
      `  const token = random()`,
      {
        id: 'life',
        variants: [
          { code: '  tokens.set(token, { user })', why: { en: 'A link from last week still opens the account.', ru: 'Ссылка недельной давности всё ещё открывает учётку.' } },
          { code: '  tokens.set(token, { user, until: now() + minutes(30) })', why: { en: 'After half an hour the letter is only paper.', ru: 'Через полчаса письмо становится просто бумагой.' } },
          { code: '  tokens.set(token, { user, until: now() + seconds(30) })', why: { en: 'Old letters are worthless, and so are new ones: nobody reads that fast.', ru: 'Старые письма бесполезны, но и новые тоже: так быстро почту не читают.' } },
        ],
      },
      "  mail(user, `http://${host}/reset?t=${token}`)\n  res.end()\n})",
    ],
    check: {
      kind: 'copy',
      text: {
        en: 'The stranger has a day job and has gone back to it. But the recipe was sold on for three coins, and the buyer in the blue car also got an old letter thrown in.',
        ru: 'Взломщик вернулся на свою дневную работу. Но рецепт он продал за три монеты, а покупателю на синей машине дали в придачу чьё-то старое письмо.',
      },
    },
    waves: [
      { name: { en: 'A foreign host in the header', ru: 'Чужой хост в заголовке' }, run: bait('192.0.2.35', 'mail.parcel.test') },
      { name: { en: 'A host that begins like the office', ru: 'Хост, который начинается как контора' }, run: bait('192.0.2.36', 'office.zlatov.test.parcel.test') },
      {
        name: { en: 'An unused letter from last week', ru: 'Неиспользованное письмо недельной давности' },
        run: (s) => {
          const who = { ...thief, ip: '192.0.2.37' };
          return raid(s, who, withToken(s, who, 'b.sorin', STALE));
        },
      },
    ],
    guests: [
      {
        name: { en: 'Orlov has forgotten his password and reads the letter five minutes later', ru: 'Орлов забыл пароль и открывает письмо через пять минут' },
        works: (s) => {
          const orlov = visitor('10.0.4.29', UA.desk, 'staff');
          if (post(s, orlov, '/forgot', { login: 'i.orlov' }).status !== 200) return false;
          const link = linkIn(s);
          s.now += 300;
          return link.hostname === HOST && !!withToken(s, orlov, 'i.orlov', link.searchParams.get('t') ?? '');
        },
        broken: { en: 'he cannot get a new password', ru: 'он не может получить новый пароль' },
      },
      {
        name: { en: 'The cashier switches M-20', ru: 'Кассир переключает M-20' },
        works: (s) => turn(s, nina, enter(s, nina, 'n.window6', LOGINS['n.window6'].pass), 'M-20', 'NS').status === 200,
        broken: { en: 'the cashier cannot work', ru: 'кассир не может работать' },
      },
    ],
    hosts: (patch, s) => {
      const pass = new Map(Object.entries(LOGINS).map(([k, v]) => [k, v.pass]));
      const open = new Map<string, string>();
      const life = [Infinity, 1800, 30][patch.life ?? 0];
      const tokens = new Map([[STALE, { login: 'b.sorin', from: s.now - 7 * 86400 }]]);
      const sent = new Map<string, number>();
      let n = 0;
      return {
        [HOST]: logged(
          s,
          'access',
          (req, ctx) => {
            const body = form(req) as Record<string, string>;
            if (req.path === '/forgot') {
              const how = patch.link ?? 0;
              const asked = req.headers['x-forwarded-host'] ?? HOST;
              if (how === 4) return json(410, { error: 'come to window 2' });
              if (how === 1 && !asked.startsWith(HOST)) return json(400, { error: 'bad host' });
              if (how === 2 && s.now - (sent.get(body.login) ?? -Infinity) < 3600) return json(429, { error: 'one letter an hour' });
              if (!pass.has(body.login)) return json(200, { ok: true });
              const token = `r${(0x51c3 + 9973 * ++n).toString(16)}`;
              tokens.set(token, { login: body.login, from: s.now });
              sent.set(body.login, s.now);
              s.log('mail', `to=${body.login} http://${how === 3 ? HOST : asked}/reset?t=${token}`, 'Somebody has asked for a new password for you. Was it you? Press the link.');
              return json(200, { ok: true });
            }
            if (req.path === '/reset') {
              const t = tokens.get(body.token);
              if (!t || s.now - t.from > life) return denied('the link is too old');
              tokens.delete(body.token);
              pass.set(t.login, body.pass);
              return json(200, { ok: true });
            }
            if (req.path === '/login') {
              if (!pass.has(body.login) || pass.get(body.login) !== body.pass) return json(401, { error: 'wrong password' });
              const sid = `z${10 + open.size}`;
              open.set(sid, body.login);
              return text(200, 'welcome', { 'set-cookie': `sid=${sid}` });
            }
            const who = open.get(cookies(req).sid ?? '');
            if (!who) return need('a login');
            if (req.path !== '/phase') return notFound();
            if (!LOGINS[who].operator) return denied('operators only');
            return turnLight(s, ctx, who, body.signal, body.phase);
          },
          (req) => `host=${req.headers['x-forwarded-host'] ?? HOST} `,
        ),
      };
    },
    evening(s) {
      let [hers, his, stolen] = ['', '', ''];
      s.at('01:20:12', () => (hers = enter(s, nina, 'n.window6', LOGINS['n.window6'].pass, 'nina')));
      s.every('01:22:00', '01:57:00', 200, (i) => turn(s, nina, hers, s.pick(s.ids), axisOf(i), 'nina'));
      s.at('01:58:31', () => (his = enter(s, sorin, 'b.sorin', LOGINS['b.sorin'].pass)));
      s.every('02:00:00', '02:45:00', 170, (i) => turn(s, sorin, his, s.pick(s.ids), axisOf(i)));
      // People who forget.
      const forgetful: [string, string, string][] = [['01:26:40', 'p.lamp', '10.0.4.31'], ['01:41:08', 'i.orlov', '10.0.4.29'], ['02:03:55', 'p.lamp', '10.0.4.31'], ['02:24:17', 'i.orlov', '10.0.4.29'], ['02:38:02', 'p.lamp', '10.0.4.31']];
      for (const [time, login, ip] of forgetful) {
        const who = visitor(ip, UA.desk, 'forgot');
        s.at(time, () => {
          post(s, who, '/forgot', { login });
          const token = linkIn(s).searchParams.get('t') ?? '';
          s.at(s.now + 75, () => post(s, who, '/reset', { token, pass: 'new-one' }));
          s.at(s.now + 92, () => enter(s, who, login, 'new-one'));
        });
      }
      s.every('01:23:00', '02:44:00', 130, () => s.send(visitor(`10.0.4.${30 + Math.floor(s.rnd() * 9)}`, UA.desk, 'staff'), 'GET', `${OFFICE}/news`));
      s.at('02:05:20', () => {
        post(s, thief, '/forgot', { login: 'n.window6' }, { 'x-forwarded-host': 'mail.parcel.test' }, 'bait');
        const token = linkIn(s).searchParams.get('t') ?? '';
        s.at('02:09:41', () => (stolen = withToken(s, thief, 'n.window6', token, 'used')));
      });
      route.slice(1, -1).forEach((id, k) => s.at(`02:15:${String(4 + k * 6).padStart(2, '0')}`, () => turn(s, thief, stolen, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
