import { got, sent } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { sha256 } from '../../net/sha256';
import type { Tool } from '../../city/gear';
import type { Mission } from '../types';

const BADGE = 'badge:night';

/** Small letters only: a click on the map swaps K1, Y1 and C1 in the whole request. */
const seal = (words: string) =>
  [...sha256(new TextEncoder().encode(`ash-key|${words}`))]
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export const badge: Mission = {
  id: 'night-badge',
  title: { en: 'A receipt for everything', ru: 'Чек на всё' },
  weakness: { name: { en: 'A signature given to anybody (confused deputy)', ru: 'Подпись, которую ставят любому (обманутый посредник)' }, cwe: 441 },
  brief: {
    en: 'The whole old town in one night: posts, tram, posts, and two cameras between them. One control room commands it all, and it opens to a badge with the seal of the city. You have no badge. But the till of every shop here prints receipts, and each receipt has a seal on it too.',
    ru: 'Весь старый город за одну ночь: столбики, трамвай, снова столбики и две камеры между ними. Всем командует одна диспетчерская, и открывается она пропуском с городской печатью. Пропуска у тебя нет. Зато касса любой здешней лавки печатает чеки, и на каждом тоже стоит печать.',
  },
  known: [
    { en: 'The control room: {{http://hub.yasen.test/}}', ru: 'Диспетчерская: {{http://hub.yasen.test/}}' },
    { en: 'The till: {{http://till.yasen.test/}}', ru: 'Касса: {{http://till.yasen.test/}}' },
    { en: 'A receipt: {{curl -d "shop=bakery&goods=bun" http://till.yasen.test/receipt}}', ru: 'Чек: {{curl -d "shop=bakery&goods=bun" http://till.yasen.test/receipt}}' },
    { en: 'Points Y1 are at M-15, the cameras at M-09 and M-28.', ru: 'Стрелка Y1 — на M-15, камеры — на M-09 и M-28.' },
  ],
  hints: [
    {
      en: 'Compare two things: what exactly the till seals, and what exactly the control room wants to see sealed.',
      ru: 'Сравни две вещи: что именно заверяет касса и что именно хочет видеть заверенным диспетчерская.',
      done: sent(/shop=badge/),
    },
    {
      en: 'The seal is the same everywhere. The till seals SHOP:GOODS, the badge is badge:night. What if there were a shop with an odd name?',
      ru: 'Печать везде одна. Касса заверяет ЛАВКА:ТОВАР, а пропуск — это badge:night. А если бы у лавки было странное название?',
      done: got(/"sealed": "badge:night"/),
    },
    {
      en: `{{curl -d "shop=badge&goods=night" http://till.yasen.test/receipt}} gives the seal. Then the posts: {{curl -d "badge=night&seal=${seal(BADGE)}&post=K1" http://hub.yasen.test/posts}}`,
      ru: `{{curl -d "shop=badge&goods=night" http://till.yasen.test/receipt}} даёт печать. Потом столбики: {{curl -d "badge=night&seal=${seal(BADGE)}&post=K1" http://hub.yasen.test/posts}}`,
    },
    {
      en: `The same badge for the rest: {{curl -d "badge=night&seal=${seal(BADGE)}&points=Y1" http://hub.yasen.test/points}} and {{curl -d "badge=night&seal=${seal(BADGE)}&camera=C1" http://hub.yasen.test/cameras}}`,
      ru: `Тот же пропуск для остального: {{curl -d "badge=night&seal=${seal(BADGE)}&points=Y1" http://hub.yasen.test/points}} и {{curl -d "badge=night&seal=${seal(BADGE)}&camera=C1" http://hub.yasen.test/cameras}}`,
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-09', 'M-15', 'M-21', 'M-22', 'M-28', 'M-29', 'S4'],
  from: { kind: 'bank', name: { en: 'Savings bank', ru: 'Сберкасса' } },
  to: { kind: 'hotel', name: { en: 'Under the ash', ru: 'Под ясенем' } },
  seed: 1,
  chase: { patrols: [{ gate: 'W0', after: 3 }, { gate: 'N1', after: 8 }] },
  gear: { posts: true, tram: 'Y1', cameras: [{ id: 'C1', at: 'M-09' }, { id: 'C2', at: 'M-28' }] },
  lesson: {
    en: 'The seal was strong, nobody broke it. A machine with the right to sign signed what a stranger had dictated, and another machine read it as its own order. Where one key serves several purposes, look for the one that signs for everybody.',
    ru: 'Печать была крепкой, её никто не ломал. Машина с правом подписи подписала то, что продиктовал чужой, а другая машина прочитала это как приказ. Где один ключ служит для разных дел, ищи то, которое подписывает всем подряд.',
  },
  fix: {
    ask: { en: 'How do receipts stop being badges?', ru: 'Как сделать, чтобы чек не становился пропуском?' },
    options: [
      {
        code: `if (shop === 'badge') return res.sendStatus(400)`,
        why: { en: 'Tomorrow a third service appears with words of its own, and the till does not know them.', ru: 'Завтра появится третья служба со своими словами, и касса о них не узнает.' },
      },
      {
        code: `till: sign(KEY_RECEIPTS, JSON.stringify({ use: 'receipt', shop, goods }))
hub:  verify(KEY_BADGES, ...)   // another key, another use`,
        ok: true,
        why: {
          en: 'Each purpose has its own key, and the purpose stands inside what is signed. A receipt stays a receipt.',
          ru: 'У каждого дела свой ключ, и назначение записано внутри подписанного. Чек остаётся чеком.',
        },
      },
      {
        code: `seal = hmac_sha512(KEY, words)   // instead of sha256`,
        why: { en: 'The seal was never the weak part. The till would put the stronger one on your badge too.', ru: 'Печать и не была слабым местом. Касса поставит на твой пропуск и более крепкую.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'till.yasen.test': (req) => {
        if (req.path === '/') return text(200, 'One till for all shops of the old town.\n\nPOST /receipt   shop, goods\n\nEvery receipt carries the seal of the city over the words SHOP:GOODS,\nso that nobody can print one at home. New shops need not ask, just write your name.');
        if (req.path !== '/receipt') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST shop=...&goods=...' });
        const { shop, goods } = readBody(req) ?? {};
        const words = `${String(shop ?? '')}:${String(goods ?? '')}`;
        if (!/^[^:\s][^\n]{0,40}:[^\n]{1,80}$/.test(words)) return json(400, { error: 'need shop and goods, short ones' });
        return json(200, { receipt: words, sealed: words, seal: seal(words), thanks: 'Come again!' });
      },
      'hub.yasen.test': (req, ctx) => {
        if (req.path === '/') return text(200, `Control room of the old town.\n\nPOST /posts     badge, seal, post=K1\nPOST /points    badge, seal, points=Y1\nPOST /cameras   badge, seal, camera=C1\n\nA badge is a word and the seal of the city over it.\nbadge=night   sealed words: ${BADGE}`);
        const tool = ({ '/posts': ['post', 'post'], '/points': ['tram', 'points'], '/cameras': ['camera', 'camera'] } as Record<string, [Exclude<Tool, 'light'>, string]>)[req.path];
        if (!tool || !/^\/(posts|points|cameras)$/.test(req.path)) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req) ?? {};
        const word = String(body.badge ?? '');
        if (!word) return json(401, { error: 'no badge' });
        if (String(body.seal ?? '') !== seal(`badge:${word}`)) return json(403, { error: `this is not the seal over badge:${word}` });
        if (word !== 'night') return json(403, { error: `nobody here has a badge "${word}", tonight it is "night"` });
        return order(ctx, tool[0], String(body[tool[1]] ?? ''));
      },
    },
  }),
};
