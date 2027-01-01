import { order, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { got } from '../steps';
import type { Mission } from '../types';

/** What the staff directory keeps. */
const STAFF = [
  { uid: 'lobanov', pin: '40718', dept: 'parking' },
  { uid: 'vasina', pin: '93356', dept: 'traffic' },
];

/** The little of a filter that this desk needs: a star stands for anything. */
const fits = (mask: string, value: string) => new RegExp(`^${mask.split('*').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(value);

export const asterisk: Mission = {
  id: 'asterisk',
  title: { en: 'Asterisk', ru: 'Звёздочка' },
  weakness: { name: { en: 'LDAP injection', ru: 'LDAP-инъекция' }, cwe: 90 },
  brief: {
    en: 'The notary of the contractor lives across the canal, and a patrol is already behind the car. There is a camera over the bridge on the shortest way. Go over another bridge, or let the camera look at a recording. The traffic desk checks names and PIN codes against the staff directory of the city.',
    ru: 'Нотариус подрядчика живёт за каналом, а за машиной уже едут. Над мостом на самом коротком пути висит камера. Можно уйти через другой мост, можно показать камере запись. Дорожный пульт сверяет имена и PIN с городским справочником сотрудников.',
  },
  known: [
    { en: 'The traffic desk: {{http://desk.zlatov.test/}}', ru: 'Дорожный пульт: {{http://desk.zlatov.test/}}' },
    { en: 'On duty tonight: {{vasina}}', ru: 'Сегодня дежурит {{vasina}}' },
    { en: 'In a chase the car may stop. Patrols wait at a red light like everybody else in Zlatov.', ru: 'Во время погони машине можно останавливаться. Патрули в Златове ждут на красный, как все.' },
  ],
  hints: [
    { en: 'Sign in with a wrong PIN. The desk shows the question it has asked the directory.', ru: 'Войди с неверным PIN. Пульт покажет, какой вопрос он задал справочнику.', done: got(/filter/) },
    { en: 'The directory language is LDAP. In its filters an asterisk fits any value.', ru: 'Язык справочника называется LDAP. В его фильтрах звёздочка подходит под любое значение.', done: got(/signed in/) },
    { en: '{{curl -d "name=vasina&pin=*" http://desk.zlatov.test/login}}', ru: '{{curl -d "name=vasina&pin=*" http://desk.zlatov.test/login}}', done: got(/signed in/) },
    { part: 'light', en: '{{curl -d "signal=M-07&phase=EW" http://desk.zlatov.test/phase}}', ru: '{{curl -d "signal=M-07&phase=EW" http://desk.zlatov.test/phase}}' },
    { part: 'camera', en: '{{curl -d "camera=C1" http://desk.zlatov.test/loop}}', ru: '{{curl -d "camera=C1" http://desk.zlatov.test/loop}}' },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-09', 'M-10', 'M-11', 'M-17', 'M-18', 'E2'],
  from: { kind: 'hotel', name: { en: 'Boarding house', ru: 'Пансион' } },
  to: { kind: 'villa', name: { en: 'The notary', ru: 'Нотариус' } },
  seed: 3,
  chase: { patrols: [{ gate: 'W2', after: 7 }, { gate: 'N5', after: 12 }] },
  gear: { detour: true, cameras: [{ id: 'C1', on: 'M-10:M-11' }] },
  lesson: {
    en: 'The PIN went into the filter as it was, and the directory took the asterisk for an order. It is the same mistake as with a quote in SQL, only the language is another one.',
    ru: 'PIN попал в фильтр как есть, и справочник принял звёздочку за приказ. Ошибка та же, что с кавычкой в SQL, только язык другой.',
  },
  fix: {
    ask: { en: 'How should the PIN get into the filter?', ru: 'Как PIN должен попадать в фильтр?' },
    options: [
      { code: 'const f = `(&(uid=${escapeFilter(name)})(pin=${escapeFilter(pin)}))`', ok: true, why: { en: 'The asterisk becomes \\2a, a sign like any other.', ru: 'Звёздочка превращается в \\2a и становится обычным знаком.' } },
      { code: "if (pin === '*') return res.sendStatus(400)", why: { en: '“9*” gets past, and nine more tries find the next digit.', ru: '«9*» пройдёт, а следующую цифру найдут ещё за девять попыток.' } },
      { code: 'const f = `(&(pin=${pin})(uid=${name}))`', why: { en: 'Another order of the same two values.', ru: 'Те же два значения, только в другом порядке.' } },
    ],
  },
  create: () => {
    let inside = false;
    return {
      hosts: {
        'desk.zlatov.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Traffic desk of Zlatov\n\nPOST /login  name=...&pin=.....\nPOST /phase  signal=M-07&phase=NS|EW\nPOST /loop   camera=C1');
          if (!['/login', '/phase', '/loop'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req) ?? {};
          if (req.path === '/login') {
            const [name, pin] = [String(body.name ?? ''), String(body.pin ?? '')];
            const who = name && pin && name.length + pin.length < 100 ? STAFF.find((s) => fits(name, s.uid) && fits(pin, s.pin)) : null;
            if (!who) return json(401, { error: 'nobody found', filter: `(&(uid=${name})(pin=${pin}))` });
            inside = who.dept === 'traffic';
            return inside ? json(200, { 'signed in': who.uid, desk: 'lights and cameras' }) : json(403, { error: `${who.uid} works in ${who.dept}, not at this desk` });
          }
          if (!inside) return json(401, { error: 'sign in first' });
          return req.path === '/phase' ? setPhase(ctx, String(body.signal), body.phase) : order(ctx, 'camera', String(body.camera));
        },
      },
    };
  },
};
