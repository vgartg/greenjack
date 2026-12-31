import { got } from '../steps';
import { badJson, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { hs256 } from '../../net/jwt';
import type { Mission } from '../types';

const KEY = 'c1d94a0e7f5b4c38a2';
const STAMP = '1974-05-19T21:04';
const sign = (stamp: string) => hs256(`lights:${stamp}`, KEY);

export const receipt: Mission = {
  id: 'receipt',
  title: { en: 'Signed for something else', ru: 'Подписано, но не то' },
  weakness: { name: { en: 'Log exposure and a signature that skips the body', ru: 'Утечка журнала и подпись, которая не покрывает тело' }, cwe: 345 },
  chain: [
    { name: { en: 'Secrets in a log file', ru: 'Секреты в журнале' }, cwe: 532 },
    { name: { en: 'Signature does not cover the data', ru: 'Подпись не покрывает данные' }, cwe: 345 },
    { name: { en: 'Replay of a captured message', ru: 'Повтор перехваченного сообщения' }, cwe: 294 },
  ],
  brief: {
    en: 'Second bank, second car. The lights now take orders only from the central clock, and each order is signed with a real key that nobody has leaked. Still, somewhere a mechanic has left the logging on. The driver is waiting on the way.',
    ru: 'Второй банк, вторая машина. Светофоры теперь слушают только центральные часы, и каждый приказ подписан настоящим ключом, который никуда не утёк. Но где-то механик забыл выключить журнал. Водителя надо подобрать по дороге.',
  },
  known: [
    { en: 'Clock: {{http://clock.zlatov.test/}}', ru: 'Часы: {{http://clock.zlatov.test/}}' },
    { en: 'Orders: POST /orders with the headers X-Stamp and X-Signature', ru: 'Приказы: POST /orders с заголовками X-Stamp и X-Signature' },
    {
      en: 'Patrols look for the shortest way and change their minds. Watch where they turn.',
      ru: 'Патрули ищут короткий путь и передумывают на ходу. Следи, куда они сворачивают.',
    },
  ],
  hints: [
    {
      en: 'Where does a program put its log? Walk through the common names with {{fuzz @paths curl http://clock.zlatov.test/FUZZ}}',
      ru: 'Куда программа кладёт журнал? Пройдись по частым именам: {{fuzz @paths curl http://clock.zlatov.test/FUZZ}}',
      done: got(/x-signature: /),
    },
    {
      en: '{{http://clock.zlatov.test/app.log}} keeps a whole order with its signature. The key is not there, but what exactly was signed? Change the body and see whether anybody notices.',
      ru: '{{http://clock.zlatov.test/app.log}} хранит целый приказ вместе с подписью. Ключа там нет, но что именно подписано? Поменяй тело и посмотри, заметит ли кто-нибудь.',
    },
    {
      en: `{{curl -H "X-Stamp: ${STAMP}" -H "X-Signature: ${sign(STAMP)}" -d '{"signal":"M-01","phase":"NS"}' http://clock.zlatov.test/orders}}`,
      ru: `{{curl -H "X-Stamp: ${STAMP}" -H "X-Signature: ${sign(STAMP)}" -d '{"signal":"M-01","phase":"NS"}' http://clock.zlatov.test/orders}}`,
    },
  ],
  route: ['N0', 'M-01', 'M-07', 'M-08', 'M-09', 'M-10', 'M-11', 'M-17', 'M-23', 'M-29', 'S4'],
  from: { kind: 'bank', name: { en: 'Trust Bank', ru: 'Траст-банк' } },
  via: [{ after: 'M-10', place: { kind: 'hotel', name: { en: 'The driver', ru: 'Водитель' } } }],
  to: { kind: 'scrapyard', name: { en: 'Scrapyard', ru: 'Автосвалка' } },
  seed: 5,
  chase: {
    patrols: [
      { gate: 'W2', after: 2 },
      { gate: 'N2', after: 4 },
      { gate: 'N4', after: 6 },
    ],
  },
  lesson: {
    en: 'The signature was genuine, it just did not say anything about the order. For every signed message ask three things: what is covered, how old may it be, and can it be used twice. Webhooks fail this test surprisingly often.',
    ru: 'Подпись была настоящая, только о самом приказе она ничего не говорила. Про каждое подписанное сообщение спрашивай три вещи: что покрыто, каким старым оно может быть и сработает ли дважды. Вебхуки проваливают эту проверку удивительно часто.',
  },
  fix: {
    ask: { en: 'What should the clock sign?', ru: 'Что должны подписывать часы?' },
    options: [
      {
        code: `sig = hmac(KEY, stamp + body)
// receiver: signature fits -> obey`,
        why: {
          en: 'The body is safe now, but yesterday’s order can still be sent again, as often as you like.',
          ru: 'Тело теперь защищено, но вчерашний приказ всё ещё можно прислать снова, хоть сто раз.',
        },
      },
      {
        code: `sig = hmac(KEY, stamp + '.' + nonce + '.' + body)
// receiver: signature fits, stamp not older
// than 30 s, nonce not seen before
// log: no headers`,
        ok: true,
        why: {
          en: 'All of the order is covered, an old one is refused, and a copy of a fresh one is refused too.',
          ru: 'Приказ покрыт целиком, старый не пройдёт, и копия свежего тоже.',
        },
      },
      {
        code: `KEY = randomBytes(64) // was 9 bytes`,
        why: { en: 'Nobody guessed the key. Nobody needed it.', ru: 'Ключ никто и не подбирал. Он не понадобился.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'clock.zlatov.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Central clock of Zlatov, 21:07.\nThe lights follow me. Orders need a signature.');
        if (req.path === '/app.log') {
          return text(
            200,
            `21:03 start, level=debug (TODO: back to info)
21:04 -> POST /orders
      x-stamp: ${STAMP}
      x-signature: ${sign(STAMP)}
      {"signal":"M-30","phase":"EW"}
21:04 <- 200
21:05 bell rung`,
          );
        }
        if (req.path !== '/orders') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST {"signal": "M-01", "phase": "NS" | "EW"}' });
        const { 'x-stamp': stamp, 'x-signature': signature } = req.headers;
        if (!stamp || !signature) return json(401, { error: 'need X-Stamp and X-Signature' });
        if (signature !== sign(stamp)) return json(401, { error: 'signature does not fit the stamp' });
        const body = readBody(req);
        return body ? setPhase(ctx, String(body.signal ?? ''), body.phase) : badJson();
      },
    },
  }),
};
