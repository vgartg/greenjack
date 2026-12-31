import { got } from '../steps';
import { badJson, setPhase } from '../common';
import { html, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const KEY = 'sln-4471-brine';

export const backup: Mission = {
  id: 'backup',
  title: { en: 'Just in case', ru: 'На всякий случай' },
  weakness: { name: { en: 'Backup file left on the server', ru: 'Резервная копия осталась на сервере' }, cwe: 530 },
  brief: {
    en: 'New town, new console. The signal service wants a key, and there is no one to ask. Somebody edited the settings right on the server and was careful enough to keep a copy.',
    ru: 'Новый город, новый пульт. Служба светофоров требует ключ, а спросить не у кого. Кто-то правил настройки прямо на сервере и предусмотрительно оставил копию.',
  },
  known: [
    { en: 'Service page: {{http://lights.solonets.test/}}', ru: 'Страница службы: {{http://lights.solonets.test/}}' },
    { en: 'Signals: POST {{http://lights.solonets.test/api/signals/M-08}}', ru: 'Светофоры: POST {{http://lights.solonets.test/api/signals/M-08}}' },
    {
      en: 'New tool: {{fuzz @paths curl http://lights.solonets.test/FUZZ}} repeats a command with every word of a list',
      ru: 'Новый инструмент: {{fuzz @paths curl http://lights.solonets.test/FUZZ}} повторяет команду с каждым словом из списка',
    },
  ],
  hints: [
    {
      en: 'The page is made by {{config.php}} among others. The server runs .php files and shows only their output. What does it do with a file whose name ends differently?',
      ru: 'Страницу среди прочих собирает {{config.php}}. Файлы .php сервер выполняет и показывает только результат. А что он сделает с файлом, у которого другое окончание?',
      done: got(/\$api_key = /),
    },
    {
      en: 'Editors and people leave .bak, .old and ~ behind. Try {{curl http://lights.solonets.test/config.php.bak}}',
      ru: 'Редакторы и люди оставляют после себя .bak, .old и ~. Попробуй {{curl http://lights.solonets.test/config.php.bak}}',
      done: (a) => !a.unseen && got(/\$api_key = /)(a),
    },
    {
      en: `{{curl -H "X-Api-Key: ${KEY}" -d '{"phase":"EW"}' http://lights.solonets.test/api/signals/M-08}}`,
      ru: `{{curl -H "X-Api-Key: ${KEY}" -d '{"phase":"EW"}' http://lights.solonets.test/api/signals/M-08}}`,
    },
  ],
  route: ['W1', 'M-08', 'M-09', 'M-02', 'M-03', 'M-05', 'N4'],
  from: { kind: 'hotel', name: { en: 'Pension', ru: 'Пансионат' } },
  to: { kind: 'office', name: { en: 'Port office', ru: 'Управа порта' } },
  seed: 2,
  lesson: {
    en: 'The server knows how to run .php and hands out everything else as plain text, so a copy with another ending shows its source. On a real test, a short list of common names finds backups, .git folders and .env files in seconds.',
    ru: 'Сервер умеет выполнять .php, а всё остальное отдаёт как текст, поэтому копия с другим окончанием показывает исходник. На настоящей проверке короткий список частых имён за секунды находит бэкапы, папки .git и файлы .env.',
  },
  fix: {
    ask: { en: 'How do you make sure this does not come back?', ru: 'Как сделать, чтобы это не повторилось?' },
    options: [
      {
        code: `# robots.txt
Disallow: /config.php.bak`,
        why: {
          en: 'robots.txt is a polite request to search engines. For everyone else it is a list of interesting addresses.',
          ru: 'robots.txt — это вежливая просьба к поисковикам. Для всех остальных это список интересных адресов.',
        },
      },
      {
        code: `# only the public folder is served,
# settings live outside of it
root /srv/lights/public;
# key: from the environment, and a new one`,
        ok: true,
        why: {
          en: 'What is not in the served folder cannot be asked for, whatever its name. The old key has been seen, so it has to go too.',
          ru: 'Чего нет в раздаваемой папке, того нельзя и попросить, как ни назови. Старый ключ уже видели, его тоже меняем.',
        },
      },
      {
        code: `location ~ \\.bak$ { deny all; }`,
        why: {
          en: 'Next time it will be config.php.old, config.php~ or copy.zip.',
          ru: 'В следующий раз это будет config.php.old, config.php~ или copy.zip.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'lights.solonets.test': (req, ctx) => {
        switch (req.path) {
          case '/':
          case '/index.php':
            return html(200, '<h1>Lights of Solonets</h1>\n<p>Machine access only. Send X-Api-Key.</p>\n<!-- index.php, config.php: ask Pavel before you touch these -->');
          case '/config.php':
            return html(200, '');
          case '/config.php.bak':
            return text(200, `<?php\n// Pavel: copy before the move, delete later\n$api_key = '${KEY}';\n$accepts = 'POST {"phase": "NS" | "EW"}';`);
        }
        const m = /^\/api\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        if (req.headers['x-api-key'] !== KEY) return json(401, { error: 'X-Api-Key is missing or wrong' });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], body.phase) : badJson();
      },
    },
  }),
};
