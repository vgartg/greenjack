import { order } from '../common';
import { got, sent } from '../steps';
import { json, notFound, text } from '../../net/http';
import type { Mission } from '../types';

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export const spelling: Mission = {
  id: 'spelling',
  title: { en: 'Spelled differently', ru: 'Пишется иначе' },
  weakness: { name: { en: 'Access decided by an address that was not decoded', ru: 'Доступ решают по нерасшифрованному адресу' }, cwe: 647 },
  brief: {
    en: 'The department of roads has sent everybody to one street behind the ring, and nothing moves there. Over the street hangs board T1. In front of the boards stands a gatekeeper who reads the address of every request and lets nobody from outside into /control.',
    ru: 'Дорожный департамент отправил весь город на одну улицу за кольцом, и там всё стоит. Над улицей висит табло T1. Перед табло стоит привратник: он читает адрес каждого запроса и никого снаружи не пускает в /control.',
  },
  known: [
    { en: 'The boards: {{http://boards.gromada.test/}}', ru: 'Табло: {{http://boards.gromada.test/}}' },
    { en: 'What is asked for: {{curl -X POST http://boards.gromada.test/control/boards/T1}}', ru: 'Что хочется сделать: {{curl -X POST http://boards.gromada.test/control/boards/T1}}' },
    { en: 'The board keeps the town out for 20 seconds. Cars already in the street need time to leave, so you can switch it before the start.', ru: 'Табло держит город 20 секунд. Тем, кто уже на улице, нужно время разъехаться, так что переключать можно ещё до выезда.' },
  ],
  hints: [
    {
      en: 'Send the order and read who has refused it. The gatekeeper and the boards are two different programs.',
      ru: 'Отправь приказ и прочитай, кто отказал. Привратник и табло — это две разные программы.',
      done: got(/gatekeeper: \/control/),
    },
    {
      en: 'In an address any letter may be written as % and its number. The boards turn it back into a letter. Does the gatekeeper? {{url encode /}} shows how it looks.',
      ru: 'В адресе любую букву можно записать как % и её номер. Табло превратят это обратно в букву. А привратник? {{url encode /}} покажет, как это выглядит.',
      done: sent(/%[0-9a-f]{2}/i),
    },
    {
      en: 'The letter c is %63: {{curl -X POST http://boards.gromada.test/%63ontrol/boards/T1}}',
      ru: 'Буква c — это %63: {{curl -X POST http://boards.gromada.test/%63ontrol/boards/T1}}',
    },
  ],
  route: ['W2', 'M-15', 'M-16', 'M-23', 'M-24', 'M-25', 'M-32', 'S3'],
  from: { kind: 'villa', name: { en: 'Lift house', ru: 'Дом лифтёра' } },
  to: { kind: 'warehouse', name: { en: 'Lift depot', ru: 'Склад лифтов' } },
  seed: 1,
  limit: 50,
  gear: { signs: [{ id: 'T1', street: 'M-23:M-24' }], flood: 'M-23:M-24' },
  lesson: {
    en: 'The gatekeeper compared letters, the boards understood a meaning. Where a proxy guards an address, write it in other ways: %63, //control, /./control, /CONTROL, and see whether one of them is let through.',
    ru: 'Привратник сравнивал буквы, а табло понимали смысл. Если адрес охраняет прокси, запиши его иначе: %63, //control, /./control, /CONTROL, и посмотри, не пропустят ли один из вариантов.',
  },
  fix: {
    ask: { en: 'Who should decide, and about what?', ru: 'Кто должен решать и о чём?' },
    options: [
      {
        code: `deny  /control
deny  /%63ontrol`,
        why: { en: 'Seven letters, each can be written in two ways. There are a hundred and twenty-six spellings left.', ru: 'Семь букв, каждую можно записать двумя способами. Осталось ещё сто двадцать шесть вариантов.' },
      },
      {
        code: `// in the boards themselves, after the address is decoded
router.use('/control', (req, res, next) =>
  req.staff ? next() : res.sendStatus(403))`,
        ok: true,
        why: { en: 'The check stands where the address is understood, so every spelling comes to the same door.', ru: 'Проверка стоит там, где адрес уже поняли, и любое написание приводит к одной и той же двери.' },
      },
      {
        code: `deny  any address with more than one %`,
        why: { en: 'One is enough.', ru: 'Одного хватит.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'boards.gromada.test': (req, ctx) => {
        // The gatekeeper: letter by letter.
        if (req.path.startsWith('/control')) return text(403, 'gatekeeper: /control is closed from outside');
        // And the program behind it.
        const path = decode(req.path).replace(/\/(\.?\/)+/g, '/');
        if (path === '/') return text(200, 'Boards over the streets.\n\nGET  /boards                what they say\nPOST /control/boards/T1     "closed, go round", for 20 s\n\nIn front: gatekeeper 2.1, rule: deny /control\nBehind it: boards 5.0. It trusts the gatekeeper.');
        if (path === '/boards') return json(200, [{ id: 'T1', street: 'M-23:M-24', text: 'ALL THIS WAY' }]);
        const id = /^\/control\/boards\/(\w+)$/.exec(path)?.[1];
        if (!id) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        return order(ctx, 'sign', id);
      },
    },
  }),
};
