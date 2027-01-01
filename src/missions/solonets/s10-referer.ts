import { order, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { got, sent } from '../steps';
import type { Mission } from '../types';

const HOME = 'http://duty.solonets.test/desk';

export const referer: Mission = {
  id: 'referer',
  title: { en: 'Where are you from', ru: 'Ты откуда' },
  weakness: { name: { en: 'Trust in the Referer header', ru: 'Доверие к заголовку Referer' }, cwe: 293 },
  brief: {
    en: 'Two cameras on the way to the salt store. C1 hangs over a street and can be avoided. C2 hangs over the last junction, and there is no other way in. The duty desk runs the lights and can show a camera its own recording for 16 seconds. It takes orders only from people who come from its own page.',
    ru: 'На пути к соляному складу две камеры. C1 висит над улицей, её можно объехать. C2 смотрит на последний перекрёсток, и другого въезда нет. Дежурный пульт управляет светофорами и умеет на 16 секунд подсунуть камере её же запись. Приказы он берёт только у тех, кто пришёл с его собственной страницы.',
  },
  known: [
    { en: `The duty desk: {{${HOME}}}`, ru: `Дежурный пульт: {{${HOME}}}` },
    { en: 'A camera must start its recording before the car comes into the picture. After a start the keys under the map do it.', ru: 'Запись на камере включают до того, как машина въедет в кадр. После первого раза хватит кнопок под картой.' },
    { en: 'A click on a street closes it for the car, and the car looks for another way.', ru: 'Щелчок по улице закрывает её для машины, и машина ищет другой путь.' },
  ],
  hints: [
    { en: 'Try the order from the page as it is and read the refusal.', ru: 'Отправь приказ со страницы как есть и прочитай отказ.', done: got(/come from the desk/) },
    {
      en: 'When you follow a link, the browser says which page you were on. It does so in a header, and {{curl}} can send any header.',
      ru: 'Когда ты переходишь по ссылке, браузер сообщает, с какой страницы. Делает он это заголовком, а {{curl}} отправит любой.',
      done: sent(/\nreferer: /i),
    },
    {
      part: 'light',
      en: `{{curl -H "Referer: ${HOME}" -d "signal=M-08&phase=EW" http://duty.solonets.test/phase}}`,
      ru: `{{curl -H "Referer: ${HOME}" -d "signal=M-08&phase=EW" http://duty.solonets.test/phase}}`,
    },
    {
      part: 'camera',
      en: `{{curl -H "Referer: ${HOME}" -d "camera=C2" http://duty.solonets.test/loop}}`,
      ru: `{{curl -H "Referer: ${HOME}" -d "camera=C2" http://duty.solonets.test/loop}}`,
    },
  ],
  route: ['W1', 'M-08', 'M-09', 'M-10', 'M-11', 'M-12', 'M-19', 'M-20', 'M-21', 'E2'],
  from: { kind: 'market', name: { en: 'Spice shop', ru: 'Лавка специй' } },
  to: { kind: 'warehouse', name: { en: 'Salt store', ru: 'Соляной склад' } },
  seed: 5,
  gear: { detour: true, cameras: [{ id: 'C1', on: 'M-10:M-11' }, { id: 'C2', at: 'M-21' }] },
  lesson: {
    en: 'Referer is written by the visitor, like every other header. It is good for statistics. It says nothing about who is asking.',
    ru: 'Referer пишет сам посетитель, как и любой другой заголовок. Для статистики он годится, а о том, кто просит, не говорит ничего.',
  },
  fix: {
    ask: { en: 'How should the desk know its own people?', ru: 'Как пульту узнавать своих?' },
    options: [
      { code: `if (new URL(req.headers.referer).host !== 'duty.solonets.test')\n  return res.sendStatus(403)`, why: { en: 'The address is compared more strictly. It is still the visitor who writes it.', ru: 'Адрес сверяют строже. Пишет его по-прежнему сам посетитель.' } },
      { code: `if (!req.headers.referer && !req.headers.origin)\n  return res.sendStatus(403)`, why: { en: 'Two headers instead of one, and both come from outside.', ru: 'Заголовков стало два, и оба приходят снаружи.' } },
      { code: `const user = await sessions.find(req.cookies.sid)\nif (user?.role !== 'duty') return res.sendStatus(403)`, ok: true, why: { en: 'The server remembers who has signed in and looks it up by itself.', ru: 'Сервер сам помнит, кто вошёл, и сам это проверяет.' } },
    ],
  },
  create: () => ({
    hosts: {
      'duty.solonets.test': (req, ctx) => {
        if (/^\/(desk)?$/.test(req.path)) {
          return text(200, '<h1>Duty desk of Solonets</h1>\n<form method="post" action="/phase"> signal=M-08 phase=NS|EW </form>\n<form method="post" action="/loop"> camera=C2 </form>\n<p>The camera shows its last 4 seconds for 16 seconds.</p>');
        }
        if (req.path !== '/phase' && req.path !== '/loop') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        if (!/^http:\/\/duty\.solonets\.test\//.test(req.headers.referer ?? '')) return json(403, { error: 'come from the desk, please', yourPage: req.headers.referer ?? 'unknown' });
        const { signal, phase, camera } = readBody(req) ?? {};
        return req.path === '/phase' ? setPhase(ctx, String(signal), phase) : order(ctx, 'camera', String(camera));
      },
    },
  }),
};
