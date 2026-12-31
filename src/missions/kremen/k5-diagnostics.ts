import { got } from '../steps';
import { isAxis } from '../common';
import { json, makeReq, notFound, text } from '../../net/http';
import { sh, type Commands } from '../../net/sh';
import type { Host, Mission } from '../types';

export const diagnostics: Mission = {
  id: 'diagnostics',
  title: { en: 'Doctor behind the wall', ru: 'Доктор за стеной' },
  weakness: { name: { en: 'SSRF to an internal page with command injection', ru: 'SSRF до внутренней страницы с внедрением команд' }, cwe: 918 },
  chain: [
    { name: { en: 'Server-side request forgery', ru: 'Подделка запросов от сервера' }, cwe: 918 },
    { name: { en: 'Command injection', ru: 'Внедрение команд' }, cwe: 78 },
  ],
  brief: {
    en: 'The controller now asks for a certificate, so reaching the inner network is no longer enough. But there is also a diagnostics page in there, for the mechanics. Nobody protected it: who could possibly get in?',
    ru: 'Контроллер теперь требует сертификат, и просто попасть во внутреннюю сеть уже мало. Но там же стоит страничка диагностики для механиков. Её никто не защищал: ну кто туда попадёт?',
  },
  known: [
    {
      en: 'Picture of the day: {{http://photo.kremen.test/show?src=http://archive.lan/summit.jpg}}',
      ru: 'Фото дня: {{http://photo.kremen.test/show?src=http://archive.lan/summit.jpg}}',
    },
  ],
  hints: [
    {
      en: 'The server fetches any address, that part you know from Veresk. Ask for {{http://photo.kremen.test/show?src=http://archive.lan/}} and see who else lives inside.',
      ru: 'Сервер сходит по любому адресу, это ты знаешь по Вереску. Запроси {{http://photo.kremen.test/show?src=http://archive.lan/}} и посмотри, кто ещё живёт внутри.',
      done: got(/diag\.lan \(mechanics\)/),
    },
    {
      en: 'At {{http://photo.kremen.test/show?src=http://diag.lan/ping?host=ctrl.lan}} the answer comes from a program. You met such a page in Solonets.',
      ru: 'По адресу {{http://photo.kremen.test/show?src=http://diag.lan/ping?host=ctrl.lan}} отвечает программа. Такая страница тебе уже встречалась в Солонце.',
      done: got(/^PING |Lights by hand/m),
    },
    {
      en: '{{curl "http://photo.kremen.test/show?src=http://diag.lan/ping?host=x;signalctl set M-25 EW"}}',
      ru: '{{curl "http://photo.kremen.test/show?src=http://diag.lan/ping?host=x;signalctl set M-25 EW"}}',
    },
  ],
  route: ['W4', 'M-25', 'M-26', 'M-27', 'M-21', 'M-22', 'M-16', 'M-10', 'M-11', 'M-05', 'N4'],
  from: { kind: 'hospital', name: { en: 'Clinic', ru: 'Клиника' } },
  to: { kind: 'warehouse', name: { en: 'Ore store', ru: 'Склад руды' } },
  seed: 1,
  lesson: {
    en: 'SSRF is a door, not a treasure: its price is the weakest page behind it. Inner tools are written without fear of strangers, so once you are inside, look for the oldest and simplest one.',
    ru: 'SSRF — это дверь, а не клад: она стоит столько, сколько самая слабая страница за ней. Внутренние инструменты пишут, не опасаясь чужих, поэтому, попав внутрь, ищи самый старый и простой.',
  },
  fix: {
    ask: { en: 'Only one change fits into tonight. Which one?', ru: 'Сегодня ночью успеваем одну правку. Какую?' },
    options: [
      {
        code: `// photo: only known pictures
const file = PHOTOS[req.query.id]
if (!file) return notFound()
return send(file)
// tomorrow: execFile in diag, and a login for it`,
        ok: true,
        why: {
          en: 'It closes the way in from the internet for diagnostics and for everything else in there. The rest still has to be done, just not at three in the morning.',
          ru: 'Это закрывает вход из интернета и к диагностике, и ко всему остальному внутри. Остальное тоже надо сделать, но не в три часа ночи.',
        },
      },
      {
        code: `// diag: escape the dangerous characters
host = host.replace(/[;&|]/g, '\\\\$&')`,
        why: {
          en: '$(...) and backticks still work, and the photo page keeps opening every other door inside.',
          ru: '$(...) и обратные кавычки работают по-прежнему, а страница с фото всё так же открывает внутри любую другую дверь.',
        },
      },
      {
        code: `// photo: hide the answers
if (!isJpeg(res)) return text('no picture')`,
        why: {
          en: 'The command runs, you just do not see it. The light changes all the same.',
          ru: 'Команда выполнится, просто этого не будет видно. Свет переключится всё равно.',
        },
      },
    ],
  },
  create: () => {
    const diag: Host = (req, ctx) => {
      if (req.path === '/') return text(200, 'diagnostics, for mechanics\nGET /ping?host=ctrl.lan\n\nLights by hand: signalctl set M-01 NS');
      if (req.path !== '/ping') return notFound();
      const commands: Commands = {
        ping: (args) => {
          const name = args.at(-1) ?? '';
          return /^(ctrl|archive|diag)\.lan$/.test(name) ? `PING ${name}: 64 bytes, time=0.4 ms` : `ping: ${name}: name not known`;
        },
        ls: () => 'ping.sh\nsignalctl',
        cat: (args) => (args[0] === 'ping.sh' ? 'ping -c 1 $1' : `cat: ${args[0]}: cannot read`),
        id: () => 'uid=0(root) gid=0(root)',
        whoami: () => 'root',
        echo: (args) => args.join(' '),
        signalctl: ([verb, id = '', axis]) => {
          if (verb !== 'set' || !isAxis(axis)) return 'usage: signalctl set M-01 NS|EW';
          return ctx.force(id, axis) ? `${id} set to ${axis} for 12 s` : `signalctl: no signal ${id}`;
        },
      };
      try {
        return text(200, sh(`ping -c 1 ${req.query.host ?? ''}`, commands));
      } catch (e) {
        return text(500, (e as Error).message);
      }
    };
    const archive: Host = (req) => {
      if (req.path === '/summit.jpg') return text(200, '[jpeg, 212 KB: the summit, a flag, somebody waving]');
      if (req.path === '/') return text(200, 'archive.lan\n  /summit.jpg\nneighbours: ctrl.lan (certificate), diag.lan (mechanics)');
      return notFound();
    };
    const inside: Record<string, Host> = {
      'archive.lan': archive,
      'diag.lan': diag,
      'ctrl.lan': () => json(403, { error: 'client certificate required' }),
    };
    return {
      hosts: {
        'photo.kremen.test': (req, ctx) => {
          if (req.path !== '/show') return notFound();
          if (!req.query.src) return json(400, { error: 'need ?src=' });
          try {
            const inner = makeReq('GET', req.query.src);
            const host = inside[inner.host];
            return host ? host(inner, ctx) : json(502, { error: `cannot reach ${inner.host}` });
          } catch {
            return json(400, { error: 'bad address' });
          }
        },
      },
    };
  },
};
