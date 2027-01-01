import { zarnitsa } from '../cities/zarnitsa';
import { json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, denied, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const GATE = 'http://gate.zarnitsa.test';
const KEY = 'zarnitsa-night-key';

const pack = (x: object) => btoa(JSON.stringify(x)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const open = (part = '') => {
  try {
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>;
  } catch {
    return {};
  }
};
/** Stands in for the real thing: it depends on every letter and on the key. */
const seal = (text: string) => {
  let [a, b] = [0x811c9dc5, 0x1b873593];
  for (const c of KEY + text) [a, b] = [Math.imul(a ^ c.charCodeAt(0), 16777619), Math.imul(b + c.charCodeAt(0), 1540483477) ^ (b >>> 13)];
  return [a, b].map((x) => (x >>> 0).toString(36)).join('');
};
const body = (alg: string, sub: string, role: string, iat = 0) => `${pack({ alg })}.${pack({ sub, role, iat })}`;
const issue = (sub: string, role: string, iat = 0) => {
  const b = body('HS256', sub, role, iat);
  return `${b}.${seal(b)}`;
};

const porter = visitor('10.0.8.3', UA.desk, 'porter');
const desk = visitor('10.0.4.17', UA.desk, 'desk');
const thief = visitor('192.0.2.66', UA.curl, 'thief');

const route = ['S2', 'M-27', 'M-26', 'M-20', 'M-14', 'M-13', 'M-07', 'W1'];
const turn = (s: Stage, who: Visitor, token: string, id: string, phase: string, tag?: string) =>
  s.send(who, 'POST', `${GATE}/phase`, { headers: auth(token), body: JSON.stringify({ signal: id, phase }), tag });
const raid = (who: Visitor, ...tokens: string[]) => (s: Stage) => {
  const token = tokens.find((x) => turn(s, who, x, route[1], 'EW').status === 200);
  return token ? (id: string, axis: string) => void turn(s, who, token, id, axis) : false;
};

/** The seal of a real guest pass under somebody else's name. */
const reused = `${body('HS256', 'porter', 'operator')}.${seal(body('HS256', 'guest-31', 'guest'))}`;
const unsigned = `${body('none', 'porter', 'operator')}.`;

export const nightpass: Mission = {
  id: 'nightpass',
  title: { en: 'Nobody looked at the seal', ru: 'На печать не посмотрели' },
  weakness: { name: { en: 'The signature of a token is not verified', ru: 'Подпись токена не проверяют' }, cwe: 347 },
  brief: {
    en: 'The porter of the Grand Hotel has a pass that opens one thing, the gate of the yard. On Saturday somebody with the porter’s name on the pass switched the lights of half the town. The pass office has never issued such a pass.',
    ru: 'У портье «Гранд-отеля» есть пропуск, который открывает одно: ворота во двор. В ночь на субботу кто-то с пропуском на имя портье переключил светофоры в половине города. Бюро таких пропусков не выдавало.',
  },
  known: [
    { en: 'Passes: whose pass was shown and what was written on it', ru: 'Пропуска: чей пропуск показали и что в нём написано' },
    { en: 'Signals: what was switched and by whom', ru: 'Светофоры: что переключали и кто' },
    { en: 'A pass is a JWT: a header, the contents and a signature, parted by dots', ru: 'Пропуск — это JWT: заголовок, содержимое и подпись через точку' },
  ],
  hints: [
    {
      en: 'Filter by {{sub=porter}}. Night after night the same role, and then another one.',
      ru: 'Отфильтруй по {{sub=porter}}. Роль у портье всегда одна и та же, а потом вдруг другая.',
      done: found(1),
    },
    {
      en: 'The desk signs as desk. What is left after {{-desk}} should not be there at all.',
      ru: 'Диспетчерская подписывается desk. Того, что осталось после {{-desk}}, в журнале быть не должно.',
      done: found(2),
    },
    {
      en: 'He came from {{192.0.2.66}}. Before he changed a pass he needed a real one to look at.',
      ru: 'Он пришёл с {{192.0.2.66}}. Прежде чем переделать пропуск, надо было посмотреть на настоящий.',
      done: found(3),
    },
    {
      en: 'Anybody can read a JWT and write a new one. Only the signature tells them apart, and the kind of signature must be chosen by the server, never by the pass.',
      ru: 'Прочитать JWT и написать новый может каждый. Отличает их только подпись, а её вид должен выбирать сервер, а не сам пропуск.',
      done: shut,
    },
  ],
  site: nightOf(zarnitsa),
  route,
  from: { kind: 'bank', name: { en: 'Savings bank', ru: 'Сберкасса' } },
  to: { kind: 'warehouse', name: { en: 'Ice store', ru: 'Ледник' } },
  seed: 11,
  lesson: {
    en: 'To decode a token is to read it, not to check it. The contents of a JWT lie open and can be changed in any editor, so they mean nothing until the signature has been verified with the key of the server. The list of allowed algorithms belongs in the code: a token that says “none” about itself would otherwise be right.',
    ru: 'Раскодировать токен значит прочитать его, но ещё не проверить. Содержимое JWT лежит открыто и правится в любом редакторе, поэтому верить ему можно только после проверки подписи ключом сервера. Список допустимых алгоритмов задают в коде, иначе токен, который сам о себе пишет «none», окажется прав.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'passes', name: { en: 'Passes', ru: 'Пропуска' } },
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Show the first pass with something on it that the office never wrote.', ru: 'Покажи первый пропуск, в котором написано то, чего бюро не писало.' },
        log: 'passes',
        right: ['first', 'try'],
        wrong: {
          more: { en: 'That is such a pass, but not the first one.', ru: 'Пропуск тот самый, но показали его уже не в первый раз.' },
          porter: { en: 'The real one: role=porter, and it only opens the yard.', ru: 'Это настоящий: role=porter, он открывает только двор.' },
          desk: { en: 'The desk, with its own role.', ru: 'Диспетчерская со своей ролью.' },
          '*': { en: 'A guest pass, the office gives one to everybody who asks.', ru: 'Гостевой пропуск, бюро выдаёт такой каждому, кто попросит.' },
        },
        told: { en: 'the porter’s name with the role of an operator', ru: 'имя портье, а роль оператора' },
      },
      {
        ask: { en: 'Which light did this pass switch first?', ru: 'Какой светофор этим пропуском переключили первым?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'The same pass, but it had switched another one before.', ru: 'Пропуск тот же, но до этого им уже переключали.' },
          '*': { en: 'The desk at work.', ru: 'Это работает диспетчерская.' },
        },
        told: { en: 'the lights obeyed the word “operator” on it', ru: 'светофоры поверили слову operator' },
      },
      {
        ask: { en: 'Where did he get a real pass to copy? Find that request.', ru: 'Откуда у него настоящий пропуск для образца? Найди этот запрос.' },
        log: 'access',
        right: ['hello'],
        wrong: {
          guest: { en: 'A hotel guest who wanted into the library. Another address, and never seen again.', ru: 'Постоялец, которому нужно было в библиотеку. Адрес другой, больше он не появлялся.' },
          try: { en: 'By now the pass has been changed already.', ru: 'Здесь пропуск уже переделан.' },
          first: { en: 'By now the pass has been changed already.', ru: 'Здесь пропуск уже переделан.' },
          more: { en: 'By now the pass has been changed already.', ru: 'Здесь пропуск уже переделан.' },
          '*': { en: 'One of the staff, from the inner network.', ru: 'Это свой, из внутренней сети.' },
        },
        told: { en: 'he asked for a guest pass and rewrote it', ru: 'он взял гостевой пропуск и переписал его' },
      },
    ],
    file: 'gate.js',
    code: [
      `app.post('/phase', (req, res) => {
  const token = bearer(req)`,
      {
        id: 'verify',
        variants: [
          { code: '  const user = jwt.decode(token)', why: { en: 'decode only reads. Whatever is written there is believed.', ru: 'decode только читает. Что написано, тому и верят.' } },
          {
            code: `  if (!token.split('.')[2]) return res.status(401).end()
  const user = jwt.decode(token)`,
            why: { en: 'Now there has to be a signature, but nobody compares it with anything.', ru: 'Теперь подпись должна быть, но её ни с чем не сравнивают.' },
          },
          {
            code: `  const { alg } = jwt.header(token)
  const user = jwt.verify(token, KEY, { algorithms: [alg] })`,
            why: { en: 'The pass says itself how it is to be checked. With alg=none there is nothing to check.', ru: 'Пропуск сам говорит, как его проверять. При alg=none проверять нечего.' },
          },
          {
            code: "  const user = jwt.verify(token, KEY, { algorithms: ['HS256'] })",
            why: { en: 'Without the key of the server nobody can make a signature that fits.', ru: 'Без ключа сервера подходящую подпись не сделать.' },
          },
          {
            code: `  const user = jwt.verify(token, KEY, {
    algorithms: ['HS256'], maxAge: '5m' })`,
            why: { en: 'The signature is checked, but a shift lasts eight hours and the pass five minutes.', ru: 'Подпись проверяют, но смена длится восемь часов, а пропуск живёт пять минут.' },
          },
        ],
      },
      `  if (user?.role !== 'operator') return res.status(403).end()
  lights.set(req.body.signal, req.body.phase)
  res.end()
})`,
    ],
    check: {
      kind: 'bounty',
      text: {
        en: 'The town offers a crate of oranges to whoever gets a forged pass through the gate. Word has gone round the hotel bars, and the bar is full.',
        ru: 'Город обещает ящик апельсинов тому, кто пройдёт ворота с поддельным пропуском. Слух уже разошёлся по барам гостиниц, желающих хватает.',
      },
    },
    waves: [
      { name: { en: 'Another role under an old signature', ru: 'Другая роль под старой подписью' }, run: raid(thief, reused) },
      { name: { en: 'A pass that says alg=none', ru: 'Пропуск, в котором написано alg=none' }, run: raid({ ...thief, ip: '192.0.2.70' }, unsigned, `${unsigned}x`) },
      { name: { en: 'A signature out of thin air', ru: 'Подпись, взятая с потолка' }, run: raid({ ...thief, ip: '192.0.2.71' }, `${body('HS256', 'desk', 'operator')}.looksfine`) },
    ],
    guests: [
      {
        name: { en: 'The desk switches M-20 in the seventh hour of the shift', ru: 'Диспетчерская переключает M-20 на седьмом часу смены' },
        works: (s) => turn(s, desk, issue('desk', 'operator', s.now - 7 * 3600), 'M-20', 'NS').status === 200,
        broken: { en: 'the passes run out in the middle of the shift', ru: 'пропуска кончаются посреди смены' },
      },
      {
        name: { en: 'The porter opens the yard', ru: 'Портье открывает двор' },
        works: (s) => s.send(porter, 'POST', `${GATE}/yard`, { headers: auth(issue('porter', 'porter', s.now - 60)) }).status === 200,
        broken: { en: 'the porter stands before the gate', ru: 'портье стоит перед воротами' },
      },
    ],
    hosts: (patch, s) => ({
      'gate.zarnitsa.test': logged(s, 'access', (req, ctx) => {
        if (req.path === '/guest') return json(200, { pass: issue(`guest-${31 + Math.floor(s.now / 60) % 60}`, 'guest', s.now) });
        const token = tokenOf(req);
        const [head, content, mark = ''] = token.split('.');
        const { alg } = open(head);
        const user = open(content);
        if (!user.sub) return need('a pass');
        const real = mark === seal(`${head}.${content}`);
        const how = patch.verify ?? 0;
        const fine = how === 0 || (how === 1 && !!mark) || (how === 2 && (alg === 'none' || real)) || (how > 2 && alg === 'HS256' && real && (how === 3 || s.now - Number(user.iat) < 300));
        s.log('passes', `${fine ? 'pass' : 'stop'} sub=${user.sub} role=${user.role} ${req.ip}`, `alg=${alg}\n${token.slice(0, 64)}...`);
        if (!fine) return need('a valid pass');
        if (req.path === '/yard') return json(200, { gate: 'open' });
        if (req.path === '/library') return json(200, { shelf: 'open' });
        if (req.path !== '/phase') return notFound();
        if (user.role !== 'operator') return denied('operators only');
        const { signal, phase } = form(req);
        return turnLight(s, ctx, String(user.sub), signal, phase);
      }),
    }),
    evening(s) {
      const pass = issue('desk', 'operator', 1);
      s.every('01:25:00', '02:45:00', 200, (i) => turn(s, desk, pass, s.pick(s.ids), axisOf(i)));
      s.every('01:28:00', '02:45:00', 540, () => s.send(porter, 'POST', `${GATE}/yard`, { headers: auth(issue('porter', 'porter', 1)) }));
      s.every('01:26:00', '02:44:00', 420, (i) => {
        const who = visitor(`198.51.100.${20 + i * 7}`, UA.phone, 'guest');
        const { pass: mine } = JSON.parse(s.send(who, 'GET', `${GATE}/guest`).body);
        s.at(s.now + 20, () => s.send(who, 'GET', `${GATE}/library`, { headers: auth(mine) }));
      });
      s.at('01:49:37', () => s.send(thief, 'GET', `${GATE}/guest`, { tag: 'hello' }));
      route.slice(1, -1).forEach((id, k) => s.at(`02:15:${String(5 + k * 6).padStart(2, '0')}`, () => turn(s, thief, reused, id, k % 2 ? 'NS' : 'EW', k ? 'more' : 'first')));
    },
  },
};
