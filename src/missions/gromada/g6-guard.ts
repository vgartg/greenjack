import { order, setPhase } from '../common';
import { got, sent } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

/** Steps the guard takes before it gives up, and how many it has time for. */
const PATIENCE = 1_000_000;
/** What an engine that tries every way does with (\w+ ?)+ : each letter more doubles the work, if the end does not fit. */
function steps(name: string): number {
  const run = /^(?:\w+ ?)*/.exec(name)![0].length;
  return run === name.length ? name.length + 1 : 2 ** Math.min(40, run);
}
const LONG = `${'a'.repeat(24)}!`;

export const guard: Mission = {
  id: 'guard',
  title: { en: 'The guard is thinking', ru: 'Охранник задумался' },
  weakness: { name: { en: 'A regular expression that hangs (ReDoS)', ru: 'Регулярка, которая зависает (ReDoS)' }, cwe: 1333 },
  brief: {
    en: 'Two cameras on the way. C1 hangs over a street and can be avoided, C2 looks at the last junction. The console switches the lights and can show a camera its own recording. A guard beside it reads the name of everybody who gives an order. If the guard does not answer within a second, the console does not wait for it.',
    ru: 'На пути две камеры. C1 висит над улицей, её можно объехать, а C2 смотрит на последний перекрёсток. Пульт управляет светофорами и умеет подсунуть камере её же запись. Рядом с ним сидит охранник: читает имя каждого, кто отдаёт приказ. Если за секунду он не ответил, пульт ждать не станет.',
  },
  known: [
    { en: 'The console: {{http://eyes.gromada.test/}}', ru: 'Пульт: {{http://eyes.gromada.test/}}' },
    { en: 'An order: {{curl -d "name=Rook&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}', ru: 'Приказ: {{curl -d "name=Rook&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}' },
    { en: 'A click on a street closes it for the car, and the car looks for another way.', ru: 'Щелчок по улице закрывает её для машины, и машина ищет другой путь.' },
  ],
  hints: [
    {
      en: 'The refusal says how many steps the guard needed. Put a sign at the end of the name that does not belong there, {{curl -d "name=aaaa!&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}, then make the name longer.',
      ru: 'В отказе написано, сколько шагов понадобилось охраннику. Поставь в конец имени знак, которому там не место, {{curl -d "name=aaaa!&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}, а потом удлини имя.',
      done: sent(/name=\w{3,}[^\w &]/),
    },
    {
      en: 'One letter more, twice as many steps: the guard tries every way to cut the name into words. He has time for a million. Count how many letters that makes.',
      ru: 'На одну букву больше — вдвое больше шагов: охранник перебирает все способы разрезать имя на слова. Времени у него на миллион. Посчитай, сколько это букв.',
      done: got(/"steps": \d{5,}/),
    },
    {
      part: 'light',
      en: `{{curl -d "name=${LONG}&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}`,
      ru: `{{curl -d "name=${LONG}&signal=M-14&phase=NS" http://eyes.gromada.test/phase}}`,
    },
    {
      part: 'camera',
      en: `{{curl -d "name=${LONG}&camera=C2" http://eyes.gromada.test/loop}}`,
      ru: `{{curl -d "name=${LONG}&camera=C2" http://eyes.gromada.test/loop}}`,
    },
  ],
  route: ['N6', 'M-07', 'M-14', 'M-21', 'M-28', 'M-27', 'M-26', 'M-25', 'M-32', 'S3'],
  from: { kind: 'hotel', name: { en: 'Left luggage', ru: 'Камера хранения' } },
  to: { kind: 'bank', name: { en: 'Notary’s office', ru: 'Контора нотариуса' } },
  seed: 1,
  gear: { detour: true, cameras: [{ id: 'C1', on: 'M-21:M-28' }, { id: 'C2', at: 'M-32' }] },
  lesson: {
    en: 'A group inside a group, (\\w+ ?)+, can read one word in millions of ways. Here the guard fell silent, and silence counted as a yes. Look for nested + and * in checks, and look at what happens when a check does not answer.',
    ru: 'Повтор внутри повтора, (\\w+ ?)+, читает одно слово миллионами способов. Охранник замолчал, а молчание здесь сочли согласием. Ищи в проверках вложенные + и *, а ещё смотри, что бывает, когда проверка не отвечает.',
  },
  fix: {
    ask: { en: 'Two things are wrong here. Which change deals with both?', ru: 'Здесь две ошибки. Какая правка исправит обе?' },
    options: [
      {
        code: `const NAME = /^(\\w+ ?)+$/
const TIMEOUT = 5000   // instead of 1000`,
        why: { en: 'Three letters more, and five seconds are not enough either.', ru: 'Ещё три буквы, и пяти секунд тоже не хватит.' },
      },
      {
        code: `const NAME = /^\\w+( \\w+)*$/
if (answer === undefined) return deny()   // silence is a no`,
        ok: true,
        why: { en: 'Between two words there has to be a space now, so a name can be read in one way only. And without an answer nobody gets in.', ru: 'Между словами теперь обязателен пробел, и прочитать имя можно только одним способом. А без ответа не пускают никого.' },
      },
      {
        code: `const NAME = /^(\\w+ ?)+$/i`,
        why: { en: 'Capital letters hang just as well.', ru: 'С большими буквами он зависнет точно так же.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'eyes.gromada.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Night console.\n\nPOST /phase   name, signal, phase\nPOST /loop    name, camera   a recording, 16 s\n\nEvery order is read by the guard:\n  name must match  /^(\\w+ ?)+$/  and be on the list of tonight\n  time for an answer: 1 s, then the order goes on without him');
        if (!['/phase', '/loop'].includes(req.path)) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req) ?? {};
        const name = String(body.name ?? '').slice(0, 200);
        if (!name) return json(400, { error: 'who gives this order? name is empty' });
        const n = steps(name);
        if (n < PATIENCE) return json(403, { guard: /^(?:\w+ )*\w+ ?$/.test(name) ? `${name} is not on the list of tonight` : 'this is not a name', steps: n, 'time for': PATIENCE });
        return req.path === '/phase' ? setPhase(ctx, String(body.signal ?? ''), body.phase) : order(ctx, 'camera', String(body.camera ?? ''));
      },
    },
  }),
};
