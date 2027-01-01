import { order, setPhase } from '../common';
import { got } from '../steps';
import { json, notFound, text } from '../../net/http';
import type { Mission } from '../types';

const KEY = 'sirenevy-tuman-7';

export const cashvan: Mission = {
  id: 'cashvan',
  title: { en: 'The van that took a detour', ru: 'Фургон свернул не туда' },
  weakness: { name: { en: 'A key written into the address', ru: 'Ключ прямо в адресе' }, cwe: 598 },
  brief: {
    en: 'Lang’s money leaves the exchange in an armoured van, always by the same streets. The crew waits in a side street where the van never comes. It believes road boards, so shut a street in front of it and it will look for another one. Once the money is in the orange car, open the road ahead: the police will be quick.',
    ru: 'Деньги Ланга увозят с биржи в бронированном фургоне, всегда одной дорогой. Наши ждут на боковой улице, куда он никогда не заезжает. Но табло фургон верит: закрой перед ним улицу, и он поищет другую. Как только деньги окажутся в оранжевой машине, открывай ей дорогу, полиция приедет быстро.',
  },
  known: [
    { en: 'The road office: {{http://ways.zlatov.test/}}', ru: 'Дорожный отдел: {{http://ways.zlatov.test/}}' },
    {
      en: 'The light dashed line is the way of the van as it would go now. It changes with every street you shut. A board works for 20 seconds.',
      ru: 'Светлый пунктир показывает, как фургон поедет сейчас. Он меняется с каждой закрытой улицей. Табло работает 20 секунд.',
    },
    { en: 'The crew stands between M-20 and M-21. Board T1 is on the street from M-15 to M-16, T2 on the one from M-13 to M-14.', ru: 'Засада между M-20 и M-21. Табло T1 висит на улице от M-15 к M-16, T2 на улице от M-13 к M-14.' },
  ],
  hints: [
    {
      en: 'The road office is proud of its numbers and shows them to everybody. Read all of {{http://ways.zlatov.test/stats}}',
      ru: 'Дорожный отдел гордится своими цифрами и показывает их всем. Прочитай до конца {{http://ways.zlatov.test/stats}}',
      done: got(/boards\/T2\?key=/),
    },
    {
      en: 'The list of visited pages keeps each address whole, with everything after the question mark. Somebody signs in exactly there.',
      ru: 'Список посещённых страниц хранит адреса целиком, вместе с тем, что стоит после знака вопроса. А кто-то именно там и представляется.',
      done: got(/"board": ?"|"signal": ?"/),
    },
    {
      en: `A board: {{curl -X POST "http://ways.zlatov.test/boards/T1?key=${KEY}"}}`,
      ru: `Табло: {{curl -X POST "http://ways.zlatov.test/boards/T1?key=${KEY}"}}`,
      part: 'sign',
    },
    {
      en: `The lights take the same key: {{curl -X POST "http://ways.zlatov.test/lights/M-21?phase=NS&key=${KEY}"}}`,
      ru: `Светофоры принимают тот же ключ: {{curl -X POST "http://ways.zlatov.test/lights/M-21?phase=NS&key=${KEY}"}}`,
      part: 'light',
    },
  ],
  ambush: {
    kind: 'cash',
    name: { en: 'Cash van', ru: 'Инкассаторы' },
    from: 'W1',
    to: 'E3',
    goal: { en: 'Vault', ru: 'Хранилище' },
    at: 'M-20:M-21',
  },
  route: ['M-20', 'M-21', 'M-15', 'M-09', 'M-10', 'M-11', 'M-17', 'M-18', 'E2'],
  from: { kind: 'yard', name: { en: 'The crew', ru: 'Засада' } },
  to: { kind: 'garage', name: { en: 'Paint shop', ru: 'Малярка' } },
  seed: 1,
  chase: { patrols: [{ gate: 'W3', after: 2 }, { gate: 'S3', after: 5 }] },
  gear: { signs: [{ id: 'T1', street: 'M-15:M-16' }, { id: 'T2', street: 'M-13:M-14' }], lights: true },
  lesson: {
    en: 'An address is not a secret place. It stays in the history, in server logs, in statistics and in the Referer of the next page. When you see key=, token= or session= in an address, look for everywhere that address is written down.',
    ru: 'Адрес не годится для секретов. Он остаётся в истории браузера, в журналах сервера, в статистике и в Referer следующей страницы. Если в адресе есть key=, token= или session=, ищи все места, куда этот адрес записывают.',
  },
  fix: {
    ask: { en: 'How should the road office recognise its own people?', ru: 'Как дорожному отделу узнавать своих?' },
    options: [
      {
        code: `app.get('/stats', requireLogin, stats)`,
        why: { en: 'The page is hidden, but the key still goes into every log, every proxy and every browser history.', ru: 'Страницу спрятали, но ключ по-прежнему попадает в каждый журнал, прокси и историю браузера.' },
      },
      {
        code: `const key = req.get('Authorization')  // never from the query
if (!valid(key)) return res.sendStatus(401)
// old key revoked, query strings cut from the logs`,
        ok: true,
        why: { en: 'The key travels in a header that nobody writes down, and the one that has leaked is worth nothing any more.', ru: 'Ключ едет в заголовке, который никто не записывает, а утёкший больше ничего не открывает.' },
      },
      {
        code: `KEY = randomBytes(64).toString('hex')   // longer`,
        why: { en: 'It will stand in the statistics at full length.', ru: 'В статистике он будет стоять во всю длину.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'ways.zlatov.test': (req, ctx) => {
        if (req.path === '/') {
          return text(200, 'Road office of Zlatov\n\nGET  /stats               what people read here, updated every night\nPOST /boards/T1           street closed for 20 seconds\nPOST /lights/M-01?phase=NS\n\nOrders need the key of the office.');
        }
        if (req.path === '/stats') {
          return text(
            200,
            `Most visited this week
  1204  /
   377  /stats
    96  /boards/T1
    41  /boards/T2?key=${KEY}
    12  /lights/M-30
     3  /jobs

Thank you for your interest in the roads of Zlatov!`,
          );
        }
        const [, what, id] = /^\/(boards|lights)\/([^/]+)$/.exec(req.path) ?? [];
        if (!what) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        if (req.query.key !== KEY) return json(401, { error: req.query.key ? 'wrong key' : 'the key of the office is missing' });
        return what === 'boards' ? order(ctx, 'sign', id) : setPhase(ctx, id, req.query.phase);
      },
    },
  }),
};
