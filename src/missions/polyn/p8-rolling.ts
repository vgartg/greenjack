import { got } from '../steps';
import { setPhase } from '../common';
import { cookies, json, notFound, readBody, text } from '../../net/http';
import { query, SqlError, type Db } from '../../net/sql';
import type { Mission } from '../types';

const SCALES = 'http://scales.polyn.test';
const SESSION = 'w-71c0e4';
const PIN = '7036';
const KEY = 'axle-90-birch';

/** XPath and the little SQL of this game agree on names, strings, =, and, or. What they do not share is refused. */
function drivers(db: Db, name: string) {
  const path = `//driver[name='${name}' and list='open']`;
  if (/--|\/\*|;|\bunion\b|\blimit\b/i.test(name)) throw new SqlError(`not an XPath expression: ${path}`);
  return query(db, `SELECT name, lorry, desk FROM driver WHERE name='${name}' and list='open'`);
}

export const rolling: Mission = {
  id: 'rolling',
  title: { en: 'On the move', ru: 'На ходу' },
  weakness: { name: { en: 'Open monitoring, XPath injection, a PIN measured by time', ru: 'Открытый мониторинг, XPath-инъекция, PIN по времени ответа' }, cwe: 643 },
  chain: [
    { name: { en: 'System information for everybody', ru: 'Служебные сведения для всех' }, cwe: 497 },
    { name: { en: 'XPath injection', ru: 'XPath-инъекция' }, cwe: 643 },
    { name: { en: 'Comparison that takes longer for a better guess', ru: 'Сравнение, которое выдаёт себя временем' }, cwe: 208 },
  ],
  brief: {
    en: 'All roads out of Polyn are shut for the orange car, but nobody looks into the lorries of Mother Diesel. One of them is going through the town right now with its ramp down, and it will not stop. Rook has to drive up the ramp while it rolls. The lights are run from the weighing station.',
    ru: 'Все выезды из Полыни для оранжевой машины закрыты, а в фуры Мамы Дизель никто не заглядывает. Одна из них сейчас едет через город с опущенным трапом и останавливаться не станет. Грачу надо заехать по трапу на ходу. Светофорами управляет весовая.',
  },
  known: [
    { en: `The weighing station: {{${SCALES}/}}`, ru: `Весовая: {{${SCALES}/}}` },
    { en: `Is it alive? {{${SCALES}/health}}`, ru: `Жива ли она: {{${SCALES}/health}}` },
    { en: 'Where the lorry is, the map shows. A red light holds it up, a green one lets it go', ru: 'Где фура, видно на карте. Красный её задержит, зелёный пропустит' },
  ],
  hints: [
    {
      en: `The page about health names one more address, meant for programmers: {{${SCALES}/health/requests}}. Look at what the weigher sends.`,
      ru: `Страница о здоровье называет ещё один адрес, он для программистов: {{${SCALES}/health/requests}}. Посмотри, что присылает весовщик.`,
      done: got(new RegExp(SESSION)),
    },
    {
      en: `With this session the list of drivers opens: {{curl -b "session=${SESSION}" "${SCALES}/drivers?name=Osip"}}. Put a quote after the name and read the error.`,
      ru: `С этой сессией открывается список водителей: {{curl -b "session=${SESSION}" "${SCALES}/drivers?name=Osip"}}. Поставь после имени кавычку и прочитай ошибку.`,
      done: got(/\/\/driver\[/),
    },
    {
      en: `The name stands inside an XPath expression, and XPath has no comments to cut off the rest. So the rest has to become harmless: {{curl -b "session=${SESSION}" "${SCALES}/drivers?name=x' or '1'='1' or '1'='"}}`,
      ru: `Имя стоит внутри выражения XPath, а комментариев, чтобы отрезать хвост, в XPath нет. Значит, хвост надо обезвредить: {{curl -b "session=${SESSION}" "${SCALES}/drivers?name=x' or '1'='1' or '1'='"}}`,
      done: got(/"desk": "diesel"/),
    },
    {
      en: `The desk of Mother Diesel wants a PIN and says how long it has been thinking. Every right digit from the left costs it time: {{fuzz 0..9 curl -d "desk=diesel&pin=FUZZ000" ${SCALES}/desk}}. One answer differs. Keep that digit and try the next place.`,
      ru: `Пульт Мамы Дизель просит PIN и пишет, сколько думал. На каждую верную цифру слева он тратит время: {{fuzz 0..9 curl -d "desk=diesel&pin=FUZZ000" ${SCALES}/desk}}. Один ответ отличается. Оставь эту цифру и подбирай следующую.`,
      done: got(new RegExp(KEY)),
    },
    {
      en: `{{curl -H "X-Key: ${KEY}" -d "signal=M-13&phase=EW" ${SCALES}/lights}}`,
      ru: `{{curl -H "X-Key: ${KEY}" -d "signal=M-13&phase=EW" ${SCALES}/lights}}`,
    },
  ],
  big: {
    plan: [
      { en: 'Get into the weighing station under the name of the weigher', ru: 'Войти в весовую под именем весовщика', done: got(/"list": "open"/) },
      { en: 'Find the desk that is not on the list', ru: 'Найти пульт, которого нет в списке', done: got(/"desk": "diesel"/) },
      { en: 'Find out its PIN', ru: 'Узнать его PIN', done: got(new RegExp(KEY)) },
      { en: 'Catch up with the lorry and drive up the ramp while it is rolling. If it leaves the town, it is over', ru: 'Догнать фуру и заехать по трапу, пока она едет. Если она уйдёт из города, всё пропало' },
    ],
  },
  route: ['W3', 'M-19', 'M-13', 'M-07', 'M-08', 'M-09', 'M-03', 'M-04', 'M-10', 'M-11', 'M-17', 'M-18', 'E2'],
  from: { kind: 'market', name: { en: 'Carpet store', ru: 'Ковровый склад' } },
  to: { kind: 'petrol', name: { en: 'Town border', ru: 'Граница города' } },
  seed: 7,
  chase: { patrols: [{ gate: 'W4', after: 2 }, { gate: 'W1', after: 5 }, { gate: 'S0', after: 14 }, { gate: 'N3', after: 27 }] },
  gear: { stunt: { kind: 'hauler', line: ['N2', 'M-03', 'M-04', 'M-10', 'M-11', 'M-17', 'M-18', 'E2'], after: 4 }, lights: true },
  lesson: {
    en: 'A page for programmers gave away a session, a name went into an expression, and a comparison stopped at the first wrong digit. Forty tries were enough for a PIN with ten thousand variants. When something answers, look at the time as well as at the words.',
    ru: 'Страница для программистов выдала сессию, имя попало в выражение, а сравнение останавливалось на первой неверной цифре. На PIN из десяти тысяч вариантов хватило сорока попыток. Когда что-то отвечает, смотри и на слова, и на время.',
  },
  fix: {
    ask: { en: 'How should the PIN be compared?', ru: 'Как сравнивать PIN?' },
    options: [
      {
        code: `await sleep(Math.random() * 50)
if (pin === real) open()`,
        why: { en: 'Noise disappears when every digit is tried twenty times and the average is taken.', ru: 'Шум исчезает, если проверить каждую цифру двадцать раз и взять среднее.' },
      },
      {
        code: `const same = timingSafeEqual(sha256(pin), sha256(real))
if (!same && ++failed[desk] >= 5) lock(desk, '15 min')`,
        ok: true,
        why: { en: 'The comparison always takes the same time, and after five mistakes the desk stops answering.', ru: 'Сравнение всегда длится одинаково, а после пяти ошибок пульт перестаёт отвечать.' },
      },
      {
        code: `// the answer no longer says how long it took
delete body.took_ms`,
        why: { en: 'The time can be measured from outside with a stopwatch.', ru: 'Время можно измерить и снаружи, секундомером.' },
      },
    ],
  },
  create: () => {
    const db: Db = {
      driver: [
        { name: 'Osip', lorry: 'flour', desk: 'none', list: 'open' },
        { name: 'Glafira', lorry: 'melons', desk: 'none', list: 'open' },
        { name: 'Mother Diesel', lorry: 'the one with the ramp', desk: 'diesel', list: 'closed' },
      ],
    };
    return {
      hosts: {
        'scales.polyn.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Weighing station of Polyn.\nGET  /health\nGET  /drivers?name=Osip   for the weigher, cookie session\nPOST /desk                desk, pin\nPOST /lights              signal, phase, with X-Key');
          if (req.path === '/health') return json(200, { status: 'up', scales: 'up', database: 'up', details: ['/health/requests'] });
          if (req.path === '/health/requests') {
            return json(200, {
              last: [
                { at: '21:40:02', from: 'weigher', path: '/drivers?name=Osip', headers: { cookie: `session=${SESSION}` }, status: 200 },
                { at: '21:40:31', from: 'guest', path: '/', headers: {}, status: 200 },
              ],
            });
          }
          if (req.path === '/drivers') {
            if (cookies(req).session !== SESSION) return json(401, { error: 'for the weigher only, cookie session' });
            const name = req.query.name ?? '';
            try {
              return json(200, { list: 'open', found: drivers(db, name) });
            } catch (e) {
              if (e instanceof SqlError) return json(500, { error: `XPath: cannot read //driver[name='${name}' and list='open']` });
              throw e;
            }
          }
          if (req.path !== '/desk' && req.path !== '/lights') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req) ?? {};
          if (req.path === '/desk') {
            if (body.desk !== 'diesel') return json(404, { error: 'no such desk' });
            const pin = String(body.pin ?? '');
            if (!/^\d{4}$/.test(pin)) return json(400, { error: 'pin: four digits' });
            let right = 0;
            while (right < 4 && pin[right] === PIN[right]) right++;
            const took_ms = 20 + right * 35;
            return right === 4 ? json(200, { desk: 'diesel', key: KEY, took_ms }) : json(403, { error: 'wrong PIN', took_ms });
          }
          if (req.headers['x-key'] !== KEY) return json(401, { error: 'X-Key is missing or wrong' });
          return setPhase(ctx, String(body.signal ?? ''), body.phase);
        },
      },
    };
  },
};
