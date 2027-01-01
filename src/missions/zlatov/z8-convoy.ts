import { got } from '../steps';
import { badJson, bearer, order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const convoy: Mission = {
  id: 'convoy',
  title: { en: 'Two for the show', ru: 'Двое для отвода глаз' },
  weakness: { name: { en: 'Two spellings, one person', ru: 'Два написания одного имени' }, cwe: 178 },
  brief: {
    en: 'Three patrols this time, so one trick will not do. The city has put the guards of the junctions and the orange taxi into one desk. Anybody may open an account there, but only the engineer on duty gives orders. Names are compared letter by letter. Mostly.',
    ru: 'Патрулей сегодня три, одного фокуса не хватит. Защиту перекрёстков и оранжевое такси город свёл в один пульт. Завести учётку там может каждый, а приказывает только дежурный инженер. Имена сверяют буква в букву. Почти везде.',
  },
  known: [
    { en: 'The desk: {{http://desk2.zlatov.test/}}', ru: 'Пульт: {{http://desk2.zlatov.test/}}' },
    {
      en: `An account of your own: {{curl -d '{"name":"guest","pass":"1234"}' http://desk2.zlatov.test/register}}`,
      ru: `Своя учётка: {{curl -d '{"name":"guest","pass":"1234"}' http://desk2.zlatov.test/register}}`,
    },
    {
      en: 'An accident keeps two patrols busy, the taxi keeps one. Start with the one that is closest to being too late.',
      ru: 'Авария займёт два патруля, такси один. Начинай с того, с чем вот-вот опоздаешь.',
    },
  ],
  hints: [
    {
      en: 'Who is on duty? {{curl http://desk2.zlatov.test/}} says it. Try to register with that very name.',
      ru: 'Кто сегодня дежурит? Об этом пишет {{curl http://desk2.zlatov.test/}}. Попробуй завести учётку с этим именем.',
      done: got(/name is taken/),
    },
    {
      en: 'The name is taken only when every letter is the same. Is “Nina” the same as “NINA”? The register and the door may see that differently.',
      ru: 'Имя занято, только если совпадает каждая буква. «Nina» и «NINA» — это одно и то же? Регистрация и вход могут думать по-разному.',
      done: got(/"role":\s*"duty"/),
    },
    {
      en: `{{curl -d '{"name":"Nina","pass":"1234"}' http://desk2.zlatov.test/register}}, then {{curl -d '{"name":"Nina","pass":"1234"}' http://desk2.zlatov.test/login}}, and with the token: {{curl -H "Authorization: Bearer s-1" -d '{"junction":"M-09"}' http://desk2.zlatov.test/guard/off}} and {{curl -H "Authorization: Bearer s-1" -d '{"to":"M-10"}' http://desk2.zlatov.test/taxi}}`,
      ru: `{{curl -d '{"name":"Nina","pass":"1234"}' http://desk2.zlatov.test/register}}, потом {{curl -d '{"name":"Nina","pass":"1234"}' http://desk2.zlatov.test/login}}, а с токеном: {{curl -H "Authorization: Bearer s-1" -d '{"junction":"M-09"}' http://desk2.zlatov.test/guard/off}} и {{curl -H "Authorization: Bearer s-1" -d '{"to":"M-10"}' http://desk2.zlatov.test/taxi}}`,
    },
  ],
  route: ['W3', 'M-19', 'M-20', 'M-21', 'M-15', 'M-16', 'M-17', 'M-18', 'M-24', 'E3'],
  from: { kind: 'bank', name: { en: 'Pawn bank', ru: 'Ломбард' } },
  to: { kind: 'warehouse', name: { en: 'Customs store', ru: 'Таможенный склад' } },
  seed: 19,
  chase: { patrols: [{ gate: 'N4', after: 4 }, { gate: 'S2', after: 3 }, { gate: 'E4', after: 6 }] },
  gear: { crash: true, taxi: true },
  lesson: {
    en: 'One part of the program took two names for two people, another took them for one. Look for places where a name is written in another way: capitals, a space at the end, letters that look alike. Then ask each part separately what it thinks of it.',
    ru: 'Одна часть программы видела в двух именах двух людей, другая одного. Ищи, где имя можно записать иначе: заглавными, с пробелом в конце, похожими буквами. И спрашивай каждую часть отдельно, что она об этом думает.',
  },
  fix: {
    ask: { en: 'Where should the two spellings become one?', ru: 'Где два написания должны стать одним?' },
    options: [
      {
        code: `// login
const role = ROLES[user.name]   // no toUpperCase`,
        why: {
          en: 'This door is shut, but “Nina” stays in the table next to “NINA”, and the next part that is generous with letters opens it again.',
          ru: 'Эта дверь закрыта, но «Nina» так и живёт в таблице рядом с «NINA», и следующая нестрогая часть снова её откроет.',
        },
      },
      {
        code: `// one function, used by register, login and roles
const key = (name) => name.normalize('NFKC').trim().toUpperCase()

CREATE UNIQUE INDEX ON users (key)
role belongs to users.id, not to a name`,
        ok: true,
        why: {
          en: 'Everybody uses the same spelling, the table allows it once, and the right belongs to the account and not to a word.',
          ru: 'Все пользуются одним написанием, таблица пускает его один раз, а право принадлежит учётке, а не слову.',
        },
      },
      {
        code: `if (name.toUpperCase() === 'NINA') return taken()`,
        why: { en: 'Nina is safe. Tomorrow Boris is on duty.', ru: 'Нина в безопасности. Завтра дежурит Борис.' },
      },
    ],
  },
  create: () => {
    const users = new Map<string, string>([['NINA', 'x9-long-and-good']]);
    const open: string[] = [];
    return {
      hosts: {
        'desk2.zlatov.test': (req, ctx) => {
          if (req.path === '/') {
            return text(
              200,
              `City desk. On duty: NINA

POST /register    {"name", "pass"}
POST /login       {"name", "pass"}   gives a token
POST /guard/off   {"junction"}       duty only
POST /taxi        {"to"}             duty only
Authorization: Bearer <token>`,
            );
          }
          if (!['/register', '/login', '/guard/off', '/taxi'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req);
          if (!body) return badJson();
          if (req.path === '/register' || req.path === '/login') {
            const [name, pass] = [String(body.name ?? ''), String(body.pass ?? '')];
            if (req.path === '/register') {
              if (!name.trim() || name.length > 30 || !pass) return json(400, { error: 'need name and pass' });
              if (users.has(name)) return json(409, { error: `the name is taken: ${name}` });
              if (users.size > 50) return json(429, { error: 'enough accounts for today' });
              users.set(name, pass);
              return json(201, { name });
            }
            if (users.get(name) !== pass) return json(401, { error: 'wrong name or password' });
            open.push(name);
            return json(200, { token: `s-${open.length}`, name, role: duty(name) ? 'duty' : 'guest' });
          }
          const name = open[Number(/^s-(\d+)$/.exec(bearer(req.headers.authorization))?.[1]) - 1];
          if (!name) return json(401, { error: 'sign in first' });
          if (!duty(name)) return json(403, { error: `${name} is not on duty` });
          return req.path === '/taxi' ? order(ctx, 'taxi', String(body.to ?? '')) : order(ctx, 'crash', String(body.junction ?? ''));
        },
      },
    };
  },
};

/** The list of the duties is older than the register, and it is written in capitals. */
const duty = (name: string) => name.trim().toUpperCase() === 'NINA';
