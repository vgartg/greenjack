import { got } from '../steps';
import { setPhase } from '../common';
import { json, makeReq, notFound, text } from '../../net/http';
import type { Host, Mission } from '../types';

const CTRL_IP = '10.20.0.2';

export const camera: Mission = {
  id: 'camera',
  title: { en: 'Ask the camera', ru: 'Попроси камеру' },
  weakness: { name: { en: 'Server-side request forgery (SSRF)', ru: 'Подделка запросов от сервера (SSRF)' }, cwe: 918 },
  brief: {
    en: 'The signal controller sits in a closed network and trusts everyone who can reach it. You cannot reach it. But the city also has a public page with street cameras, and that server has a foot in both networks.',
    ru: 'Контроллер светофоров стоит в закрытой сети и верит всем, кто смог до него добраться. Ты не можешь. Но у города есть открытая страница с уличными камерами, и её сервер стоит одной ногой в каждой сети.',
  },
  known: [
    {
      en: 'Snapshot: {{http://cams.veresk.test/snapshot?url=http://cam-04.lan/frame}}',
      ru: 'Снимок: {{http://cams.veresk.test/snapshot?url=http://cam-04.lan/frame}}',
    },
    { en: 'Status: {{http://cams.veresk.test/status}}', ru: 'Состояние: {{http://cams.veresk.test/status}}' },
  ],
  hints: [
    {
      en: 'Who downloads the picture, you or the server? Look at {{/status}} to see what else lives next to the cameras.',
      ru: 'Кто скачивает картинку: ты или сервер? Посмотри в {{/status}}, кто ещё живёт рядом с камерами.',
      done: got(/ctrl\.lan +10\.20\.0\.2/),
    },
    {
      en: 'The name ctrl.lan is blocked, but a machine has more than a name. And mind the & in the inner address: without encoding, it belongs to the outer one.',
      ru: 'Имя ctrl.lan заблокировано, но у машины есть не только имя. И следи за & во внутреннем адресе: без кодирования он достанется внешнему.',
      done: got(/signal controller\nGET|need node and phase/),
    },
    {
      en: `{{curl "http://cams.veresk.test/snapshot?url=http://${CTRL_IP}/set?node=M-07%26phase=NS"}}`,
      ru: `{{curl "http://cams.veresk.test/snapshot?url=http://${CTRL_IP}/set?node=M-07%26phase=NS"}}`,
    },
  ],
  route: ['N6', 'M-07', 'M-14', 'M-21', 'M-28', 'M-27', 'M-26', 'M-33', 'M-32', 'M-31', 'M-30', 'S1'],
  from: { kind: 'office', name: { en: 'Studio', ru: 'Студия' } },
  to: { kind: 'warehouse', name: { en: 'Archive', ru: 'Архив' } },
  seed: 87,
  lesson: {
    en: 'The server went where you told it to, with its own access. Any feature that takes a URL deserves this test: previews, webhooks, imports, PDF export. Blocking names does not help, since one machine has many addresses.',
    ru: 'Сервер сходил туда, куда ты сказал, со своими правами. Так стоит проверять любую функцию, которая принимает URL: превью, вебхуки, импорт, экспорт в PDF. Запрет по именам не спасает: у одной машины много адресов.',
  },
  fix: {
    ask: { en: 'How should the snapshot page pick a camera?', ru: 'Как странице снимков выбирать камеру?' },
    options: [
      {
        code: `if (url.includes('ctrl.lan') || url.includes('${CTRL_IP}'))
  return forbidden()
return fetch(url)`,
        why: {
          en: 'The same address can be written as a decimal number, in IPv6, or behind a redirect or your own domain.',
          ru: 'Тот же адрес можно записать одним числом, в IPv6, спрятать за редиректом или за своим доменом.',
        },
      },
      {
        code: `if (!url.startsWith('http://cam')) return forbidden()
return fetch(url)`,
        why: {
          en: 'http://cam.attacker.example starts with that too, and can redirect anywhere.',
          ru: 'http://cam.attacker.example тоже так начинается и может перенаправить куда угодно.',
        },
      },
      {
        code: `const camera = CAMERAS[req.query.id]
if (!camera) return notFound()
return fetch(camera.url, { redirect: 'error' })`,
        ok: true,
        why: {
          en: 'The visitor picks a camera, not an address. The controller should also stop trusting the whole network and ask for a login.',
          ru: 'Посетитель выбирает камеру, а не адрес. Контроллеру при этом тоже пора перестать верить всей сети и требовать вход.',
        },
      },
    ],
  },
  create: () => {
    const ctrl: Host = (req, ctx) => {
      if (req.path === '/') return text(200, 'signal controller\nGET /set?node=M-01&phase=NS');
      if (req.path !== '/set') return notFound();
      if (!req.query.node || !req.query.phase) {
        return json(400, { error: 'need node and phase', got: req.query });
      }
      return setPhase(ctx, req.query.node, req.query.phase);
    };
    const cam: Host = (req) =>
      req.path === '/frame' ? text(200, '[jpeg, 48 KB: a wet street, two buses, one pigeon]') : notFound();
    const inside: Record<string, Host> = { 'cam-04.lan': cam, 'cam-07.lan': cam, 'ctrl.lan': ctrl, [CTRL_IP]: ctrl };
    return {
      hosts: {
        'cams.veresk.test': (req, ctx) => {
          if (req.path === '/status') {
            return text(
              200,
              `host         address      state
cam-04.lan   10.20.0.14   ok
cam-07.lan   10.20.0.17   ok
ctrl.lan     ${CTRL_IP}    ok   signal controller, internal`,
            );
          }
          if (req.path !== '/snapshot') return notFound();
          const url = req.query.url;
          if (!url) return json(400, { error: 'need ?url=' });
          if (/ctrl\.lan/i.test(url)) return json(403, { error: 'ctrl.lan is not a camera' });
          let inner;
          try {
            inner = makeReq('GET', url);
          } catch {
            return json(400, { error: 'bad url' });
          }
          const host = inside[inner.host.replace(/:80$/, '')];
          return host ? host(inner, ctx) : json(502, { error: `cannot reach ${inner.host}` });
        },
      },
    };
  },
};
