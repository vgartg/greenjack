import type { Ctx, Weakness } from '../missions/types';
import { got, type Hint } from '../missions/steps';
import { json, readBody, text, type Req, type Res } from '../net/http';
import type { Text } from '../ui/i18n';
import type { Dice } from './dice';
import { signOf } from './doors';

/** The first half of a mission of the week: an office that gives out passes, and a way to get one that is not meant for you. */
export interface Lock {
  id: string;
  weakness: Weakness;
  lesson: Text;
  build(d: Dice, base: string, pass: string): { page: string[]; start(): (req: Req, ctx: Ctx) => Res | null; hints: Hint[] };
}

/** The first line of the office, by which the game knows that it has been found. */
export const OFFICE = signOf('pass office');
/** The browser keeps the pass and shows it at the next door by itself. */
const granted = (pass: string) => text(200, 'Your pass is a cookie. Show it at the crew site.', { 'set-cookie': `pass=${pass}` });
const has = (pass: string) => got(new RegExp(`set-cookie: pass=${pass}`, 'i'));
const no = (error: string, more: object = {}) => json(200, { ok: false, error, ...more });
const isPost = (req: Req, path: string) => req.method === 'POST' && req.path === path;

const stamps: Lock = {
  id: 'stamps',
  weakness: { name: { en: 'Race condition', ru: 'Состояние гонки' }, cwe: 362 },
  lesson: {
    en: 'The office looked whether you had a stamp already and wrote it down a moment later. Requests that came in between all saw an empty card.',
    ru: 'Бюро сначала смотрело, есть ли у тебя штамп, и только потом записывало. Запросы, которые успели между этими шагами, увидели пустую карточку.',
  },
  build: (d, base, pass) => {
    const need = d.int(3, 5);
    return {
      page: ['POST /stamp   one stamp for every visitor', `POST /pass    needs ${need} stamps`, 'GET /card     how many you have'],
      start: () => {
        let count = 0;
        let used = false;
        return (req) => {
          if (req.path === '/card') return json(200, { stamps: count, needed: need });
          if (isPost(req, '/stamp')) {
            // Whoever comes in the same instant has read the same card.
            const read = (req.crowd ?? {}) as { used?: boolean };
            read.used ??= used;
            if (read.used) return no('you have had your stamp');
            used = true;
            count++;
            return json(200, { ok: true, stamps: count });
          }
          if (isPost(req, '/pass')) return count >= need ? granted(pass) : no('not enough stamps', { stamps: count, needed: need });
          return null;
        };
      },
      hints: [
        {
          en: `One stamp each, and you need ${need}. The office checks first and writes afterwards. Send several requests in the same instant, before you have had any: {{together ${need} curl -X POST ${base}/stamp}}`,
          ru: `Штамп даётся один, а нужно ${need}. Бюро сначала проверяет, потом записывает. Отправь несколько запросов в одно мгновение, пока штампа ещё нет: {{together ${need} curl -X POST ${base}/stamp}}`,
          done: got(new RegExp(`"stamps": ?${need}\\b`)),
        },
        { en: `With enough stamps the pass is yours: {{curl -X POST ${base}/pass}}`, ru: `Штампов хватает, забирай пропуск: {{curl -X POST ${base}/pass}}`, done: has(pass) },
      ],
    };
  },
};

const twice: Lock = {
  id: 'twice',
  weakness: { name: { en: 'Path traversal past a filter', ru: 'Выход за пределы папки в обход фильтра' }, cwe: 22 },
  lesson: {
    en: 'The filter looked for dots, and the code behind it decoded the name once more. Whatever is checked has to be checked in its last form.',
    ru: 'Фильтр искал точки, а код за ним раскодировал имя ещё раз. Проверять надо то, что получится в самом конце.',
  },
  build: (d, base, pass) => {
    const code = d.hex(8);
    return {
      page: ['GET /forms?name=visit.txt   forms to fill in', 'POST /pass   code=...       the code of the night is in ../night.key, one folder above the forms'],
      start: () => (req) => {
        if (req.path === '/forms') {
          const name = req.query.name ?? '';
          if (/\.\.|[\\/]/.test(name)) return no('dots and slashes are not allowed');
          let file = name;
          try {
            file = decodeURIComponent(name);
          } catch {
            /* stays as it is */
          }
          if (file === '../night.key') return text(200, `code of the night: ${code}`);
          return file === 'visit.txt' ? text(200, 'Name: ____\nReason: ____') : no('no such form', { looked_for: file });
        }
        if (isPost(req, '/pass')) return String(readBody(req)?.code ?? '') === code ? granted(pass) : no('wrong code');
        return null;
      },
      hints: [
        {
          en: `Dots are refused. Encode them and see what the answer says it has looked for: {{curl "${base}/forms?name=%252e"}}. The name is decoded twice, and the filter stands in between.`,
          ru: `Точки не пускают. Закодируй их и посмотри, что, по словам ответа, он искал: {{curl "${base}/forms?name=%252e"}}. Имя раскодируют дважды, а фильтр стоит посередине.`,
          done: got(/"looked_for": ?"\./),
        },
        { en: `So the whole way up fits through: {{curl "${base}/forms?name=%252e%252e%252fnight.key"}}`, ru: `Значит, так пройдёт и весь путь наверх: {{curl "${base}/forms?name=%252e%252e%252fnight.key"}}`, done: got(new RegExp(code)) },
        { en: `Hand the code in: {{curl -d "code=${code}" ${base}/pass}}`, ru: `Сдай код: {{curl -d "code=${code}" ${base}/pass}}`, done: has(pass) },
      ],
    };
  },
};

const digits: Lock = {
  id: 'digits',
  weakness: { name: { en: 'An answer that says too much', ru: 'Слишком подробный ответ' }, cwe: 203 },
  lesson: {
    en: 'A million codes are too many to try, but the answer told how many digits were right. That makes sixty. A check should say yes or no and nothing else.',
    ru: 'Миллион кодов не перебрать, но ответ сообщал, сколько цифр верны. Осталось шестьдесят попыток. Проверка должна отвечать только да или нет.',
  },
  build: (d, base, pass) => {
    const code = Array.from({ length: 6 }, () => d.int(0, 9)).join('');
    const at = (n: number) => `${code.slice(0, n)}FUZZ${'0'.repeat(5 - n)}`;
    return {
      page: ['POST /pass   code=000000   six digits, changed every night'],
      start: () => (req) => {
        if (!isPost(req, '/pass')) return null;
        const told = String(readBody(req)?.code ?? '');
        if (!/^\d{6}$/.test(told)) return no('six digits, please');
        if (told === code) return granted(pass);
        let right = 0;
        while (told[right] === code[right]) right++;
        return no('wrong code', { compared: right + 1 });
      },
      hints: [
        {
          en: `Send any code and look at {{compared}}: the office stops at the first wrong digit and says where. So digits can be found one by one: {{fuzz 0..9 curl -d "code=${at(0)}" ${base}/pass}}`,
          ru: `Отправь любой код и посмотри на {{compared}}: бюро останавливается на первой неверной цифре и говорит, на какой. Значит, цифры можно искать по одной: {{fuzz 0..9 curl -d "code=${at(0)}" ${base}/pass}}`,
        },
        {
          en: `The odd answer out is the right digit. The first one is ${code[0]}. Go on with the next place: {{fuzz 0..9 curl -d "code=${at(1)}" ${base}/pass}}`,
          ru: `Ответ, не похожий на остальные, и есть верная цифра. Первая: ${code[0]}. Переходи к следующей: {{fuzz 0..9 curl -d "code=${at(1)}" ${base}/pass}}`,
        },
        { en: `Six rounds later the code is ${code}: {{curl -d "code=${code}" ${base}/pass}}`, ru: `Через шесть кругов код известен, это ${code}: {{curl -d "code=${code}" ${base}/pass}}`, done: has(pass) },
      ],
    };
  },
};

const row = (bytes: number[]) => bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');

const seal: Lock = {
  id: 'seal',
  weakness: { name: { en: 'Encryption without a check of integrity', ru: 'Шифрование без проверки целостности' }, cwe: 649 },
  lesson: {
    en: 'The card was secret but not protected from changes. With a cipher that adds the key byte by byte, whoever knows what is written can write something else. A card needs a signature as well.',
    ru: 'Содержимое карты скрыто, но от правок не защищено. Если шифр складывает ключ с текстом побайтно, то, зная запись, можно вписать другую. Карте нужна ещё и подпись.',
  },
  build: (d, base, pass) => {
    const key = Array.from({ length: 4 }, () => d.int(1, 255));
    const zone = d.int(2, 9);
    const plain = (level: number) => [0xca, 0x4d, zone, level];
    const sealed = (level: number) => row(plain(level).map((b, i) => b ^ key[i]));
    const crew = d.int(5, 12);
    const change = row([0, 0, 0, 1 ^ crew]);
    return {
      page: [
        `GET /card            your card, sealed with the key of the day (XOR)`,
        `what is inside       ca 4d ${row([zone])} 01   the last byte is the level, 01 is a guest`,
        `POST /pass card=...  from level ${row([crew])} up, the crew`,
      ],
      start: () => (req) => {
        if (req.path === '/card') return text(200, `card: ${sealed(1)}`);
        if (!isPost(req, '/pass')) return null;
        const bytes = String(readBody(req)?.card ?? '').match(/[0-9a-f]{2}/gi)?.map((x) => parseInt(x, 16)) ?? [];
        const open = bytes.map((b, i) => b ^ key[i % 4]);
        if (bytes.length !== 4 || open.slice(0, 3).some((b, i) => b !== plain(1)[i])) return no('this is not a card');
        return open[3] === crew ? granted(pass) : no('not your level', { level: open[3] });
      },
      hints: [
        { en: `Take your card first: {{curl ${base}/card}}. The office says itself what is inside.`, ru: `Сначала возьми свою карту: {{curl ${base}/card}}. Что внутри, бюро говорит само.`, done: got(new RegExp(`card: ${sealed(1)}`)) },
        {
          en: `With XOR a changed bit in the card is a changed bit inside. 01 becomes ${row([crew])} if the last byte is combined with ${row([1 ^ crew])}: {{C=$(xor "${sealed(1)}" "${change}")}}`,
          ru: `При XOR изменённый бит карты меняет тот же бит внутри. 01 превратится в ${row([crew])}, если сложить последний байт с ${row([1 ^ crew])}: {{C=$(xor "${sealed(1)}" "${change}")}}`,
        },
        { en: `Hand the new card in: {{curl -d "card=$C" ${base}/pass}}`, ru: `Сдай новую карту: {{curl -d "card=$C" ${base}/pass}}`, done: has(pass) },
      ],
    };
  },
};

const asks: Lock = {
  id: 'asks',
  weakness: { name: { en: 'NoSQL injection', ru: 'NoSQL-инъекция' }, cwe: 943 },
  lesson: {
    en: 'The office passed the JSON on to the database as it came. Instead of a code it got a condition, and the condition was true.',
    ru: 'Бюро передало JSON в базу как есть. Вместо кода пришло условие, и оно выполнилось.',
  },
  build: (d, base, pass) => {
    const name = d.pick(['wren', 'otto', 'pavel', 'ines', 'hugo']);
    return {
      page: ['POST /pass   {"name":"...","code":"..."}', `on duty tonight: ${name}`, 'engine: passes.findOne({ name, code })'],
      start: () => (req) => {
        if (!isPost(req, '/pass')) return null;
        const body = readBody(req);
        if (!body) return no('this is not JSON');
        if (body.name !== name) return no('nobody of that name is on duty');
        const { code } = body as { code?: unknown };
        if (code && typeof code === 'object') {
          const [[op, than] = ['', '']] = Object.entries(code);
          if ((op === '$ne' && than !== undefined) || (op === '$gt' && than === '') || (op === '$exists' && than === true) || (op === '$regex' && /^(\.\*|\.|\^)?$/.test(String(than)))) return granted(pass);
          return no('nothing found', { query: { name, code } });
        }
        return no('nothing found', { query: { name, code: String(code ?? '') } });
      },
      hints: [
        {
          en: `Try any code first and read the answer, it shows the question to the database: {{curl -d '{"name":"${name}","code":"1"}' ${base}/pass}}`,
          ru: `Сначала попробуй любой код и прочитай ответ, в нём виден запрос к базе: {{curl -d '{"name":"${name}","code":"1"}' ${base}/pass}}`,
          done: got(/"query"/),
        },
        {
          en: `The code goes in as it is. Instead of a word it may be a condition, for instance "not equal to nothing": {{curl -d '{"name":"${name}","code":{"$ne":""}}' ${base}/pass}}`,
          ru: `Код попадает туда как есть. Вместо слова можно передать условие, например «не равно пустому»: {{curl -d '{"name":"${name}","code":{"$ne":""}}' ${base}/pass}}`,
          done: has(pass),
        },
      ],
    };
  },
};

const front: Lock = {
  id: 'front',
  weakness: { name: { en: 'Two servers read one address differently', ru: 'Два сервера по-разному читают адрес' }, cwe: 436 },
  lesson: {
    en: 'The gate checked the address in the first line, the application believed a header. Whoever checks and whoever answers must look at the same thing.',
    ru: 'Ворота проверяли адрес из первой строки, а приложение верило заголовку. Тот, кто проверяет, и тот, кто отвечает, должны смотреть на одно и то же.',
  },
  build: (d, base, pass) => {
    const header = d.pick(['X-Original-URL', 'X-Rewrite-URL']);
    return {
      page: ['GET /pass     for the crew, the gate lets nobody else through', 'GET /status   how this site is built'],
      start: () => (req) => {
        if (req.path === '/status') return text(200, `gate: refuses /pass by the address in the first line\napplication: takes the address from ${header} if there is one`);
        if (req.path === '/pass') return no('the gate refuses /pass');
        const inner = req.headers[header.toLowerCase()];
        if (inner) return inner.split('?')[0] === '/pass' ? granted(pass) : no('application: no such page', { page: inner });
        return null;
      },
      hints: [
        { en: `The office tells how it is built: {{curl ${base}/status}}`, ru: `Бюро само рассказывает, как оно устроено: {{curl ${base}/status}}`, done: got(/application: takes/) },
        {
          en: `Ask the gate for the harmless front page and tell the application the other address: {{curl -H "${header}: /pass" ${base}/}}`,
          ru: `У ворот попроси безобидную главную страницу, а приложению назови другой адрес: {{curl -H "${header}: /pass" ${base}/}}`,
          done: has(pass),
        },
      ],
    };
  },
};

const purse: Lock = {
  id: 'purse',
  weakness: { name: { en: 'A negative amount', ru: 'Отрицательное количество' }, cwe: 1284 },
  lesson: {
    en: 'The till multiplied the price by whatever it was told. Minus a hundred cups of tea cost minus five hundred. Amounts have limits, and the server has to know them.',
    ru: 'Касса умножала цену на любое число. Минус сто чашек чая стоят минус пятьсот. У количества есть пределы, и знать их должен сервер.',
  },
  build: (d, base, pass) => {
    const price = d.int(40, 90) * 10;
    const tea = d.int(3, 9);
    const n = Math.ceil(price / tea);
    return {
      page: [`POST /buy   item=tea&n=1     ${tea} coins each`, `POST /buy   item=pass&n=1    ${price} coins`, 'GET /purse  what you have left'],
      start: () => {
        let coins = 10;
        return (req) => {
          if (req.path === '/purse') return json(200, { coins });
          if (!isPost(req, '/buy')) return null;
          const { item, n: told } = readBody(req) ?? {};
          const amount = Number(told);
          if (!Number.isInteger(amount) || !amount) return no('n is a whole number');
          const sum = (item === 'pass' ? price : item === 'tea' ? tea : NaN) * amount;
          if (Number.isNaN(sum)) return no('tea or pass');
          if (sum > coins) return no('not enough coins', { coins, needed: sum });
          coins -= sum;
          return item === 'pass' && amount > 0 ? granted(pass) : json(200, { ok: true, coins });
        };
      },
      hints: [
        {
          en: `Ten coins will not do. The till only checks that the amount is a whole number, so buy less than nothing: {{curl -d "item=tea&n=-${n}" ${base}/buy}}`,
          ru: `Десяти монет не хватит. Касса проверяет только, что количество целое, поэтому купи меньше, чем ничего: {{curl -d "item=tea&n=-${n}" ${base}/buy}}`,
          done: got(new RegExp(`"coins": ?${10 + n * tea}\\b`)),
        },
        { en: `Now there is enough for a pass: {{curl -d "item=pass&n=1" ${base}/buy}}`, ru: `Теперь хватит и на пропуск: {{curl -d "item=pass&n=1" ${base}/buy}}`, done: has(pass) },
      ],
    };
  },
};

export const locks: Lock[] = [stamps, twice, digits, seal, asks, front, purse];
