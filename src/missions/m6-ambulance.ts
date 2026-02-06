import { junctionId, junctions, type Axis } from '../city/map';
import { crc16, toHex, withCrc } from '../net/crc';
import { notFound, text } from '../net/http';
import type { Bus, Mission } from './types';

const SYNC = 0xa5;
const PRIORITY = 0x10;
const CODE = { NS: 0x01, EW: 0x02 } as const;

const number = (id: string) => Number(id.slice(1));

export function frame(id: string, axis: Axis): number[] {
  return withCrc([SYNC, number(id), PRIORITY, CODE[axis]]);
}

// Junctions the ambulances of this mission use. None is on the player's route.
const HEARD: [string, Axis][] = [
  [junctionId(3, 0), 'NS'],
  [junctionId(2, 0), 'NS'],
  [junctionId(1, 0), 'NS'],
  [junctionId(3, 5), 'EW'],
];

function bus(): Bus {
  let clock = 0;
  return {
    sniff() {
      const lines = HEARD.map(([id, axis], i) => {
        const at = String(clock + i * 3).padStart(3, '0');
        return `+${at}s  ${toHex(frame(id, axis))}   ambulance 3 -> ${id}, ${axis}`;
      });
      clock += 15;
      return lines.join('\n');
    },
    send(bytes, ctx) {
      if (bytes.length !== 6) return `dropped: 6 bytes expected, got ${bytes.length}`;
      if (bytes[0] !== SYNC) return 'dropped: no sync byte';
      const crc = crc16(bytes.slice(0, 4));
      if (bytes[4] !== crc >> 8 || bytes[5] !== (crc & 0xff)) return 'dropped: bad checksum';
      if (bytes[2] !== PRIORITY) return 'dropped: unknown command';
      const axis = bytes[3] === CODE.NS ? 'NS' : bytes[3] === CODE.EW ? 'EW' : null;
      if (!axis) return 'dropped: unknown phase';
      const junction = junctions[bytes[1] - 1];
      if (!junction || !ctx.force(junction.id, axis)) return 'no answer: nobody has this number';
      return `${junction.id}: priority accepted, ${axis} for 12 s`;
    },
    aim: (_, id, axis) => frame(id, axis),
  };
}

export const ambulance: Mission = {
  id: 'ambulance',
  title: { en: 'Ambulance on the air', ru: 'Скорая в эфире' },
  weakness: {
    name: { en: 'Unauthenticated radio commands', ru: 'Радиокоманды без проверки отправителя' },
    cwe: 345,
  },
  brief: {
    en: 'Ambulances ask lights for priority over short range radio. There is no login and no web page here, only bytes in the air. You have an adapter that can listen and talk.',
    ru: 'Скорые просят у светофоров приоритет по радио ближнего действия. Ни входа, ни страницы здесь нет, только байты в эфире. У тебя есть адаптер, который умеет слушать и говорить.',
  },
  known: [
    { en: '{{sniff}} listens, {{bus send HEX}} transmits, {{crc HEX}} counts a checksum', ru: '{{sniff}} слушает, {{bus send HEX}} передаёт, {{crc HEX}} считает контрольную сумму' },
    { en: 'Tender papers: {{http://depot.veresk.test/radio.txt}}', ru: 'Документы с тендера: {{http://depot.veresk.test/radio.txt}}' },
  ],
  hints: [
    {
      en: 'Compare the frames you hear byte by byte. The first is always the same, the second follows the junction number in hex.',
      ru: 'Сравни услышанные кадры побайтно. Первый байт всегда один и тот же, второй — номер перекрёстка в hex.',
    },
    {
      en: 'Change the junction and the light drops the frame because of the last two bytes. A checksum has no secret in it: count a new one.',
      ru: 'Поменяешь перекрёсток, и светофор отбросит кадр из-за двух последних байтов. В контрольной сумме нет секрета: посчитай новую.',
    },
    {
      en: 'J31 is 1f, NS is 01. Run {{crc a5 1f 10 01}} and append the two bytes: {{bus send a5 1f 10 01 .. ..}}',
      ru: 'J31 — это 1f, NS — это 01. Выполни {{crc a5 1f 10 01}} и допиши два байта: {{bus send a5 1f 10 01 .. ..}}',
    },
  ],
  route: ['S2', 'J31', 'J24', 'J25', 'J18', 'J19', 'J12', 'J13', 'J14', 'E1'],
  seed: 76,
  lesson: {
    en: 'A checksum catches noise, not people: anyone can count it. The frames also had no counter, so even a plain recording would have worked again. Look for both in any radio, bus or webhook protocol.',
    ru: 'Контрольная сумма ловит помехи, а не людей: посчитать её может кто угодно. К тому же в кадрах нет счётчика, и сработал бы даже обычный повтор записи. Ищи и то и другое в любом протоколе: радио, шина, вебхук.',
  },
  fix: {
    ask: { en: 'What should the frame carry?', ru: 'Что должно быть в кадре?' },
    options: [
      {
        code: `frame = junction | command | crc32(junction | command)`,
        why: {
          en: 'A longer checksum is still a public formula with no secret.',
          ru: 'Сумма стала длиннее, но это всё та же открытая формула без секрета.',
        },
      },
      {
        code: `frame = junction | command | counter
      | hmac(vehicle_key, junction | command | counter)
// receiver: counter must grow`,
        ok: true,
        why: {
          en: 'Without the key the code cannot be made, and the counter makes a recorded frame useless.',
          ru: 'Без ключа такой код не посчитать, а счётчик делает записанный кадр бесполезным.',
        },
      },
      {
        code: `frame = aes(shared_key, junction | command)`,
        why: {
          en: 'Reading gets harder, replaying does not: record the encrypted frame and send it again.',
          ru: 'Прочитать стало труднее, а повторить нет: запиши зашифрованный кадр и отправь ещё раз.',
        },
      },
    ],
  },
  create: () => ({
    bus: bus(),
    hosts: {
      'depot.veresk.test': (req) =>
        req.path === '/radio.txt'
          ? text(
              200,
              `Priority radio, tender annex 4
byte 0     sync
byte 1     junction number
byte 2     command
byte 3     requested phase
byte 4-5   CRC-16/CCITT of bytes 0-3, high byte first
"The checksum ensures that only valid requests are accepted."`,
            )
          : notFound(),
    },
  }),
};
