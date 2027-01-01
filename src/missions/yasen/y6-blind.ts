import { got, sent } from '../steps';
import { order } from '../common';
import { json, notFound, text } from '../../net/http';
import { sh, type Commands } from '../../net/sh';
import type { Mission } from '../types';

export const blind: Mission = {
  id: 'blind-spots',
  title: { en: 'Nobody has the plan', ru: 'План потеряли' },
  weakness: { name: { en: 'Command injection, and a method behind a method', ru: 'Внедрение команд и метод внутри метода' }, cwe: 78 },
  chain: [
    { name: { en: 'Command injection', ru: 'Внедрение команд' }, cwe: 78 },
    { name: { en: 'Method override past the proxy', ru: 'Подмена метода в обход прокси' }, cwe: 650 },
  ],
  brief: {
    en: 'The city has lost the plan of its cameras. Two of them hang somewhere on your way, and this map does not show them. But they show the city: look at their pictures on the Cameras tab and work out which corners those are. Then two holes: one puts a camera on a recording, the other sends the tram round the corner.',
    ru: 'План камер в городе потеряли. Две висят где-то на твоём пути, и на этой карте их нет. Зато они показывают город: посмотри на картинки во вкладке «Камеры» и пойми, какие это углы. Потом две дыры: одна включает камере запись, другая отправляет трамвай в поворот.',
  },
  known: [
    { en: 'A clip from the archive: {{http://clips.yasen.test/export?camera=C1}}', ru: 'Ролик из архива: {{http://clips.yasen.test/export?camera=C1}}' },
    { en: 'The points: {{http://tram.yasen.test/points/Y1}}', ru: 'Стрелка: {{http://tram.yasen.test/points/Y1}}' },
    { en: 'Points Y1 are at M-15. Where C1 and C2 hang you will have to see for yourself.', ru: 'Стрелка Y1 — на M-15. Где висят C1 и C2, придётся увидеть самому.' },
  ],
  hints: [
    {
      en: 'The answer of the archive is the output of a program, with your word in its command line. What ends one command and begins another?',
      ru: 'Ответ архива — это вывод программы, и твоё слово стоит в её командной строке. Чем заканчивают одну команду и начинают другую?',
      part: 'camera',
      done: sent(/camera=\S*(;|%3b|\||%7c|\$\(|`)/i),
    },
    {
      en: 'Look around: {{curl "http://clips.yasen.test/export?camera=C1;ls"}} and {{curl "http://clips.yasen.test/export?camera=C1;cat README"}}',
      ru: 'Осмотрись: {{curl "http://clips.yasen.test/export?camera=C1;ls"}} и {{curl "http://clips.yasen.test/export?camera=C1;cat README"}}',
      part: 'camera',
      done: got(/camctl loop C\d/),
    },
    {
      en: '{{curl "http://clips.yasen.test/export?camera=x;camctl loop C1"}}',
      ru: '{{curl "http://clips.yasen.test/export?camera=x;camctl loop C1"}}',
      part: 'camera',
    },
    {
      en: 'The proxy lets only GET through. Behind it stands a program that can take the method from somewhere else, for old browsers. The answer names it.',
      ru: 'Прокси пропускает только GET. За ним стоит программа, которая умеет брать метод из другого места, ради старых браузеров. В ответе она названа.',
      part: 'tram',
      done: sent(/x-http-method-override/i),
    },
    {
      en: '{{curl -H "X-HTTP-Method-Override: POST" http://tram.yasen.test/points/Y1}}',
      ru: '{{curl -H "X-HTTP-Method-Override: POST" http://tram.yasen.test/points/Y1}}',
      part: 'tram',
    },
  ],
  route: ['S2', 'M-27', 'M-21', 'M-15', 'M-09', 'M-03', 'M-04', 'M-05', 'N4'],
  from: { kind: 'garage', name: { en: 'Body shop', ru: 'Кузовной' } },
  to: { kind: 'museum', name: { en: 'Clock museum', ru: 'Музей часов' } },
  seed: 1,
  chase: { patrols: [{ gate: 'S1', after: 3 }, { gate: 'S3', after: 8 }] },
  gear: { tram: 'Y1', cameras: [{ id: 'C1', at: 'M-21' }, { id: 'C2', at: 'M-04' }], unmarked: true },
  lesson: {
    en: 'Whatever watches can be watched: a picture says where its camera hangs, and real searches for cameras work in the same way. The holes are older than you: text glued into a command, and two programs that do not agree on what a request is.',
    ru: 'За тем, кто смотрит, тоже можно посмотреть: картинка сама говорит, где висит камера, и настоящие камеры находят так же. А дыры старше тебя: текст, вклеенный в команду, и две программы, которые по-разному понимают один запрос.',
  },
  fix: {
    ask: { en: 'The depot: how are the points closed?', ru: 'Депо: как закрыть стрелки?' },
    options: [
      {
        code: `# proxy
proxy_set_header X-HTTP-Method-Override "";`,
        why: { en: 'The same program also reads ?_method=POST, and there is more than one such header.', ru: 'Та же программа читает ещё и ?_method=POST, да и заголовков таких несколько.' },
      },
      {
        code: `// app, without method-override
app.post('/points/:id', requireDriver, throwPoints)`,
        ok: true,
        why: { en: 'The right is checked where the thing is done, so it does not matter what the door in front believed.', ru: 'Право проверяют там, где выполняют действие, и уже неважно, во что поверила дверь перед ним.' },
      },
      {
        code: `# proxy
limit_except GET { deny all; }   # written twice, to be sure`,
        why: { en: 'The request is a GET. That is the whole trick.', ru: 'Запрос и так GET. В этом весь фокус.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'clips.yasen.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Archive of clips.\nGET /export?camera=C1');
        if (req.path !== '/export') return notFound();
        const { camera } = req.query;
        if (!camera) return json(400, { error: 'need ?camera=' });
        const files: Record<string, string> = { README: 'For fitters. While you work on a camera, give the wall a recording:\n  camctl loop C7\nNo password, this box is ours.', 'export.sh': 'ffmpeg -t 30 -i /rec/$1' };
        const commands: Commands = {
          ffmpeg: (args) => (/^\/rec\/C[12]$/.test(args[3] ?? '') ? `out.mp4: 30 s from ${args[3]}` : `ffmpeg: ${args[3] ?? ''}: No such file`),
          ls: () => Object.keys(files).join('\n'),
          cat: ([name = '']) => (Object.hasOwn(files, name) ? files[name] : `cat: ${name}: No such file`),
          id: () => 'uid=33(clips) gid=33(clips)',
          whoami: () => 'clips',
          echo: (args) => args.join(' '),
          sleep: () => '',
          camctl: ([verb, id = '']) => {
            if (verb !== 'loop') return 'usage: camctl loop C7';
            const outcome = ctx.act('camera', id);
            return outcome === 'done' ? `${id}: recording for 16 s` : outcome === 'none' ? `camctl: no camera ${id}` : `camctl: ${id}: not now, try again later`;
          },
        };
        try {
          return text(200, sh(`ffmpeg -t 30 -i /rec/${camera}`, commands));
        } catch (e) {
          return text(500, (e as Error).message);
        }
      },
      'tram.yasen.test': (req, ctx) => {
        const m = /^\/points\/(Y\d)$/.exec(req.path);
        if (!m && req.path !== '/') return notFound();
        if (req.method !== 'GET') return json(403, { proxy: 'from outside only GET' });
        if (!m) return text(200, 'Points of the tram.\nGET  /points/Y1   how they stand\nPOST /points/Y1   throw them, from the depot only');
        const real = (req.headers['x-http-method-override'] ?? req.query._method ?? 'GET').toUpperCase();
        if (real === 'POST') return order(ctx, 'tram', m[1]);
        if (real !== 'GET') return json(405, { error: `${real}: GET or POST` });
        return json(200, { points: m[1], way: 'straight on', throw: 'POST', via: ['proxy: GET only', 'app: express, method-override'] });
      },
    },
  }),
};
