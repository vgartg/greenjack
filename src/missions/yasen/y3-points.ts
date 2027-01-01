import { got, sent } from '../steps';
import { toHex } from '../../net/crc';
import { notFound, text } from '../../net/http';
import type { Bus, Ctx, Mission } from '../types';

const START = 0x7e;
const SET = 0x20;
const [STRAIGHT, TURN] = [0x00, 0x01];

const sum = (bytes: number[]) => bytes.reduce((a, b) => a ^ b, 0);
const frame = (points: number, way: number, count: number) => {
  const body = [START, points, SET, way, count];
  return [...body, sum(body)];
};

/** What is in the air all evening: trams that go straight on. */
const HEARD = [[1, 0x41], [2, 0x42], [3, 0x43], [1, 0x44]];

function bus(): Bus {
  const used = HEARD.map(([, count]) => count);
  let clock = 0;
  return {
    sniff() {
      const lines = HEARD.map(([points, count], i) => `+${String(clock + i * 9).padStart(3, '0')}s  ${toHex(frame(points, STRAIGHT, count))}   tram -> Y${points}, straight on`);
      clock += 36;
      return lines.join('\n');
    },
    send(bytes: number[], ctx: Ctx) {
      if (bytes.length !== 6) return `dropped: 6 bytes expected, got ${bytes.length}`;
      if (bytes[0] !== START) return 'dropped: no start byte';
      if (sum(bytes)) return 'dropped: bad checksum';
      if (bytes[2] !== SET) return 'dropped: unknown command';
      if (used.includes(bytes[4])) return `dropped: count ${toHex([bytes[4]])} was heard before`;
      if (bytes[3] === STRAIGHT) return `Y${bytes[1]}: straight on, as they are`;
      if (bytes[3] !== TURN) return 'dropped: unknown way';
      const outcome = ctx.act('tram', `Y${bytes[1]}`);
      if (outcome === 'none') return 'no answer: these points are locked by hand';
      if (outcome === 'busy') return `Y${bytes[1]}: no tram in front of the points, try again later`;
      used.push(bytes[4]);
      if (used.length > 40) used.shift();
      return `Y${bytes[1]}: points thrown, the tram turns off and stops for 14 s`;
    },
    aim(old, id) {
      let count = old[4];
      do count = (count + 1) & 0xff;
      while (used.includes(count));
      return frame(Number(id.slice(1)), TURN, count);
    },
  };
}

export const points: Mission = {
  id: 'points',
  title: { en: 'Throw the points', ru: 'Переведи стрелку' },
  weakness: { name: { en: 'A checksum in place of a signature', ru: 'Контрольная сумма вместо подписи' }, cwe: 345 },
  brief: {
    en: 'The driver of a tram throws the points by radio. Send the tram round the corner right behind the car: it will stand across the junction, and the patrol after you will stand in front of it. Do not bring anybody home: if a patrol is within twelve tiles when the car turns in, they know the house.',
    ru: 'Вагоновожатый переводит стрелки по радио. Отправь трамвай в поворот сразу за машиной: он встанет поперёк перекрёстка, а погоня встанет перед ним. Не приведи никого домой: если в эту минуту патруль ближе двенадцати клеток, дом они запомнят.',
  },
  known: [
    { en: '{{sniff}} listens, {{bus send HEX}} transmits, {{xor "HEX" "HEX"}} counts', ru: '{{sniff}} слушает, {{bus send HEX}} передаёт, {{xor "HEX" "HEX"}} считает' },
    { en: 'The sheet from the depot: {{http://depot.yasen.test/points.txt}}', ru: 'Листок из депо: {{http://depot.yasen.test/points.txt}}' },
    { en: 'Points Y1 are at M-15. The tram waits in front of them, a new one comes in half a minute.', ru: 'Стрелка Y1 — на M-15. Трамвай ждёт перед ней, следующий подходит через полминуты.' },
  ],
  hints: [
    {
      en: 'Listen and compare. The second byte is the number of the points, the fourth the way, the fifth grows with every frame. A recording will not do: a count that was heard is dropped.',
      ru: 'Послушай и сравни. Второй байт — номер стрелки, четвёртый — направление, пятый растёт с каждым кадром. Запись не поможет: счётчик, который уже слышали, отбрасывают.',
      done: got(/dropped: (bad checksum|count)/),
    },
    {
      en: 'The last byte is all the others XORed together, as the sheet says. So whatever you change by XOR in one byte, change in the last one too. There is no secret in it.',
      ru: 'Последний байт — это XOR всех остальных, так и написано в листке. Значит, что изменишь через XOR в одном байте, измени и в последнем. Никакого секрета в нём нет.',
      done: sent(/^xor /),
    },
    {
      en: 'Y1, to the side, with a fresh count: {{xor "7e 01 20" "01 50 00"}} gives 7f 51 20, and 7f ^ 51 ^ 20 = 0e. {{bus send 7e 01 20 01 50 0e}}',
      ru: 'Y1, в сторону, со свежим счётчиком: {{xor "7e 01 20" "01 50 00"}} даёт 7f 51 20, а 7f ^ 51 ^ 20 = 0e. {{bus send 7e 01 20 01 50 0e}}',
    },
  ],
  route: ['N2', 'M-03', 'M-09', 'M-15', 'M-21', 'M-27', 'M-28', 'M-29', 'S4'],
  from: { kind: 'museum', name: { en: 'Museum', ru: 'Музей' } },
  to: { kind: 'villa', name: { en: 'Grandmother', ru: 'Бабушка' } },
  seed: 25,
  chase: { patrols: [{ gate: 'N0', after: 2 }], unseen: 12 },
  gear: { tram: 'Y1' },
  lesson: {
    en: 'The count keeps out recordings, and that is more than many radios do. But whoever can work out the checksum can write a frame that was never sent, with any count they like. Count and key belong together: one against repeats, the other against strangers.',
    ru: 'Счётчик защищает от записи, и это больше, чем умеют многие радиосистемы. Но кто может посчитать сумму, тот напишет кадр, которого никогда не было, с любым счётчиком. Счётчик и ключ нужны вместе: один от повторов, другой от чужих.',
  },
  fix: {
    ask: { en: 'What should the points check?', ru: 'Что должна проверять стрелка?' },
    options: [
      {
        code: `if (crc32(frame.body) !== frame.sum) drop()`,
        why: { en: 'A longer sum, and still a formula from a book.', ru: 'Сумма длиннее, но это всё та же формула из учебника.' },
      },
      {
        code: `if (frame.count <= last) drop()
if (!equal(cmac(key, frame.body), frame.mac)) drop()
last = frame.count`,
        ok: true,
        why: {
          en: 'Without the key nobody can make the code, and the count is inside what the code covers.',
          ru: 'Без ключа код не посчитать, а счётчик входит в то, что этим кодом закрыто.',
        },
      },
      {
        code: `if (frame.count !== last + 1) drop()`,
        why: { en: 'The next number is easy to guess: one more than the last you have heard.', ru: 'Следующий номер угадать легко: на один больше последнего услышанного.' },
      },
    ],
  },
  create: () => ({
    bus: bus(),
    hosts: {
      'depot.yasen.test': (req) =>
        req.path === '/points.txt'
          ? text(200, 'POINTS BY RADIO, for drivers and fitters\n\nbyte 1   start, 7e\nbyte 2   number of the points\nbyte 3   command, 20 = set\nbyte 4   way, 00 straight on, 01 to the side\nbyte 5   count, never the same twice\nbyte 6   check: all bytes before it, XOR\n\nA frame with a wrong check is noise.')
          : notFound(),
    },
  }),
};

