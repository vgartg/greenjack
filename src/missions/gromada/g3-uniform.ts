import { badJson, bearer, setPhase } from '../common';
import { got } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import { sha256 } from '../../net/sha256';
import type { Mission } from '../types';

const hash = (s: string) => [...sha256(new TextEncoder().encode(s))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Nobody has to guess the passwords: they are long, and they are not needed. */
const USERS: Record<string, string> = { night: hash('forty-four floors and a mop, 1988'), boiler: hash('do not touch the red one!!'), lift: hash('up and down and up and down') };
const KEY = 'gr-hall-7731';

export const uniform: Mission = {
  id: 'uniform',
  title: { en: 'As good as the password', ru: 'Ничем не хуже пароля' },
  weakness: { name: { en: 'The hash is accepted instead of the password', ru: 'Хеш принимают вместо пароля' }, cwe: 836 },
  brief: {
    en: 'The staff list of the archive has leaked. The passwords in it are hashed, long and cannot be guessed. The login page was proud of its care: it never sends a password over the network, only the hash of it.',
    ru: 'Список сотрудников архива утёк. Пароли в нём захешированы, длинные, и угадать их нельзя. Страница входа хвалится осторожностью: пароль она по сети не отправляет никогда, только его хеш.',
  },
  known: [
    { en: 'The leak: {{http://mirror.gromada.test/staff.txt}}', ru: 'Утечка: {{http://mirror.gromada.test/staff.txt}}' },
    { en: 'The login page: {{http://staff.gromada.test/}}', ru: 'Страница входа: {{http://staff.gromada.test/}}' },
    { en: 'Patrols cannot drive against the arrows, so nobody will come towards you there.', ru: 'Патрули не ездят против стрелок, так что навстречу там никто не выйдет.' },
  ],
  hints: [
    {
      en: 'Read the script on the login page: what exactly does it send to the server?',
      ru: 'Прочитай скрипт на странице входа: что именно он отправляет на сервер?',
      done: got(/sha256\(field\.value\)/),
    },
    {
      en: 'The server compares what has come with what stands in its list. And the list is in your hands. Do you need the password at all?',
      ru: 'Сервер сравнивает то, что пришло, с тем, что записано у него в списке. А список у тебя на руках. Нужен ли вообще пароль?',
      done: got(/"key": "gr-hall/),
    },
    {
      en: `{{curl -d '{"user":"night","pass":"${USERS.night}"}' http://staff.gromada.test/login}} gives a key. With it: {{curl -H "Authorization: Bearer ${KEY}" -d '{"signal":"M-26","phase":"NS"}' http://staff.gromada.test/phase}}`,
      ru: `{{curl -d '{"user":"night","pass":"${USERS.night}"}' http://staff.gromada.test/login}} выдаст ключ. С ним: {{curl -H "Authorization: Bearer ${KEY}" -d '{"signal":"M-26","phase":"NS"}' http://staff.gromada.test/phase}}`,
    },
  ],
  route: ['S5', 'M-34', 'M-33', 'M-26', 'M-25', 'M-18', 'M-19', 'M-12', 'M-11', 'M-04', 'N3'],
  from: { kind: 'depot', name: { en: 'Laundry', ru: 'Прачечная' } },
  to: { kind: 'office', name: { en: 'Service entrance', ru: 'Служебный вход' } },
  seed: 20,
  chase: { patrols: [{ gate: 'W2', after: 2 }, { gate: 'S4', after: 3 }, { gate: 'N2', after: 7 }] },
  lesson: {
    en: 'If the hash comes from the browser, the hash is the password, and a leaked list opens every door without any guessing. Look at what the page really sends, and send a line from the leak as it is.',
    ru: 'Если хеш присылает браузер, то хеш и есть пароль, и утёкший список открывает все двери без перебора. Смотри, что страница отправляет на самом деле, и попробуй послать строку из утечки как есть.',
  },
  fix: {
    ask: { en: 'Where should the hash be made?', ru: 'Где надо считать хеш?' },
    options: [
      {
        code: `// in the browser
send({ user, pass: sha512(password) })`,
        why: { en: 'The lines in the list get longer. They still open the door.', ru: 'Строки в списке станут длиннее, но дверь откроют по-прежнему.' },
      },
      {
        code: `// on the server, over https
if (await argon2.verify(row.hash, req.body.password)) login(row)`,
        ok: true,
        why: { en: 'The server hashes what has come. Whoever sends a hash gets a hash of a hash, and that is in no list.', ru: 'Сервер сам хеширует то, что пришло. Кто пришлёт хеш, получит хеш от хеша, а такого в списке нет.' },
      },
      {
        code: `// in the browser
send({ user, pass: base64(sha256(password)) })`,
        why: { en: 'The same hash in other letters.', ru: 'Тот же хеш, только другими буквами.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'mirror.gromada.test': (req) => {
        if (req.path === '/') return text(200, 'Mirror of everything that has ever leaked.\n\nstaff.txt   Archive tower, 3 people');
        if (req.path !== '/staff.txt') return notFound();
        return text(200, `# archive tower, staff, sha256\n${Object.entries(USERS).map(([u, p]) => `${u}:${p}`).join('\n')}`);
      },
      'staff.gromada.test': (req, ctx) => {
        if (req.path === '/')
          return text(200, `<h1>Archive tower, staff</h1>\n<script>\n// Security: the password never leaves your browser!\nform.onsubmit = () =>\n  post('/login', { user: user.value, pass: sha256(field.value) })\n</script>\n\nPOST /login   user, pass\nPOST /phase   signal, phase, with the key   (for deliveries at night)`);
        if (!['/login', '/phase'].includes(req.path)) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        if (!body) return badJson();
        if (req.path === '/login') {
          const want = Object.hasOwn(USERS, String(body.user)) ? USERS[String(body.user)] : '';
          if (!want || body.pass !== want) return json(401, { error: 'wrong name or password' });
          return json(200, { hello: body.user, key: KEY });
        }
        if (bearer(req.headers.authorization) !== KEY) return json(401, { error: 'log in first' });
        return setPhase(ctx, String(body.signal ?? ''), body.phase);
      },
    },
  }),
};
