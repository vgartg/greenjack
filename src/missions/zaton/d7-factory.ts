import { got } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text, type Req, type Res } from '../../net/http';
import type { Ctx, Mission } from '../types';

const DEVICES: Record<string, { serial: string; what: string }> = {
  'bridge-3.zaton.test': { serial: '58213', what: 'bridge B3' },
  'garage-1.zaton.test': { serial: '40976', what: 'garage door G1' },
};

function device(name: string, req: Req, ctx: Ctx): Res {
  const { serial, what } = DEVICES[name];
  if (req.path === '/') {
    return text(200, `SKOBA industrial controller\nattached to: ${what}\nserial no. ${serial}\nfirmware 4.0, manual: /manual.txt\n\nPOST /run   pin`);
  }
  if (req.path === '/manual.txt') {
    return text(
      200,
      'SKOBA, short manual\n1. Fix the controller to the wall.\n2. The factory PIN is the serial number read backwards.\n3. Change the PIN. (Page missing.)',
    );
  }
  if (req.path !== '/run') return notFound();
  if (req.method !== 'POST') return json(405, { error: 'use POST pin=.....' });
  if (String(readBody(req)?.pin ?? '') !== [...serial].reverse().join('')) return json(403, { error: 'wrong PIN' });
  return name[0] === 'b' ? order(ctx, 'bridge', 'B3') : order(ctx, 'garage', 'G1');
}

export const factory: Mission = {
  id: 'factory',
  title: { en: 'Made by the same hands', ru: 'Одних рук дело' },
  weakness: { name: { en: 'Password made from the serial number', ru: 'Пароль из серийного номера' }, cwe: 1391 },
  brief: {
    en: 'First over the bridge, then into the garage. One trick alone will not do: from the far bank patrols come round, and at the garage they must be far enough not to see you turn in. Both machines come from the same factory.',
    ru: 'Сначала через мост, потом в гараж. Одного фокуса мало: патрули объедут и по другому берегу, а у гаража они должны быть достаточно далеко, чтобы не увидеть, куда ты свернул. Обе машины собрали на одном заводе.',
  },
  known: [
    { en: 'Bridge B3: {{http://bridge-3.zaton.test/}}', ru: 'Мост B3: {{http://bridge-3.zaton.test/}}' },
    { en: 'Garage G1: {{http://garage-1.zaton.test/}}', ru: 'Гараж G1: {{http://garage-1.zaton.test/}}' },
    {
      en: 'Raise the bridge right behind the car, open the door when it comes near.',
      ru: 'Мост разводи сразу за машиной, дверь открывай, когда она подъезжает.',
    },
  ],
  hints: [
    {
      en: 'Both pages tell you more about themselves than they should. Is there anything to read about this make?',
      ru: 'Обе страницы рассказывают о себе больше, чем стоило бы. А есть ли что почитать про эту марку?',
      done: got(/read backwards/),
    },
    {
      en: '{{http://bridge-3.zaton.test/manual.txt}} explains how the factory chooses the PIN. The serial number is on the front page.',
      ru: '{{http://bridge-3.zaton.test/manual.txt}} объясняет, как завод выбирает PIN. Серийный номер написан на первой странице.',
    },
    {
      en: '{{curl -d "pin=31285" http://bridge-3.zaton.test/run}}',
      ru: '{{curl -d "pin=31285" http://bridge-3.zaton.test/run}}',
      part: 'bridge',
    },
    {
      en: '{{curl -d "pin=67904" http://garage-1.zaton.test/run}}',
      ru: '{{curl -d "pin=67904" http://garage-1.zaton.test/run}}',
      part: 'garage',
    },
  ],
  route: ['E0', 'M-06', 'M-12', 'M-18', 'M-17', 'M-23', 'M-22', 'M-21', 'M-27', 'M-26', 'S1'],
  from: { kind: 'bank', name: { en: 'Port Bank', ru: 'Портбанк' } },
  to: { kind: 'warehouse', name: { en: 'Fish store', ru: 'Рыбный склад' } },
  seed: 8,
  chase: { patrols: [{ gate: 'S5', after: 2 }, { gate: 'W4', after: 4 }, { gate: 'N2', after: 7 }] },
  gear: {
    bridges: [{ id: 'B3', street: 'M-12:M-18' }],
    garage: { id: 'G1', after: 'M-23', name: { en: 'Old garage', ru: 'Старый гараж' } },
  },
  lesson: {
    en: 'A password that can be worked out from a label is a public one. Routers, cameras and door controllers really do ship like this. When you have opened one device, look for its brothers: the same factory has made the same choice.',
    ru: 'Пароль, который вычисляется по наклейке, — это открытый пароль. Роутеры, камеры и контроллеры дверей и правда так поставляют. Открыв одно устройство, ищи его братьев: тот же завод сделал тот же выбор.',
  },
  fix: {
    ask: { en: 'What should the factory do?', ru: 'Что делать заводу?' },
    options: [
      {
        code: `pin = crc32(serial + 'SKOBA')`,
        why: {
          en: 'One person takes the firmware apart, and the recipe is on a forum by the evening. This has happened to many routers.',
          ru: 'Кто-нибудь один разберёт прошивку, и к вечеру рецепт будет на форуме. Со многими роутерами так и вышло.',
        },
      },
      {
        code: `pin = randomDigits(10)       // printed on a card in the box
if (device.pin === device.factoryPin) refuseToRun()`,
        ok: true,
        why: {
          en: 'The PIN has nothing to do with the label, and the device does not start working until somebody has set their own.',
          ru: 'PIN никак не связан с наклейкой, и устройство не заработает, пока кто-то не задаст свой.',
        },
      },
      {
        code: `// front page: do not show the serial number`,
        why: { en: 'It is still on the case, on the invoice and in the network name.', ru: 'Он останется на корпусе, в накладной и в имени в сети.' },
      },
    ],
  },
  create: () => ({
    hosts: Object.fromEntries(Object.keys(DEVICES).map((name) => [name, (req: Req, ctx: Ctx) => device(name, req, ctx)])),
  }),
};
