import { got, sent } from '../steps';
import { isAxis } from '../common';
import { notFound, text } from '../../net/http';
import { sh, type Commands } from '../../net/sh';
import { terminal } from '../../cities/sites/terminal';
import type { Mission } from '../types';

const FILES: Record<string, string> = {
  'ping.sh': 'ping -c 1 $1',
  'NOTES.txt': 'If the desk is down, set lights from here:\n  signalctl set M-01 NS\nIt will not ask for anything, this box is trusted.',
};

export const ping: Mission = {
  id: 'ping',
  title: { en: 'Is anybody there', ru: 'Есть кто живой' },
  weakness: { name: { en: 'Command injection', ru: 'Внедрение команд' }, cwe: 78 },
  brief: {
    en: 'The port’s mechanics have a page that checks whether a camera answers. You type a name, the server pings it. The page was written in one evening and does exactly what it is told.',
    ru: 'У механиков порта есть страничка: проверить, отвечает ли камера. Вводишь имя, сервер её пингует. Страничку написали за вечер, и она делает ровно то, что ей говорят.',
  },
  known: [{ en: 'Check: {{http://tools.solonets.test/ping?host=cam-04}}', ru: 'Проверка: {{http://tools.solonets.test/ping?host=cam-04}}' }],
  hints: [
    {
      en: 'The answer looks like the output of a program. Then your text was part of a command line. Which characters mean something to a shell?',
      ru: 'Ответ похож на вывод программы. Значит, твой текст побывал в командной строке. Какие символы что-то значат для шелла?',
      done: sent(/host=\S*(;|%3b|\||%7c|\$\()/i),
    },
    {
      en: 'A semicolon ends one command and starts the next. Look around first: {{curl "http://tools.solonets.test/ping?host=cam-04;ls"}} , then read what you find with {{cat}}',
      ru: 'Точка с запятой заканчивает одну команду и начинает другую. Сначала осмотрись: {{curl "http://tools.solonets.test/ping?host=cam-04;ls"}} , а найденное прочитай через {{cat}}',
      done: got(/signalctl set M-01/),
    },
    {
      en: '{{curl "http://tools.solonets.test/ping?host=x;signalctl set M-19 EW"}}',
      ru: '{{curl "http://tools.solonets.test/ping?host=x;signalctl set M-19 EW"}}',
    },
  ],
  site: terminal,
  route: ['W3', 'M-19', 'M-20', 'M-22', 'M-16', 'M-10', 'M-11', 'M-05', 'M-06', 'E0'],
  from: { kind: 'warehouse', name: { en: 'Dock 3', ru: 'Док 3' } },
  to: { kind: 'garage', name: { en: 'Customs', ru: 'Таможня' } },
  seed: 1,
  lesson: {
    en: 'The server glued your text into a command line, and a shell reads the whole line. Look for this in every feature that wraps a program: ping, archive, convert, print, backup. If no output comes back, a pause does: ;sleep 5',
    ru: 'Сервер вклеил твой текст в командную строку, а шелл читает её целиком. Ищи такое в каждой функции, которая оборачивает программу: ping, архив, конвертация, печать, бэкап. Если вывода не видно, видно паузу: ;sleep 5',
  },
  fix: {
    ask: { en: 'How should the page run ping?', ru: 'Как страничке запускать ping?' },
    options: [
      {
        code: `const host = req.query.host.replace(/;/g, '')
exec(\`ping -c 1 \${host}\`)`,
        why: {
          en: '&&, |, $(...), backticks and a line break are still there.',
          ru: 'Остались &&, |, $(...), обратные кавычки и перевод строки.',
        },
      },
      {
        code: `exec(\`ping -c 1 "\${req.query.host}"\`)`,
        why: {
          en: 'Quotes are part of the text too: "; ls; " closes them. And $(ls) works inside double quotes anyway.',
          ru: 'Кавычки — тоже часть текста: "; ls; " их закроет. А $(ls) работает и внутри двойных кавычек.',
        },
      },
      {
        code: `if (!/^[a-z0-9][a-z0-9.-]{0,60}$/i.test(host))
  return badRequest()
execFile('ping', ['-c', '1', host])`,
        ok: true,
        why: {
          en: 'No shell takes part, so there is nobody to read the semicolon. The check on the first character stops a host like -f from becoming an option.',
          ru: 'Шелла здесь нет, и прочитать точку с запятой некому. А проверка первого символа не даст узлу вроде -f стать параметром.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'tools.solonets.test': (req, ctx) => {
        if (req.path !== '/ping') return notFound();
        const { host } = req.query;
        if (!host) return text(400, 'usage: /ping?host=cam-04');
        const commands: Commands = {
          ping: (args) => {
            const name = args.at(-1) ?? '';
            return /^cam-0[1-9]$/.test(name)
              ? `PING ${name}: 56 data bytes\n64 bytes from ${name}: time=1.8 ms`
              : `ping: ${name}: name not known`;
          },
          ls: () => Object.keys(FILES).join('\n'),
          cat: (args) => args.map((f) => FILES[f] ?? `cat: ${f}: no such file`).join('\n'),
          id: () => 'uid=33(tools) gid=33(tools)',
          whoami: () => 'tools',
          pwd: () => '/srv/tools',
          echo: (args) => args.join(' '),
          sleep: () => '',
          signalctl: ([verb, id = '', axis]) => {
            if (verb !== 'set' || !isAxis(axis)) return 'usage: signalctl set M-01 NS|EW';
            return ctx.force(id, axis) ? `${id} set to ${axis} for 12 s` : `signalctl: no signal ${id}`;
          },
        };
        try {
          return text(200, sh(`ping -c 1 ${host}`, commands));
        } catch (e) {
          return text(500, (e as Error).message);
        }
      },
    },
  }),
};
