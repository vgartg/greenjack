import { veresk } from '../cities/veresk';
import { json, notFound } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, denied, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged } from './stage';
import type { Case, Visitor } from './types';

const API = 'http://api.veresk.test/v1';
const USERS: Record<string, { name: string; role: string; signals: string[] }> = {
  'desk-7': { name: 'desk', role: 'operator', signals: [] },
  'roadworks-31': { name: 'roadworks-31', role: 'contractor', signals: ['M-31'] },
  'roadworks-08': { name: 'roadworks-08', role: 'contractor', signals: ['M-08'] },
  'tram-board': { name: 'tram-board', role: 'viewer', signals: [] },
};

const desk = visitor('10.0.4.17', UA.desk, 'desk');
const crew = visitor('198.51.100.24', 'RoadCrew/3.4 (tablet)', 'crew');
const thief = visitor('192.0.2.140', UA.curl, 'thief');
const scanner = visitor('203.0.113.77', UA.scan, 'scan');

const route = ['S6', 'M-35', 'M-28', 'M-21', 'M-20', 'M-19', 'M-18', 'M-11', 'M-04', 'N3'];
const put = (id: string, phase: string, token: string, tag?: string) =>
  ['PUT', `${API}/signals/${id}`, { headers: auth(token), body: JSON.stringify({ phase }), tag }] as const;

const attack = (who: Visitor, token: string): Case['waves'][number]['run'] => (s) => (id, axis) => void s.send(who, ...put(id, axis, token));

export const loud: Mission = {
  id: 'loud',
  title: { en: 'Loud and quiet', ru: 'Громкий и тихий' },
  weakness: { name: { en: 'Broken object level authorization (IDOR)', ru: 'Нет проверки доступа к объекту (IDOR)' }, cwe: 639 },
  brief: {
    en: 'At a quarter past two an orange car crossed Veresk without a single red light. The crew that digs at M-31 may switch one light, its own. The log says it has switched eight others, and the crew swears it was asleep.',
    ru: 'В четверть третьего оранжевая машина пересекла Вереск, ни разу не встав на красный. Бригаде, которая копает у M-31, разрешён один светофор, её собственный. По журналу она переключила ещё восемь, но бригада клянётся, что спала.',
  },
  known: [
    { en: 'Signals: which light was switched and under whose key', ru: 'Светофоры: что переключали и под чьим ключом' },
    { en: 'Web server: every request with address, answer and size', ru: 'Веб-сервер: каждый запрос с адресом, кодом ответа и размером' },
    { en: 'The desk works from 10.0.4.17 and may switch everything', ru: 'Диспетчерская работает с 10.0.4.17, и ей можно всё' },
  ],
  hints: [
    {
      en: 'Filter the signal log by {{by roadworks-31 -M-31}}: what is left are lights that are not theirs.',
      ru: 'Отфильтруй журнал светофоров так: {{by roadworks-31 -M-31}}. Останутся только чужие для бригады светофоры.',
      done: found(1),
    },
    {
      en: 'The same second in the log of the web server. The scanner makes a lot of noise, but look at the answers: a break-in ends in {{200}}, not in 401.',
      ru: 'Найди ту же секунду в журнале веб-сервера. Сканер шумит громче всех, но смотри на ответы: взлом кончается на {{200}}, а не на 401.',
      done: found(2),
    },
    {
      en: 'Now filter by {{192.0.2.140}} alone and read from the top.',
      ru: 'Теперь оставь только {{192.0.2.140}} и читай с самого верха.',
      done: found(3),
    },
    {
      en: 'The server checks that the key is real, but not whose light it is. An address is easy to change, and the crew still has to work in the morning.',
      ru: 'Сервер проверяет, что ключ настоящий, но не смотрит, чей это светофор. Адрес легко сменить, а бригаде утром ещё работать.',
      done: shut,
    },
  ],
  site: nightOf(veresk),
  route,
  from: { kind: 'hotel', name: { en: 'Hotel', ru: 'Гостиница' } },
  to: { kind: 'museum', name: { en: 'Library', ru: 'Библиотека' } },
  seed: 54,
  lesson: {
    en: 'The loudest visitor is rarely the dangerous one: a scanner knocks on every door of the internet. Look for what was answered with 200 and should not have been. A stolen key is a normal key, so the server has to ask not only who you are but also whether this thing is yours.',
    ru: 'Самый шумный гость редко самый опасный: сканеры стучатся во все двери интернета. Ищи то, на что ответили 200, хотя не должны были. Украденный ключ выглядит как обычный, поэтому сервер обязан спрашивать не только «кто ты», но и «твоё ли это».',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which was the first light switched by somebody who had no right to?', ru: 'Какой светофор первым переключили без права на это?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'That is the same hand, but it started earlier.', ru: 'Это та же рука, но начала она раньше.' },
          desk: { en: 'The desk may switch everything, that is its job.', ru: 'Диспетчерской можно всё, это её работа.' },
          crew: { en: 'M-31 is the crew’s own light. Nothing wrong here.', ru: 'M-31 и есть светофор бригады. Здесь всё по правилам.' },
        },
        told: { en: 'the key of the crew opens a light that is not theirs', ru: 'ключ бригады открывает чужой светофор' },
      },
      {
        ask: { en: 'Was it really the crew? Find a request that carried this out.', ru: 'А бригада ли это? Найди запрос, которым переключали чужие светофоры.' },
        log: 'access',
        right: ['first', 'more'],
        wrong: {
          scan: { en: 'A scanner: a hundred knocks, and not one door opened. Look at the answers.', ru: 'Это сканер: сотня стуков, и ни одна дверь не открылась. Посмотри на коды ответа.' },
          crew: { en: 'This is the real crew: its usual address and its own light.', ru: 'А вот это настоящая бригада: обычный адрес и свой светофор.' },
          look: { en: 'The right guest, but here he switches nothing yet.', ru: 'Гость тот самый, но здесь он ещё ничего не переключает.' },
          hello: { en: 'The right guest, but here he switches nothing yet.', ru: 'Гость тот самый, но здесь он ещё ничего не переключает.' },
          '*': { en: 'The desk and its boards, all from the inner network.', ru: 'Это диспетчерская и её табло, всё из внутренней сети.' },
        },
        told: { en: 'the commands came from 192.0.2.140: the key was stolen', ru: 'команды шли с 192.0.2.140: ключ украден' },
      },
      {
        ask: { en: 'He had looked around before. Find his very first request.', ru: 'Сначала он осмотрелся. Найди самый первый его запрос.' },
        log: 'access',
        right: ['hello'],
        wrong: {
          look: { en: 'Close. He was here even before that.', ru: 'Почти. Он заходил ещё раньше.' },
          first: { en: 'By now he knew what to do. Look half an hour earlier.', ru: 'Тут он уже знал, что делать. Ищи на полчаса раньше.' },
          more: { en: 'By now he knew what to do. Look half an hour earlier.', ru: 'Тут он уже знал, что делать. Ищи на полчаса раньше.' },
          scan: { en: 'The scanner is somebody else.', ru: 'Сканер тут ни при чём.' },
          crew: { en: 'This is the real crew.', ru: 'Это настоящая бригада.' },
          '*': { en: 'The desk and its boards, all from the inner network.', ru: 'Это диспетчерская и её табло, всё из внутренней сети.' },
        },
        told: { en: 'he asked the server whose key he had found', ru: 'спросил у сервера, чей ключ ему достался' },
      },
    ],
    file: 'signals.js',
    code: [
      `app.put('/v1/signals/:id', (req, res) => {
  const user = users[token(req)]
  if (!user) return res.status(401).end()
  const { id } = req.params`,
      {
        id: 'check',
        variants: [
          {
            code: '// TODO: who may switch what?',
            why: { en: 'Any real key opens any light.', ru: 'Любой настоящий ключ открывает любой светофор.' },
          },
          {
            code: "if (req.ip === '192.0.2.140') return res.status(403).end()",
            why: { en: 'An address costs nothing. He came back from another one.', ru: 'Адрес ничего не стоит. Он просто пришёл с другого.' },
          },
          {
            code: "if (user.role !== 'operator') return res.status(403).end()",
            why: { en: 'Nobody gets in, and neither does the crew: its own light is shut as well.', ru: 'Чужие не пройдут, но и бригада тоже: ей закрыли её же светофор.' },
          },
          {
            code: `if (user.role !== 'operator' && !user.signals.includes(id))
    return res.status(403).end()`,
            why: { en: 'A stolen key now opens one light, the one it was made for.', ru: 'Украденный ключ открывает теперь один светофор, тот, для которого его выдали.' },
          },
        ],
      },
      `  lights.set(id, req.body.phase)
  res.json({ signal: id })
})`,
    ],
    check: {
      kind: 'back',
      text: {
        en: 'The thief got what he wanted and will want it again. His key still fits, so he is expected back tonight, and this time you are waiting.',
        ru: 'Взломщик получил своё и захочет ещё: ключ у него по-прежнему подходит. Этой ночью он вернётся, только теперь его ждут.',
      },
    },
    waves: [
      { name: { en: 'The same key, the same address', ru: 'Тот же ключ, тот же адрес' }, run: attack(thief, 'roadworks-31') },
      { name: { en: 'The same key from another address', ru: 'Тот же ключ с другого адреса' }, run: attack({ ...thief, ip: '192.0.2.9' }, 'roadworks-31') },
      { name: { en: 'The key of another crew', ru: 'Ключ другой бригады' }, run: attack({ ...thief, ip: '192.0.2.41' }, 'roadworks-08') },
    ],
    guests: [
      {
        name: { en: 'The desk switches M-20', ru: 'Диспетчерская переключает M-20' },
        works: (s) => s.send(desk, ...put('M-20', 'NS', 'desk-7')).status === 200,
        broken: { en: 'the desk has lost its own lights', ru: 'диспетчерская осталась без своих светофоров' },
      },
      {
        name: { en: 'The crew switches its M-31', ru: 'Бригада переключает свой M-31' },
        works: (s) => s.send(crew, ...put('M-31', 'EW', 'roadworks-31')).status === 200,
        broken: { en: 'the crew stands at its own light and cannot work', ru: 'бригада стоит у своего светофора и не может работать' },
      },
    ],
    hosts: (patch, s) => ({
      'api.veresk.test': logged(s, 'access', (req, ctx) => {
        const user = Object.hasOwn(USERS, tokenOf(req)) ? USERS[tokenOf(req)] : null;
        if (!req.path.startsWith('/v1/')) return notFound();
        if (!user) return need('a key');
        if (req.path === '/v1/me') return json(200, user);
        const id = /^\/v1\/signals\/(M-\d\d)$/.exec(req.path)?.[1];
        if (!id) return notFound();
        if (req.method !== 'PUT') return json(200, { signal: id, phase: 'auto' });
        if (patch.check === 1 && req.ip === '192.0.2.140') return denied('blocked');
        if (patch.check === 2 && user.role !== 'operator') return denied('operators only');
        if (patch.check === 3 && user.role !== 'operator' && !user.signals.includes(id)) return denied('not your signal');
        return turnLight(s, ctx, user.name, id, form(req).phase);
      }),
    }),
    evening(s) {
      const others = s.ids.filter((id) => id !== 'M-31');
      s.every('01:30:00', '02:40:00', 190, (i) => s.send(desk, ...put(s.pick(others), axisOf(i), 'desk-7')));
      s.every('01:31:00', '02:35:00', 240, (i) => s.send(crew, ...put('M-31', axisOf(i), 'roadworks-31')));
      for (const [n, ip] of ['10.0.6.2', '10.0.6.3'].entries()) {
        const board = visitor(ip, UA.board, 'desk');
        s.every('01:30:30', '02:40:00', 300, (i) => s.send(board, 'GET', `${API}/signals/${others[(i * 3 + n) % others.length]}`, { headers: auth('tram-board') }));
      }
      const doors = ['/.env', '/wp-login.php', '/admin', '/.git/config', '/phpmyadmin/', '/v1/users', '/v1/signals/all', '/v1/admin', '/backup.zip', '/server-status'];
      s.every('02:04:00', '02:11:00', 7, (i) => s.send(scanner, 'GET', `http://api.veresk.test${doors[i % doors.length]}`));
      s.at('01:41:12', () => s.send(thief, 'GET', `${API}/me`, { headers: auth('roadworks-31'), tag: 'hello' }));
      s.at('01:43:50', () => s.send(thief, 'GET', `${API}/signals/M-31`, { headers: auth('roadworks-31'), tag: 'look' }));
      s.at('01:44:31', () => s.send(thief, 'GET', `${API}/signals/M-35`, { headers: auth('roadworks-31'), tag: 'look' }));
      route.slice(1, -1).forEach((id, i) => s.at(`02:14:${String(3 + i * 5).padStart(2, '0')}`, () => s.send(thief, ...put(id, i < 3 ? 'NS' : 'EW', 'roadworks-31', i ? 'more' : 'first'))));
    },
  },
};
