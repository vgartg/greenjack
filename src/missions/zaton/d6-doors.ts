import { got } from '../steps';
import { badJson, order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const CODE = '0e4471';

/** The comparison of an old scripting language: types are bent until they fit. */
function loose(a: unknown, b: string): boolean {
  if (typeof a === 'boolean') return a === (b !== '' && b !== '0');
  if (typeof a === 'number') return a === (Number.parseFloat(b) || 0);
  return a === b;
}

export const doors: Mission = {
  id: 'doors',
  title: { en: 'Close it behind you', ru: 'Закрой за собой' },
  weakness: { name: { en: 'Loose comparison of types', ru: 'Нестрогое сравнение типов' }, cwe: 1025 },
  brief: {
    en: 'There are more patrols than roads tonight, nobody outruns them. But close by stands an empty garage with an electric door. Drive in, let them pass, drive on. The door asks for a code, and it runs on a very old scripting language.',
    ru: 'Сегодня патрулей больше, чем дорог, от них не уехать. Зато неподалёку стоит пустой гараж с электрической дверью. Заехать, пропустить их и ехать дальше. Дверь просит код, а работает она на очень старом скриптовом языке.',
  },
  known: [
    { en: 'Door: {{http://doors.zaton.test/doors/G1}}', ru: 'Дверь: {{http://doors.zaton.test/doors/G1}}' },
    {
      en: `Open: {{curl -d '{"code":"0000"}' http://doors.zaton.test/doors/G1/open}}`,
      ru: `Открыть: {{curl -d '{"code":"0000"}' http://doors.zaton.test/doors/G1/open}}`,
    },
    {
      en: 'The door stays open for 15 seconds, and the car turns in by itself. If a patrol is closer than 5 tiles, it sees where you went.',
      ru: 'Дверь открыта 15 секунд, машина заедет сама. Если патруль ближе 5 клеток, он увидит, куда ты делся.',
    },
  ],
  hints: [
    {
      en: 'The code is a string of six signs, too long to guess. But JSON knows more than strings. What else can you put after the colon?',
      ru: 'Код — строка из шести знаков, подбирать долго. Но в JSON бывают не только строки. Что ещё можно поставить после двоеточия?',
      done: got(/"got": "(?!string|undefined)/),
    },
    {
      en: 'In old scripting languages == bends both sides until they fit. Any text that is not empty equals the value true.',
      ru: 'В старых скриптовых языках == подгоняет обе стороны друг под друга. Любой непустой текст там равен значению true.',
    },
    {
      en: `{{curl -d '{"code":true}' http://doors.zaton.test/doors/G1/open}}`,
      ru: `{{curl -d '{"code":true}' http://doors.zaton.test/doors/G1/open}}`,
    },
  ],
  route: ['E1', 'M-12', 'M-11', 'M-10', 'M-16', 'M-15', 'M-14', 'M-20', 'M-19', 'M-25', 'S0'],
  from: { kind: 'office', name: { en: 'Notary', ru: 'Нотариус' } },
  to: { kind: 'villa', name: { en: 'Aunt Vera', ru: 'Тётя Вера' } },
  seed: 33,
  chase: { patrols: [{ gate: 'N1', after: 1 }, { gate: 'W1', after: 3 }, { gate: 'S3', after: 5 }] },
  gear: { garage: { id: 'G1', after: 'M-12', name: { en: 'Empty garage', ru: 'Пустой гараж' } } },
  lesson: {
    en: 'You did not guess the code, you changed the question. Wherever the format allows it, send another type: true, 0, null, an array, an object. PHP before version 8 and careless == in JavaScript still fall for it.',
    ru: 'Ты не угадал код, ты поменял вопрос. Везде, где формат позволяет, присылай другой тип: true, 0, null, массив, объект. На этом до сих пор ловятся PHP до восьмой версии и небрежные == в JavaScript.',
  },
  fix: {
    ask: { en: 'How should the door compare?', ru: 'Как двери сравнивать код?' },
    options: [
      {
        code: `if ($body['code'] == null || $body['code'] === true) deny();
if ($body['code'] == $code) open();`,
        why: {
          en: 'true is gone, the number 0 stays: this code starts with 0e, which the language reads as zero.',
          ru: 'true больше не пройдёт, а число 0 пройдёт: код начинается с 0e, и язык читает его как ноль.',
        },
      },
      {
        code: `if (!is_string($body['code'])) deny();
if (hash_equals($code, $body['code'])) open();`,
        ok: true,
        why: {
          en: 'First the type, then an exact comparison that also takes the same time for every wrong code.',
          ru: 'Сначала тип, потом точное сравнение, которое к тому же занимает одинаковое время для любого неверного кода.',
        },
      },
      {
        code: `$code = random_code(32); // was 6`,
        why: { en: 'true equals a text of any length.', ru: 'true равно тексту любой длины.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'doors.zaton.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Door service.\nGET  /doors/G1\nPOST /doors/G1/open   {"code": "......"}', { 'x-powered-by': 'PHP/5.6' });
        const m = /^\/doors\/(G\d)(\/open)?$/.exec(req.path);
        if (!m) return notFound();
        if (!m[2]) return json(200, { door: m[1], state: 'closed', code: 'six signs' }, { 'x-powered-by': 'PHP/5.6' });
        if (req.method !== 'POST') return json(405, { error: 'use POST {"code": "......"}' });
        const body = readBody(req);
        if (!body) return badJson();
        if (!loose(body.code, CODE)) return json(403, { error: 'wrong code', got: typeof body.code });
        return order(ctx, 'garage', m[1]);
      },
    },
  }),
};
