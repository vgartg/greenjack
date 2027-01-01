import { badJson, bearer, setPhase } from '../missions/common';
import { got, type Hint } from '../missions/steps';
import type { Ctx, Option, Weakness } from '../missions/types';
import { cookies, json, readBody, text, type Req, type Res } from '../net/http';
import { decodeJwt, hs256, signJwt } from '../net/jwt';
import { WORDS } from '../net/lists';
import { query, SqlError } from '../net/sql';
import type { Text } from '../ui/i18n';
import type { Dice } from './dice';

export interface Setup {
  d: Dice;
  /** Address of the service page. */
  url: string;
  area: string;
  /** A junction on the route and the green it needs, for the examples. */
  id: string;
  axis: string;
}

export interface Built {
  /** What the service page says, below its first line. */
  page: string[];
  /** Fresh servers: they may remember things. `path` is what follows the service page. */
  start(): (req: Req, path: string, ctx: Ctx) => Res | null;
  hints: Hint[];
}

export interface Hole {
  id: string;
  weakness: Weakness;
  lesson: Text;
  ask: Text;
  /** The right one comes first here. */
  options: [Option, Option, Option];
  build(x: Setup): Built;
}

/** Three ways to write the same order. */
function orders({ d, url, area, id, axis }: Setup) {
  const style = d.int(0, 2);
  const one = style === 1;
  return {
    /** For the service page. */
    line: one ? `PUT ${area}/signals/M-01  {"phase":"NS"}` : `POST ${area}/phase  ${style ? '{"signal":"M-01","phase":"NS"}' : 'signal=M-01&phase=NS'}`,
    /** As typed by the player, with whatever opens the door. */
    curl: (extra = '') => {
      const more = extra && `${extra} `;
      if (one) return `curl -X PUT ${more}-d '{"phase":"${axis}"}' ${url}/signals/${id}`;
      return `curl ${more}-d ${style ? `'{"signal":"${id}","phase":"${axis}"}'` : `"signal=${id}&phase=${axis}"`} ${url}/phase`;
    },
    method: one ? 'PUT' : 'POST',
    /** Is this an order? Then `allowed` decides. */
    take(req: Req, path: string, ctx: Ctx, allowed: () => Res | null, methods = [one ? 'PUT' : 'POST']): Res | null {
      const m = one ? /^\/signals\/([\w-]+)$/.exec(path) : path === '/phase' ? ['', ''] : null;
      if (!m) return null;
      if (!methods.includes(req.method)) return json(405, { error: `use ${methods[0]}` });
      const no = allowed();
      if (no) return no;
      const body = readBody(req);
      if (!body) return badJson();
      return setPhase(ctx, m[1] || String(body.signal ?? ''), body.phase);
    },
  };
}

const no = (error: string, status = 403) => json(status, { error });
const keyIs = (req: Req, key: string) => (req.headers['x-key'] === key ? null : no('wrong or missing X-Key', 401));
const sid = (req: Req) => cookies(req).sid;

/** The last step is the same everywhere. */
const last = (command: string, en = 'Now the lights listen to you', ru = 'Теперь светофоры тебя послушают'): Hint => ({
  en: `${en}: {{${command}}}`,
  ru: `${ru}: {{${command}}}`,
});

const NAMES = ['d.moss', 'k.arden', 'r.quill', 'e.stone', 'p.lake', 'v.north', 'h.birch'];

const notes: Hole = {
  id: 'notes',
  weakness: { name: { en: 'Broken object level authorization (IDOR)', ru: 'Нет проверки доступа к объекту (IDOR)' }, cwe: 639 },
  lesson: {
    en: 'The server handed out any note to anybody who knew its number, and numbers are easy to count. Whenever there is a number in an address, try the neighbours.',
    ru: 'Сервер отдавал любую записку каждому, кто знает её номер, а номера легко перебрать. Увидишь в адресе номер — попробуй соседние.',
  },
  ask: { en: 'What closes the notes of others?', ru: 'Что закроет чужие записки?' },
  options: [
    { code: 'if (note.owner !== user.id) return notFound()', ok: true, why: { en: 'Every time a note is read, the server asks whose it is.', ru: 'При каждом чтении сервер спрашивает, чья это записка.' } },
    { code: 'const id = crypto.randomUUID() // instead of 417', why: { en: 'Harder to guess, but whoever sees the link still gets the note.', ru: 'Угадать труднее, но любой, кто увидит ссылку, по-прежнему откроет записку.' } },
    { code: 'hide(notes.filter((n) => n.owner !== user.id))', why: { en: 'The page no longer shows them, the address still does.', ru: 'Страница их больше не показывает, а адрес показывает.' } },
  ],
  build(x) {
    const o = orders(x);
    const own = x.d.int(140, 980);
    const secret = own - x.d.int(4, 18);
    const key = `k-${x.d.hex(6)}`;
    return {
      page: [`Your note: ${x.area}/notes/${own}`, `${o.line}   needs X-Key`],
      start: () => (req, path, ctx) => {
        const n = /^\/notes\/(\d+)$/.exec(path)?.[1];
        if (n) {
          if (Number(n) === secret) return json(200, { note: secret, from: 'operator', text: `X-Key for tonight is ${key}` });
          return Number(n) === own ? json(200, { note: own, from: 'you', text: 'bring coffee' }) : no('no such note', 404);
        }
        return o.take(req, path, ctx, () => keyIs(req, key));
      },
      hints: [
        {
          en: `Your note has a number. Others have one too, a little smaller: {{fuzz ${own - 20}..${own} curl ${x.url}/notes/FUZZ}}`,
          ru: `У твоей записки есть номер. У чужих тоже, чуть поменьше: {{fuzz ${own - 20}..${own} curl ${x.url}/notes/FUZZ}}`,
        },
        { en: `Number ${secret} belongs to an operator: {{curl ${x.url}/notes/${secret}}}`, ru: `Записка ${secret} от оператора: {{curl ${x.url}/notes/${secret}}}`, done: got(new RegExp(key)) },
        last(o.curl(`-H "X-Key: ${key}"`)),
      ],
    };
  },
};

const role: Hole = {
  id: 'role',
  weakness: { name: { en: 'Trusting a cookie', ru: 'Доверие к cookie' }, cwe: 565 },
  lesson: {
    en: 'A cookie lives in the browser and belongs to the visitor, who may write anything into it. The server may keep a random session number there, but never the rights themselves.',
    ru: 'Cookie живёт в браузере и принадлежит гостю, а он может вписать туда что угодно. Сервер может хранить там случайный номер сессии, но никак не сами права.',
  },
  ask: { en: 'Where should the role live?', ru: 'Где должна жить роль?' },
  options: [
    { code: 'const { role } = sessions.get(cookies.sid)', ok: true, why: { en: 'The browser holds only a number, the role stays with the server.', ru: 'У браузера только номер, а роль остаётся на сервере.' } },
    { code: "res.cookie('role', btoa(user.role))", why: { en: 'Base64 is a way of writing, not a lock.', ru: 'Base64 — это способ записи, а не замок.' } },
    { code: "res.cookie('role', user.role, { httpOnly: true })", why: { en: 'Scripts cannot read it, but curl sends whatever it likes.', ru: 'Скрипты её не прочитают, но curl пошлёт что захочет.' } },
  ],
  build(x) {
    const o = orders(x);
    const field = x.d.pick(['role', 'level', 'access']);
    const boss = x.d.pick(['operator', 'admin', 'chief']);
    return {
      page: [`POST ${x.area}/enter  name=guest`, `${o.line}   ${boss} only`],
      start: () => (req, path, ctx) => {
        if (path === '/enter') return req.method === 'POST' ? text(200, 'Welcome, guest.', { 'set-cookie': `${field}=guest` }) : no('use POST', 405);
        return o.take(req, path, ctx, () => (cookies(req)[field] === boss ? null : no(`${field} is ${cookies(req)[field] ?? 'missing'}, need ${boss}`)));
      },
      hints: [
        {
          en: `Come in as a guest and look at the cookie the server gives you: {{curl -i -d "name=guest" ${x.url}/enter}}`,
          ru: `Войди гостем и посмотри, какую cookie выдаст сервер: {{curl -i -d "name=guest" ${x.url}/enter}}`,
          done: got(new RegExp(`set-cookie: ${field}=`)),
        },
        last(o.curl(`-b "${field}=${boss}"`), 'The server believes the cookie, and you write the cookie', 'Сервер верит cookie, а пишешь её ты'),
      ],
    };
  },
};

const login: Hole = {
  id: 'login',
  weakness: { name: { en: 'SQL injection', ru: 'SQL-инъекция' }, cwe: 89 },
  lesson: {
    en: 'The name was glued into the query, so a quote ended the text and the rest was read as a command. Two dashes then threw the check of the password away.',
    ru: 'Имя вклеили в запрос, поэтому кавычка закончила текст, а остальное база прочитала как команду. Два дефиса выбросили проверку пароля.',
  },
  ask: { en: 'Which login cannot be fooled?', ru: 'Какой вход не обмануть?' },
  options: [
    { code: "db.get('... WHERE name = ? AND pass = ?', [name, hash])", ok: true, why: { en: 'The values travel beside the query and are never read as commands.', ru: 'Значения едут отдельно от запроса и никогда не читаются как команды.' } },
    { code: "if (name.includes('--')) return refuse()", why: { en: "' OR '1'='1 needs no dashes.", ru: "' OR '1'='1 обходится без дефисов." } },
    { code: '<input name="name" pattern="[a-z.]+">', why: { en: 'The browser checks that, and curl is not a browser.', ru: 'Это проверяет браузер, а curl не браузер.' } },
  ],
  build(x) {
    const o = orders(x);
    const who = x.d.pick(NAMES);
    const pass = x.d.hex(10);
    const cookie = x.d.hex(8);
    return {
      page: [`On duty: ${who}`, `POST ${x.area}/login  user=...&pass=...`, `${o.line}   after login`],
      start: () => (req, path, ctx) => {
        if (path === '/login') {
          if (req.method !== 'POST') return no('use POST', 405);
          const { user = '', pass: p = '' } = readBody(req) ?? {};
          const sql = `SELECT name FROM staff WHERE name = '${user}' AND pass = '${p}'`;
          try {
            return query({ staff: [{ name: who, pass }] }, sql).length ? text(200, `Good evening, ${who}.`, { 'set-cookie': `sid=${cookie}` }) : no('wrong name or password', 401);
          } catch (e) {
            if (!(e instanceof SqlError)) throw e;
            return json(500, { error: e.message, query: sql });
          }
        }
        return o.take(req, path, ctx, () => (sid(req) === cookie ? null : no('log in first', 401)));
      },
      hints: [
        {
          en: `Put a quote into the name and read the error: {{curl -d "user=${who}'&pass=x" ${x.url}/login}}`,
          ru: `Поставь в имени кавычку и прочитай ошибку: {{curl -d "user=${who}'&pass=x" ${x.url}/login}}`,
          done: got(/"query"/),
        },
        {
          en: `Two dashes begin a comment in SQL, and the check of the password is behind them: {{curl -d "user=${who}' --&pass=x" ${x.url}/login}}`,
          ru: `Два дефиса начинают в SQL комментарий, и проверка пароля окажется в нём: {{curl -d "user=${who}' --&pass=x" ${x.url}/login}}`,
          done: got(/Good evening/),
        },
        last(o.curl(), 'The cookie is already with you', 'Cookie уже у тебя'),
      ],
    };
  },
};

const backup: Hole = {
  id: 'backup',
  weakness: { name: { en: 'A forgotten backup', ru: 'Забытая резервная копия' }, cwe: 530 },
  lesson: {
    en: 'The server runs a file ending in php, but one that ends in bak is only text, and it hands it out. Copies made by editors and by people in a hurry are worth a look on every site.',
    ru: 'Файл с концом php сервер выполняет, а файл с концом bak для него просто текст, и он его отдаёт. Копии, оставленные редактором или человеком второпях, стоит поискать на любом сайте.',
  },
  ask: { en: 'How do you keep the key out of reach?', ru: 'Как убрать ключ подальше?' },
  options: [
    { code: 'KEY=... in the environment, and nothing but public/ is served', ok: true, why: { en: 'Files that are not in the public folder cannot be asked for, copies included.', ru: 'Файлы не из открытой папки попросить нельзя, и копии тоже.' } },
    { code: 'location ~ config.php { deny all; }', why: { en: 'The copy has another name.', ru: 'А копия называется иначе.' } },
    { code: 'mv config.php.bak config.php.old', why: { en: 'The same file under a name from the same word list.', ru: 'Тот же файл под именем из того же словаря.' } },
  ],
  build(x) {
    const o = orders(x);
    const key = `k-${x.d.hex(6)}`;
    const file = x.d.pick(['config.php.bak', 'config.php~', 'config.bak']);
    return {
      page: [`Settings are in ${x.area}/config.php`, `${o.line}   needs X-Key`],
      start: () => (req, path, ctx) => {
        if (path === '/config.php') return text(200, '');
        if (path === `/${file}`) return text(200, `<?php\n// key for the lights, header X-Key\n$KEY = '${key}';`);
        return o.take(req, path, ctx, () => keyIs(req, key));
      },
      hints: [
        {
          en: `config.php runs and shows nothing. Somebody may have left a copy next to it: {{fuzz @paths curl ${x.url}/FUZZ}}`,
          ru: `config.php выполняется и ничего не показывает. Но рядом могли забыть копию: {{fuzz @paths curl ${x.url}/FUZZ}}`,
          done: got(new RegExp(`${file.replace('.', '\\.')}`)),
        },
        { en: `Read the copy: {{curl ${x.url}/${file}}}`, ru: `Прочитай копию: {{curl ${x.url}/${file}}}`, done: got(new RegExp(key)) },
        last(o.curl(`-H "X-Key: ${key}"`)),
      ],
    };
  },
};

/** Both token holes look the same from outside. */
function tokens(x: Setup, secret: string, none: boolean) {
  const o = orders(x);
  const guest = signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'guest', role: 'viewer' }, secret);
  return {
    o,
    page: [`GET ${x.area}/token   a pass for guests`, `${o.line}   Authorization: Bearer, role operator`],
    start: () => (req: Req, path: string, ctx: Ctx) => {
      if (path === '/token') return json(200, { token: guest });
      return o.take(req, path, ctx, () => {
        const token = decodeJwt(bearer(req.headers.authorization));
        if (!token) return no('no token', 401);
        const open = none && String(token.header.alg).toLowerCase() === 'none';
        if (!open && token.signature !== hs256(token.signed, secret)) return no('bad signature', 401);
        return token.payload.role === 'operator' ? null : no(`role is ${String(token.payload.role)}`);
      });
    },
    read: {
      en: `Take a pass: {{curl ${x.url}/token}}. Then see what is in it, a token is only encoded: {{jwt decode ${guest}}}`,
      ru: `Возьми пропуск: {{curl ${x.url}/token}}. Потом посмотри, что внутри, ведь токен просто закодирован: {{jwt decode ${guest}}}`,
      done: got(/"role": ?"viewer"/),
    } satisfies Hint,
    guest,
  };
}

const weakKey: Hole = {
  id: 'weak-key',
  weakness: { name: { en: 'A weak signing key', ru: 'Слабый ключ подписи' }, cwe: 1391 },
  lesson: {
    en: 'A signature is only as good as its key. Anybody who has one token can try millions of words against it at home, without a single request to the server.',
    ru: 'Подпись хороша настолько, насколько хорош ключ. Имея один токен, можно дома перебрать миллионы слов и не послать серверу ни одного запроса.',
  },
  ask: { en: 'Which key will last?', ru: 'Какой ключ устоит?' },
  options: [
    { code: 'KEY=$(openssl rand -hex 32)', ok: true, why: { en: 'Random and long: no list contains it.', ru: 'Случайный и длинный: ни в одном словаре такого нет.' } },
    { code: "const KEY = 'Gr33n-L1ght!'", why: { en: 'Crackers know all about swapped letters.', ru: 'Про замену букв цифрами переборщики давно знают.' } },
    { code: 'limit(requests, 5, "1m")', why: { en: 'The guessing happens at the attacker’s place, the server never sees it.', ru: 'Перебор идёт у атакующего дома, сервер его не увидит.' } },
  ],
  build(x) {
    const secret = x.d.pick(WORDS);
    const { o, page, start, read, guest } = tokens(x, secret, false);
    const forged = signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'guest', role: 'operator' }, secret);
    return {
      page,
      start,
      hints: [
        read,
        { en: `The key may be a common word: {{jwt crack ${guest}}}`, ru: `Ключом может быть обычное слово: {{jwt crack ${guest}}}`, done: got(new RegExp(`\\b${secret}\\b`)) },
        {
          en: `The key is ${secret}. Sign a pass of your own: {{jwt sign '{"alg":"HS256","typ":"JWT"}' '{"sub":"guest","role":"operator"}' ${secret}}}`,
          ru: `Ключ — ${secret}. Подпиши собственный пропуск: {{jwt sign '{"alg":"HS256","typ":"JWT"}' '{"sub":"guest","role":"operator"}' ${secret}}}`,
          done: got(new RegExp(forged.slice(-20))),
        },
        last(o.curl(`-H "Authorization: Bearer ${forged}"`)),
      ],
    };
  },
};

const noKey: Hole = {
  id: 'no-key',
  weakness: { name: { en: 'Signature not checked (alg: none)', ru: 'Подпись не проверяется (alg: none)' }, cwe: 347 },
  lesson: {
    en: 'The token itself says how it is signed, and the server believed it. “Not at all” was among the answers it accepted.',
    ru: 'Токен сам сообщает, как он подписан, и сервер ему поверил. Ответ «никак» его тоже устроил.',
  },
  ask: { en: 'Who decides on the algorithm?', ru: 'Кто выбирает алгоритм?' },
  options: [
    { code: "jwt.verify(token, KEY, { algorithms: ['HS256'] })", ok: true, why: { en: 'The server does, and the token has no say.', ru: 'Сервер, а мнение токена никого не интересует.' } },
    { code: "if (header.alg === 'none') return refuse()", why: { en: 'None and nOnE mean the same to many libraries.', ru: 'None и nOnE для многих библиотек значат то же самое.' } },
    { code: 'const KEY = randomBytes(64)', why: { en: 'The best key does not help if nobody checks the signature.', ru: 'Лучший ключ не поможет, если подпись не проверяют.' } },
  ],
  build(x) {
    const { o, page, start, read } = tokens(x, x.d.hex(32), true);
    const forged = signJwt({ alg: 'none', typ: 'JWT' }, { sub: 'guest', role: 'operator' });
    return {
      page,
      start,
      hints: [
        read,
        {
          en: `The header of the token names its own algorithm. Say there is none: {{jwt sign '{"alg":"none","typ":"JWT"}' '{"sub":"guest","role":"operator"}'}}`,
          ru: `Заголовок токена сам называет алгоритм. Скажи, что его нет: {{jwt sign '{"alg":"none","typ":"JWT"}' '{"sub":"guest","role":"operator"}'}}`,
          done: got(new RegExp(forged.slice(0, 30))),
        },
        last(o.curl(`-H "Authorization: Bearer ${forged}"`)),
      ],
    };
  },
};

const profile: Hole = {
  id: 'profile',
  weakness: { name: { en: 'Mass assignment', ru: 'Массовое присваивание' }, cwe: 915 },
  lesson: {
    en: 'The form offers one field, but the server saved everything it was sent. Compare what you may change with what the server shows you: the difference is worth a try.',
    ru: 'В форме одно поле, но сервер сохранил всё, что ему прислали. Сравни, что тебе дают менять и что сервер показывает: разницу стоит попробовать.',
  },
  ask: { en: 'How should the profile be saved?', ru: 'Как сохранять профиль?' },
  options: [
    { code: 'user.phone = String(body.phone)', ok: true, why: { en: 'One named field and nothing else.', ru: 'Одно названное поле и ничего больше.' } },
    { code: 'delete body.role; Object.assign(user, body)', why: { en: 'The next important field will not be on your list.', ru: 'Следующего важного поля в твоём списке не окажется.' } },
    { code: '<input name="role" type="hidden" disabled>', why: { en: 'The server never sees what is disabled in the form.', ru: 'Сервер не узнает, что в форме было отключено.' } },
  ],
  build(x) {
    const o = orders(x);
    const key = `guest-${x.d.hex(4)}`;
    const field = x.d.pick(['role', 'rank', 'group']);
    const boss = x.d.pick(['operator', 'chief']);
    const auth = `-H "X-Key: ${key}"`;
    return {
      page: [`Your key: X-Key: ${key}`, `GET ${x.area}/me`, `PATCH ${x.area}/me  {"phone":"2-14"}`, `${o.line}   ${boss} only`],
      start: () => {
        const me: Record<string, unknown> = { name: 'guest', phone: '', [field]: 'guest' };
        return (req, path, ctx) => {
          if (path === '/me') {
            const wrong = keyIs(req, key);
            if (wrong) return wrong;
            if (req.method === 'GET') return json(200, me);
            if (req.method !== 'PATCH') return no('use PATCH', 405);
            const body = readBody(req);
            if (!body) return badJson();
            for (const k of Object.keys(me)) if (Object.hasOwn(body, k)) me[k] = body[k];
            return json(200, me);
          }
          return o.take(req, path, ctx, () => keyIs(req, key) ?? (me[field] === boss ? null : no(`${field} is ${String(me[field])}`)));
        };
      },
      hints: [
        {
          en: `See what the server keeps about you: {{curl ${auth} ${x.url}/me}}. Is there more than the phone?`,
          ru: `Посмотри, что сервер о тебе хранит: {{curl ${auth} ${x.url}/me}}. Там ведь не только телефон?`,
          done: got(new RegExp(`"${field}": ?"guest"`)),
        },
        {
          en: `Change the field nobody has offered you: {{curl -X PATCH ${auth} -d '{"${field}":"${boss}"}' ${x.url}/me}}`,
          ru: `Поменяй поле, которое тебе не предлагали: {{curl -X PATCH ${auth} -d '{"${field}":"${boss}"}' ${x.url}/me}}`,
          done: got(new RegExp(`"${field}": ?"${boss}"`)),
        },
        last(o.curl(auth)),
      ],
    };
  },
};

const address: Hole = {
  id: 'address',
  weakness: { name: { en: 'Trusting X-Forwarded-For', ru: 'Доверие к X-Forwarded-For' }, cwe: 290 },
  lesson: {
    en: 'Proxies write the address of the visitor into a header, but so can the visitor. Only a header set by your own proxy means anything, and an address is not a password anyway.',
    ru: 'Прокси записывают адрес гостя в заголовок, но это может сделать и сам гость. Что-то значит только заголовок от собственного прокси, да и адрес всё равно не пароль.',
  },
  ask: { en: 'How should the office be recognised?', ru: 'Как узнавать своих?' },
  options: [
    { code: 'if (!verify(req.headers.authorization)) return refuse()', ok: true, why: { en: 'A key proves who you are, wherever you sit.', ru: 'Ключ доказывает, кто ты, где бы ты ни сидел.' } },
    { code: "const ip = req.headers['x-real-ip']", why: { en: 'Another header, the same pen.', ru: 'Другой заголовок, но пишет его та же рука.' } },
    { code: "const ip = xff.split(',')[0]", why: { en: 'The first address in the list is exactly the one the visitor has written.', ru: 'Первый адрес в списке — как раз тот, который вписал гость.' } },
  ],
  build(x) {
    const o = orders(x);
    const office = `10.${x.d.int(1, 40)}.${x.d.int(1, 9)}.${x.d.int(2, 250)}`;
    return {
      page: [`${o.line}   only from the office, ${office}`],
      start: () => (req, path, ctx) =>
        o.take(req, path, ctx, () => {
          const from = (req.headers['x-forwarded-for'] ?? '203.0.113.5').split(',')[0].trim();
          return from === office ? null : no(`you come from ${from}, only ${office} may do this`);
        }),
      hints: [
        {
          en: `Try it and read the refusal: {{${o.curl()}}}. How does the server know your address behind a proxy?`,
          ru: `Попробуй и прочитай отказ: {{${o.curl()}}}. Откуда сервер за прокси знает твой адрес?`,
          done: got(/you come from/),
        },
        last(o.curl(`-H "X-Forwarded-For: ${office}"`), 'A proxy writes it into a header, and so can you', 'Прокси пишет его в заголовок, и ты тоже можешь'),
      ],
    };
  },
};

const ticket: Hole = {
  id: 'ticket',
  weakness: { name: { en: 'Predictable tokens', ru: 'Предсказуемые номера' }, cwe: 340 },
  lesson: {
    en: 'The ticket was the only key, and the tickets were counted one by one. Take two or three of anything a server gives out and compare them: an order is soon seen.',
    ru: 'Билет был единственным ключом, а билеты выдавали по порядку. Возьми у сервера два-три любых номера и сравни: порядок виден быстро.',
  },
  ask: { en: 'How should tickets be made?', ru: 'Как выдавать билеты?' },
  options: [
    { code: "crypto.randomBytes(16).toString('hex')", ok: true, why: { en: 'Nothing follows from your own ticket about the others.', ru: 'По своему билету ничего не узнать о чужих.' } },
    { code: 'md5(String(++last))', why: { en: 'Still counting: numbers can be hashed at home as well.', ru: 'Всё тот же счёт: хеши от чисел можно посчитать и дома.' } },
    { code: 'Date.now().toString(36)', why: { en: 'The time is known almost to the second.', ru: 'Время известно почти до секунды.' } },
  ],
  build(x) {
    const o = orders(x);
    const first = x.d.int(4200, 8800);
    const boss = first - x.d.int(3, 17);
    return {
      page: [`POST ${x.area}/ticket   your ticket for tonight`, `GET ${x.area}/ticket/0000   whose ticket is it`, `${o.line}   needs X-Ticket of an operator`],
      start: () => {
        let next = first;
        return (req, path, ctx) => {
          if (path === '/ticket') return req.method === 'POST' ? json(200, { ticket: next++, holder: 'guest' }) : no('use POST', 405);
          const n = /^\/ticket\/(\d{4})$/.exec(path)?.[1];
          if (n) return Number(n) === boss ? json(200, { ticket: boss, holder: 'operator' }) : no('not in use', 404);
          return o.take(req, path, ctx, () => (req.headers['x-ticket'] === String(boss) ? null : no('not the ticket of an operator', 401)));
        };
      },
      hints: [
        {
          en: `Take two tickets and compare the numbers: {{curl -X POST ${x.url}/ticket}}`,
          ru: `Возьми два билета и сравни номера: {{curl -X POST ${x.url}/ticket}}`,
          done: got(/"holder": ?"guest"/),
        },
        {
          en: `They go one by one, and the operator came a little before you: {{fuzz ${first - 20}..${first} curl ${x.url}/ticket/FUZZ}}`,
          ru: `Они идут подряд, а оператор пришёл чуть раньше тебя: {{fuzz ${first - 20}..${first} curl ${x.url}/ticket/FUZZ}}`,
          done: got(/"holder": ?"operator"/),
        },
        last(o.curl(`-H "X-Ticket: ${boss}"`)),
      ],
    };
  },
};

const verb: Hole = {
  id: 'verb',
  weakness: { name: { en: 'Only one method is guarded', ru: 'Закрыт только один метод' }, cwe: 650 },
  lesson: {
    en: 'The guard stood at one door, and the same room had others. Ask any interesting address with GET, POST, PUT, PATCH and DELETE, and see who answers differently.',
    ru: 'Охрана стояла у одной двери, а в комнату вели и другие. Спроси любой интересный адрес методами GET, POST, PUT, PATCH и DELETE и посмотри, кто ответит иначе.',
  },
  ask: { en: 'Where does the check belong?', ru: 'Где место проверке?' },
  options: [
    { code: "app.use('/phase', onlyOperators)", ok: true, why: { en: 'Before every method, those of tomorrow included.', ru: 'Перед любым методом, включая те, что появятся завтра.' } },
    { code: "app.put('/phase', onlyOperators, change)", why: { en: 'One more door, and PATCH is next.', ru: 'Ещё одна дверь, а следующей будет PATCH.' } },
    { code: "res.setHeader('Allow', 'POST')", why: { en: 'That is a sign on the door, not a lock.', ru: 'Это табличка на двери, а не замок.' } },
  ],
  build(x) {
    const { id, axis, url, area, d } = x;
    const open = d.pick(['PUT', 'PATCH']);
    const body = `-d "signal=${id}&phase=${axis}" ${url}/phase`;
    return {
      page: [`POST ${area}/phase  signal=M-01&phase=NS   operators only`],
      start: () => (req, path, ctx) => {
        if (path !== '/phase') return null;
        if (req.method === 'POST') return no('POST is for operators');
        if (req.method !== open) return no(`${req.method} is not supported`, 405);
        const b = readBody(req);
        return b ? setPhase(ctx, String(b.signal ?? ''), b.phase) : badJson();
      },
      hints: [
        {
          en: `See what the server says to an order: {{curl ${body}}}. It speaks of the method, doesn't it?`,
          ru: `Посмотри, что сервер ответит на команду: {{curl ${body}}}. Речь ведь про метод?`,
          done: got(/POST is for operators/),
        },
        {
          en: `Try the other methods: {{fuzz GET,PUT,PATCH,DELETE curl -X FUZZ -d "signal=M-01" ${url}/phase}}. One of them is not refused, it only lacks the phase.`,
          ru: `Попробуй остальные методы: {{fuzz GET,PUT,PATCH,DELETE curl -X FUZZ -d "signal=M-01" ${url}/phase}}. Одному из них не отказали, ему лишь не хватило фазы.`,
          done: got(/phase must be/),
        },
        last(`curl -X ${open} ${body}`),
      ],
    };
  },
};

const inside: Hole = {
  id: 'inside',
  weakness: { name: { en: 'Server-side request forgery (SSRF)', ru: 'Подделка запросов от имени сервера (SSRF)' }, cwe: 918 },
  lesson: {
    en: 'The controller listens only to its neighbours, and the site is a neighbour that fetches any address it is told. Wherever a server takes an address from you, ask it to look inward.',
    ru: 'Контроллер слушает только соседей, а сайт как раз сосед, который сходит по любому адресу. Если сервер берёт у тебя адрес, попроси его заглянуть внутрь.',
  },
  ask: { en: 'What may the server fetch?', ru: 'Куда серверу можно ходить?' },
  options: [
    { code: 'const url = SITES[req.query.site]', ok: true, why: { en: 'The visitor picks from a list, the addresses stay with the server.', ru: 'Гость выбирает из списка, а адреса остаются у сервера.' } },
    { code: "if (url.includes('.lan')) return refuse()", why: { en: 'The same machine has an IP address too.', ru: 'У той же машины есть и IP-адрес.' } },
    { code: "if (!url.startsWith('http')) return refuse()", why: { en: 'The inner address starts with http as well.', ru: 'Внутренний адрес тоже начинается с http.' } },
  ],
  build(x) {
    const box = `${x.d.pick(['ctrl', 'relay', 'lights', 'core'])}.lan`;
    const param = x.d.pick(['url', 'site', 'page']);
    const ask = (to: string) => `curl "${x.url}/check?${param}=http://${to}"`;
    return {
      page: [`GET ${x.area}/check?${param}=http://example.test   is the site up?`, `Lights: http://${box}/M-01/NS   inner network only`],
      start: () => (req, path, ctx) => {
        if (path !== '/check') return null;
        const m = /^http:\/\/([^/]+)(\/.*)?$/.exec(req.query[param] ?? '');
        if (!m) return no(`${param} must start with http://`, 400);
        if (m[1] !== box) return json(200, { up: m[1].endsWith('.test') });
        const order = /^\/([\w-]+)\/(\w+)$/.exec(m[2] ?? '');
        return order ? setPhase(ctx, order[1], order[2]) : text(200, `${box}: GET /M-01/NS`);
      },
      hints: [
        {
          en: `You cannot reach http://${box} yourself. But the site can, and it opens addresses for you: {{${ask(`${box}/`)}}}`,
          ru: `До http://${box} тебе самому не достучаться. Но сайт может, и он открывает адреса за тебя: {{${ask(`${box}/`)}}}`,
          done: got(new RegExp(`${box}: GET`)),
        },
        last(ask(`${box}/${x.id}/${x.axis}`), 'Now let it pass on your order', 'Теперь пусть передаст твою команду'),
      ],
    };
  },
};

const files: Hole = {
  id: 'files',
  weakness: { name: { en: 'Path traversal', ru: 'Выход за пределы папки' }, cwe: 22 },
  lesson: {
    en: 'Two dots mean “one folder up”, and the server followed them out of the folder it wanted to show. Deleting ../ does not help either: what is left may form a new one.',
    ru: 'Две точки значат «на папку выше», и сервер послушно вышел из папки, которую хотел показать. Вырезать ../ тоже бесполезно: из остатков может сложиться новое.',
  },
  ask: { en: 'How do you stay inside the folder?', ru: 'Как остаться внутри папки?' },
  options: [
    { code: 'const p = path.resolve(DIR, name)\nif (!p.startsWith(DIR + path.sep)) return refuse()', ok: true, why: { en: 'First work out where the name really leads, then look whether it is inside.', ru: 'Сначала выяснить, куда имя ведёт на самом деле, потом проверить, внутри ли это.' } },
    { code: "name = name.replaceAll('../', '')", why: { en: '....// turns into ../ exactly because of that.', ru: '....// именно поэтому и превращается в ../' } },
    { code: "if (name.startsWith('..')) return refuse()", why: { en: 'x/../../ starts quite innocently.', ru: 'x/../../ начинается вполне невинно.' } },
  ],
  build(x) {
    const o = orders(x);
    const key = `k-${x.d.hex(6)}`;
    const strict = x.d.int(0, 1) === 1;
    const up = strict ? '....//' : '../';
    const ask = (name: string) => `curl "${x.url}/file?name=${name}"`;
    const plain: Hint = {
      en: `Two dots lead one folder up: {{${ask('../key.txt')}}}`,
      ru: `Две точки ведут на папку выше: {{${ask('../key.txt')}}}`,
      done: got(strict ? /no file \/srv\/open\/key\.txt/ : new RegExp(key)),
    };
    return {
      page: [`GET ${x.area}/file?name=rules.txt   files from /srv/open`, `The key is in /srv/key.txt, out of reach`, `${o.line}   needs X-Key`],
      start: () => (req, path, ctx) => {
        if (path === '/file') {
          const name = strict ? (req.query.name ?? '').replaceAll('../', '') : (req.query.name ?? '');
          const at: string[] = [];
          for (const part of `/srv/open/${name}`.split('/')) {
            if (part === '..') at.pop();
            else if (part && part !== '.') at.push(part);
          }
          const full = `/${at.join('/')}`;
          if (full === '/srv/key.txt') return text(200, `X-Key: ${key}`);
          return full === '/srv/open/rules.txt' ? text(200, 'Drive on the right.') : text(404, `no file ${full}`);
        }
        return o.take(req, path, ctx, () => keyIs(req, key));
      },
      hints: [
        plain,
        ...(strict
          ? [
              {
                en: `The server cuts ../ out, but only once. Write it so that a new one appears after the cut: {{${ask(`${up}key.txt`)}}}`,
                ru: `Сервер вырезает ../, но только один раз. Напиши так, чтобы после вырезания сложилось новое: {{${ask(`${up}key.txt`)}}}`,
                done: got(new RegExp(key)),
              },
            ]
          : []),
        last(o.curl(`-H "X-Key: ${key}"`)),
      ],
    };
  },
};

const pin: Hole = {
  id: 'pin',
  weakness: { name: { en: 'No limit on attempts', ru: 'Нет ограничения на число попыток' }, cwe: 307 },
  lesson: {
    en: 'Three digits are a thousand options, and a loop needs a second for that. Short codes are only safe where somebody counts the mistakes.',
    ru: 'Три цифры — это тысяча вариантов, циклу хватит секунды. Короткие коды безопасны только там, где кто-то считает ошибки.',
  },
  ask: { en: 'What stops the guessing?', ru: 'Что остановит перебор?' },
  options: [
    { code: 'if (++panel.errors >= 5) lockFor(panel, minutes(15))', ok: true, why: { en: 'The panel counts, whoever is asking.', ru: 'Считает сам щиток, кто бы ни спрашивал.' } },
    { code: 'if (errors.from(req.ip) >= 5) return tooMany()', why: { en: 'The next address starts from zero.', ru: 'Следующий адрес начнёт с нуля.' } },
    { code: 'PIN = "0417" // one digit more', why: { en: 'Ten seconds instead of one.', ru: 'Десять секунд вместо одной.' } },
  ],
  build(x) {
    const o = orders(x);
    const code = String(x.d.int(120, 989));
    const cookie = x.d.hex(8);
    return {
      page: [`POST ${x.area}/unlock  pin=000   three digits`, `${o.line}   when unlocked`],
      start: () => (req, path, ctx) => {
        if (path === '/unlock') {
          if (req.method !== 'POST') return no('use POST', 405);
          return String((readBody(req) ?? {}).pin ?? '') === code ? text(200, 'Unlocked.', { 'set-cookie': `sid=${cookie}` }) : text(403, 'Wrong PIN.');
        }
        return o.take(req, path, ctx, () => (sid(req) === cookie ? null : no('locked', 401)));
      },
      hints: [
        {
          en: `Nobody counts the mistakes, so try them all: {{fuzz 000..999 curl -d "pin=FUZZ" ${x.url}/unlock}}`,
          ru: `Ошибки никто не считает, значит, можно перебрать всё: {{fuzz 000..999 curl -d "pin=FUZZ" ${x.url}/unlock}}`,
          done: got(/Unlocked/),
        },
        last(o.curl(), 'The cookie is already with you', 'Cookie уже у тебя'),
      ],
    };
  },
};

export const holes: Hole[] = [notes, role, login, backup, weakKey, noKey, profile, address, ticket, verb, inside, files, pin];
