import { got } from '../steps';
import type { Axis } from '../../city/map';
import { toHex, xor } from '../../net/crc';
import { resolve } from '../../net/files';
import { json, notFound, text } from '../../net/http';
import { frame, receive } from '../radio';
import { pass } from '../../cities/sites/pass';
import type { Bus, Mission } from '../types';

const PAD = [0x6b, 0xe2, 0x19, 0xc4, 0x8d, 0x37];

// Junctions the snow ploughs of this mission use. None is on the player's route.
const HEARD: [string, Axis][] = [
  ['M-02', 'EW'],
  ['M-29', 'NS'],
  ['M-10', 'NS'],
  ['M-04', 'EW'],
];

export const keystream: Mission = {
  id: 'keystream',
  title: { en: 'The same tune twice', ru: 'Одна мелодия дважды' },
  weakness: { name: { en: 'Access rule bypass, then a reused key stream', ru: 'Обход правила доступа, затем повтор ключевого потока' }, cwe: 323 },
  chain: [
    { name: { en: 'Rule bypass by an alternate path', ru: 'Обход правила через другую запись пути' }, cwe: 41 },
    { name: { en: 'Reused key stream', ru: 'Повторное использование ключевого потока' }, cwe: 323 },
    { name: { en: 'Commands without authentication', ru: 'Команды без проверки отправителя' }, cwe: 345 },
  ],
  brief: {
    en: 'Kremen encrypts its radio, a checksum alone is not enough for them. The snow ploughs talk to the lights all night, and all you hear is noise. The base writes down what it sends, but the journal is closed to outsiders.',
    ru: 'В Кремне радио шифруют, одной контрольной суммы им мало. Снегоуборщики всю ночь говорят со светофорами, а в эфире слышен только шум. База записывает, что отправила, но журнал для посторонних закрыт.',
  },
  known: [
    { en: 'Base: {{http://plough.kremen.test/}}', ru: 'База: {{http://plough.kremen.test/}}' },
    { en: 'The air: {{sniff}}', ru: 'Эфир: {{sniff}}' },
    {
      en: 'New tool: {{xor HEX HEX}} adds two rows of bytes. Put each row in quotes',
      ru: 'Новый инструмент: {{xor HEX HEX}} складывает два ряда байтов. Каждый ряд бери в кавычки',
    },
  ],
  hints: [
    {
      en: 'The proxy closes {{/journal}}, compared as text. The app behind it tidies the path up first. How else can the same path be written?',
      ru: 'Прокси закрывает {{/journal}}, сравнивая как текст. А приложение за ним сначала приводит путь в порядок. Как ещё можно записать тот же путь?',
      done: got(/frame +a5 02 10 02/),
    },
    {
      en: '{{http://plough.kremen.test/./journal}} shows a frame before encryption. Put it over the same frame from the air with {{xor}}: what remains is the key stream, and it is the same for every frame.',
      ru: '{{http://plough.kremen.test/./journal}} показывает кадр до шифрования. Наложи его на тот же кадр из эфира через {{xor}}: останется ключевой поток, а он один на все кадры.',
    },
    {
      en: '{{K=$(xor "a5 02 10 02 ea 4a" "ce e0 09 c6 67 7d")}} keeps the stream.',
      ru: '{{K=$(xor "a5 02 10 02 ea 4a" "ce e0 09 c6 67 7d")}} сохранит поток.',
      done: got(/^6b e2 19 c4 8d 37$/m),
    },
    {
      en: 'With the stream you can encrypt a frame of your own. M-12 is 0c, count its checksum with {{crc a5 0c 10 02}} and send: {{bus send $(xor "$K" "a5 0c 10 02 $(crc a5 0c 10 02)")}}',
      ru: 'С потоком можно зашифровать свой кадр. M-12 — это 0c, сумму посчитай через {{crc a5 0c 10 02}} и отправь: {{bus send $(xor "$K" "a5 0c 10 02 $(crc a5 0c 10 02)")}}',
    },
  ],
  site: pass,
  route: ['E1', 'M-12', 'M-18', 'M-17', 'M-23', 'M-22', 'M-21', 'M-20', 'M-19', 'M-13', 'W2'],
  from: { kind: 'depot', name: { en: 'Snow ploughs', ru: 'Снегоуборка' } },
  to: { kind: 'villa', name: { en: 'Ski lodge', ru: 'Лыжная база' } },
  seed: 1,
  lesson: {
    en: 'A stream cipher is safe only while the stream is new each time. One known message gives you the stream, and with it you can read and write the rest. The frames also carried no signature, so the lights could not tell who had sent them.',
    ru: 'Потоковый шифр надёжен, только пока поток каждый раз новый. Одно известное сообщение отдаёт поток, и дальше можно и читать, и писать. Подписи в кадрах тоже не было, поэтому светофор не мог понять, кто их отправил.',
  },
  fix: {
    ask: { en: 'What should a radio frame look like?', ru: 'Каким должен быть кадр?' },
    options: [
      {
        code: `// a longer and secret stream
pad = sha512(PASSPHRASE)
frame = message ^ pad`,
        why: {
          en: 'Longer, but still the same for every frame. The same two lines undo it.',
          ru: 'Длиннее, но по-прежнему один на все кадры. Его снимут те же две строки.',
        },
      },
      {
        code: `// a stream per junction
pad = hmac(KEY, junction)
frame = message ^ pad`,
        why: {
          en: 'Two frames to one junction are enough, and flipping NS into EW needs no key at all.',
          ru: 'Хватит двух кадров одному перекрёстку, а чтобы превратить NS в EW, ключ не нужен вовсе.',
        },
      },
      {
        code: `nonce = counter++          // never repeats
frame = nonce | aes_gcm(KEY, nonce, message)
// receiver: tag must fit, nonce must grow`,
        ok: true,
        why: {
          en: 'The stream is new for every frame, the tag proves the sender, and the growing number kills a replay.',
          ru: 'Поток у каждого кадра новый, метка подтверждает отправителя, а растущий номер убивает повтор.',
        },
      },
    ],
  },
  create: () => {
    let clock = 0;
    const bus: Bus = {
      sniff() {
        const lines = HEARD.map(([id, axis], i) => {
          const at = `03:${String((14 + clock + i * 3) % 60).padStart(2, '0')}`;
          return `${at}  ${toHex(xor(frame(id, axis), PAD))}`;
        });
        clock += 12;
        return lines.join('\n');
      },
      send: (bytes, ctx) => receive(xor(bytes, PAD), ctx),
      aim: (_, id, axis) => xor(frame(id, axis), PAD),
    };
    return {
      bus,
      hosts: {
        'plough.kremen.test': (req) => {
          if (req.path === '/') return text(200, 'Snow plough base\n  /about\n  /journal   staff only');
          // The proxy compares text...
          if (req.path.toLowerCase().startsWith('/journal')) return json(403, { error: 'proxy: /journal is for staff' });
          // ...and the app behind it reads the path its own way.
          let path = req.path;
          try {
            path = resolve(decodeURIComponent(req.path));
          } catch {
            /* keep it as it came */
          }
          if (path === '/about') {
            return text(200, 'Frame: sync a5, junction number, command 10, phase (01 NS, 02 EW), CRC-16/CCITT of the first four bytes.\nEverything is encrypted before it goes on air: frame xor secret stream.');
          }
          if (path !== '/journal') return notFound();
          const [id, axis] = HEARD[0];
          return text(200, `03:14  plough 2 asks ${id} for ${axis}\n       frame     ${toHex(frame(id, axis))}\n       on air    encrypted, see the receiver\n03:17  plough 4 is stuck, sent for sand`);
        },
      },
    };
  },
};
