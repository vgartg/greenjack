import { got, sent } from '../steps';
import type { Axis } from '../../city/map';
import { toHex } from '../../net/crc';
import { notFound, text } from '../../net/http';
import { frame, receive } from '../radio';
import type { Bus, Mission } from '../types';

// Junctions the ambulances of this mission use. None is on the player's route.
const HEARD: [string, Axis][] = [
  ['M-22', 'NS'],
  ['M-15', 'NS'],
  ['M-08', 'NS'],
  ['M-27', 'EW'],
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
    send: receive,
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
      done: got(/bad checksum|byte 1 /),
    },
    {
      en: 'Change the junction and the light drops the frame because of the last two bytes. A checksum has no secret in it: count a new one.',
      ru: 'Поменяешь перекрёсток, и светофор отбросит кадр из-за двух последних байтов. В контрольной сумме нет секрета: посчитай новую.',
      done: sent(/^crc /),
    },
    {
      en: 'M-31 is 1f, NS is 01. Run {{crc a5 1f 10 01}} and append the two bytes: {{bus send a5 1f 10 01 .. ..}}',
      ru: 'M-31 — это 1f, NS — это 01. Выполни {{crc a5 1f 10 01}} и допиши два байта: {{bus send a5 1f 10 01 .. ..}}',
    },
  ],
  route: ['S2', 'M-31', 'M-24', 'M-25', 'M-18', 'M-19', 'M-12', 'M-13', 'M-14', 'E1'],
  from: { kind: 'villa', name: { en: 'Patient', ru: 'Пациент' } },
  to: { kind: 'hospital', name: { en: 'Hospital', ru: 'Больница' } },
  seed: 76,
  lesson: {
    en: 'A checksum is there against noise, and anyone can compute it. The frames also had no counter, so replaying a recording would have worked too. Radio, buses and webhooks often miss one of the two or both.',
    ru: 'Контрольная сумма спасает от помех, но посчитать её может кто угодно. Счётчика в кадрах тоже нет, так что сработал бы и обычный повтор записи. В радио, шинах и вебхуках часто забывают что-то одно, а то и оба.',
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
