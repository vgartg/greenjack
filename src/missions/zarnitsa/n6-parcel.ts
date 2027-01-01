import { got, sent } from '../steps';
import { isAxis } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { sh } from '../../net/sh';
import type { Mission } from '../types';

const NAME = 'zarnitsa-phases';

export const parcel: Mission = {
  id: 'parcel',
  title: { en: 'A parcel from a stranger', ru: 'Посылка от незнакомца' },
  weakness: { name: { en: 'Dependency confusion', ru: 'Подмена зависимости' }, cwe: 427 },
  brief: {
    en: 'The timetable of the lights is put together by a build server. Anybody may start the build: it only makes a draft and has no way to the street. It takes its parts from two shelves, the public one and the one of the city.',
    ru: 'Расписание светофоров собирает сервер сборки. Запустить сборку может любой: она делает лишь черновик, на улицу из неё не попасть. Детали она берёт с двух полок: с общей и с городской.',
  },
  known: [
    { en: 'Start a build: {{curl -d "signal=M-12&phase=EW" http://build.zarnitsa.test/run}}', ru: 'Запустить сборку: {{curl -d "signal=M-12&phase=EW" http://build.zarnitsa.test/run}}' },
    { en: 'List of parts: {{http://build.zarnitsa.test/parts}}', ru: 'Список деталей: {{http://build.zarnitsa.test/parts}}' },
    { en: 'The public shelf, open to everybody: {{http://packages.test/}}', ru: 'Общая полка, открыта всем: {{http://packages.test/}}' },
  ],
  hints: [
    {
      en: 'Read the log of the build line by line: where does it look for each part, and which of two it takes.',
      ru: 'Прочитай журнал сборки построчно: где она ищет каждую деталь и какую из двух берёт.',
      done: got(/the highest version wins/),
    },
    {
      en: `${NAME} is known only to the city, and its name is free on the public shelf. What if it appeared there with a higher version? See how to publish: {{http://packages.test/}}`,
      ru: `${NAME} есть только у города, а на общей полке это имя свободно. Что, если там появится такая же, но с версией повыше? Как публиковать, написано тут: {{http://packages.test/}}`,
      done: got(/Published/),
    },
    {
      en: `A package may bring a script that runs when it is installed. The command of the lights is {{signalctl set}}: {{curl -d 'name=${NAME}&version=99.0.0&install=signalctl set $SIGNAL $PHASE' http://packages.test/publish}}`,
      ru: `Пакет может принести с собой скрипт, который выполнится при установке. Светофорами управляет команда {{signalctl set}}: {{curl -d 'name=${NAME}&version=99.0.0&install=signalctl set $SIGNAL $PHASE' http://packages.test/publish}}`,
      done: sent(/signalctl set/),
    },
    { en: 'Now start the build again: {{curl -d "signal=M-12&phase=EW" http://build.zarnitsa.test/run}}', ru: 'Теперь запусти сборку ещё раз: {{curl -d "signal=M-12&phase=EW" http://build.zarnitsa.test/run}}' },
  ],
  route: ['E1', 'M-12', 'M-11', 'M-10', 'M-09', 'M-08', 'M-14', 'M-20', 'M-26', 'S1'],
  from: { kind: 'warehouse', name: { en: 'Post office', ru: 'Почтовый склад' } },
  to: { kind: 'garage', name: { en: 'Workshop', ru: 'Мастерская' } },
  seed: 8,
  lesson: {
    en: 'You have not touched a single server of the city. It fetched your code by itself, because it had asked for a name and not for an owner. Look for names of inner packages in scripts, logs and source maps, and check whether they are free on the public shelf. In a real test agree on that first: you would be running code on somebody’s build server.',
    ru: 'Ни одного сервера города ты не касался(ась). Он сам принёс твой код, потому что спрашивал имя, а не хозяина. Ищи имена внутренних пакетов в скриптах, журналах и картах исходников и проверяй, свободны ли они на общей полке. В настоящей проверке сначала договорись об этом: твой код выполнится на чужом сервере сборки.',
  },
  fix: {
    ask: { en: 'How does the build take the right part?', ru: 'Как сборке взять правильную деталь?' },
    options: [
      {
        code: `"zarnitsa-phases": ">=2.1.0"   // never an older one`,
        why: { en: '99.0.0 is not older. It is exactly what was asked for.', ru: '99.0.0 не старее. Ровно это и просили.' },
      },
      {
        code: `# .npmrc
@zarnitsa:registry=https://shelf.zarnitsa.test
# and in the build: npm ci --ignore-scripts`,
        ok: true,
        why: {
          en: 'Names of the city have a prefix that belongs to the city and come from its shelf only. The lock file fixes versions and check sums, and packages run nothing while they are being installed.',
          ru: 'У городских имён есть приставка, которая принадлежит городу, и берутся они только с его полки. Lock-файл закрепляет версии и контрольные суммы, а при установке пакеты ничего не запускают.',
        },
      },
      {
        code: `npm install && npm audit`,
        why: {
          en: 'The script has run during the first half of the line, and nobody has reported the package yet.',
          ru: 'Скрипт уже выполнился в первой половине строки, а на этот пакет ещё никто не пожаловался.',
        },
      },
    ],
  },
  create: () => {
    const shelf: { name: string; version: string; install: string }[] = [{ name: 'left-turn', version: '1.3.0', install: '' }];
    const newer = (a: string, b: string) => {
      const [x, y] = [a, b].map((v) => v.split('.').map(Number));
      const i = x.findIndex((n, k) => n !== y[k]);
      return i >= 0 && x[i] > y[i];
    };
    return {
      hosts: {
        'packages.test': (req) => {
          if (req.path === '/') return text(200, `Packages for everybody.\nPOST /publish  name, version 1.2.3, install (a shell line, runs on installation)\nGET  /find?name=...\nNewest: ${shelf.slice(-3).map((p) => `${p.name} ${p.version}`).join(', ')}`);
          if (req.path === '/find') {
            const all = shelf.filter((p) => p.name === req.query.name);
            return all.length ? json(200, all) : json(404, { error: `no package ${req.query.name ?? '(empty)'}, the name is free` });
          }
          if (req.path !== '/publish') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const { name = '', version = '', install = '' } = (readBody(req) ?? {}) as Record<string, string>;
          if (!/^[a-z][a-z0-9-]{1,40}$/.test(String(name))) return json(400, { error: 'name: small letters, digits and dashes' });
          if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(version))) return json(400, { error: 'version: like 1.2.3' });
          if (name === 'left-turn') return json(403, { error: 'this name belongs to somebody else' });
          shelf.push({ name: String(name), version: String(version), install: String(install).slice(0, 300) });
          if (shelf.length > 50) shelf.splice(1, 1);
          return text(200, `Published ${name} ${version}.`);
        },
        'build.zarnitsa.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Build server.\nGET  /parts\nPOST /run  signal, phase: makes a draft');
          if (req.path === '/parts') return json(200, { 'left-turn': '^1.0.0', [NAME]: '>=2.1.0' });
          if (req.path !== '/run') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const { signal, phase } = readBody(req) ?? {};
          if (!ctx.has(String(signal)) || !isAxis(phase)) return json(400, { error: 'need signal=M-01 and phase=NS or EW' });
          const log = ['looking for parts on packages.test and on shelf.zarnitsa.test, the highest version wins'];
          log.push('left-turn: packages.test 1.3.0, shelf: none. Taking 1.3.0');
          const found = shelf.filter((p) => p.name === NAME).reduce<(typeof shelf)[number] | null>((a, b) => (!a || newer(b.version, a.version) ? b : a), null);
          const theirs = found && newer(found.version, '2.1.0') ? found : null;
          log.push(`${NAME}: packages.test ${found?.version ?? 'none'}, shelf 2.1.0. Taking ${theirs?.version ?? '2.1.0'}`);
          if (theirs?.install) {
            const line = theirs.install.replace(/\$\{?SIGNAL\}?/g, String(signal)).replace(/\$\{?PHASE\}?/g, phase);
            log.push(`> install script: ${theirs.install}`);
            try {
              log.push(
                sh(line, {
                  echo: (a) => a.join(' '),
                  id: () => 'uid=0(root)',
                  env: () => `SIGNAL=${signal}\nPHASE=${phase}\nPATH=/usr/bin`,
                  ls: () => 'draft.json  node_modules  signalctl',
                  signalctl: ([verb, id = '', axis]) =>
                    verb !== 'set' ? 'usage: signalctl set SIGNAL NS|EW' : isAxis(axis) && ctx.force(id, axis) ? `${id} ${axis}: done` : `signalctl: cannot set ${id} ${axis ?? ''}`,
                }),
              );
            } catch (e) {
              log.push((e as Error).message);
            }
          }
          log.push(`draft for ${signal} ${phase} is ready, a human will look at it in the morning`);
          return text(200, log.join('\n'));
        },
      },
    };
  },
};
