import { got, sent } from '../steps';
import { setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const PIN = '386';
const TOKEN = 'gate-7d10';
const TRIES = 3;
const PAUSE = 60;

export const aliases: Mission = {
  id: 'aliases',
  title: { en: 'Three tries a minute', ru: 'Три попытки в минуту' },
  weakness: { name: { en: 'Limit per request, not per try (GraphQL aliases)', ru: 'Считают запросы, а не попытки (алиасы GraphQL)' }, cwe: 799 },
  brief: {
    en: 'The gate to the lights asks for three digits. This time somebody has thought of a limit: three wrong requests and the gate is silent for a minute. A thousand codes would take you all night.',
    ru: 'Ворота к светофорам спрашивают три цифры. На этот раз про ограничение не забыли: три неверных запроса, и ворота молчат минуту. На тысячу кодов уйдёт вся ночь.',
  },
  known: [
    { en: `Try a code: {{curl -d '{"query":"{ unlock(pin: \\"000\\") }"}' http://gate.zarnitsa.test/graphql}}`, ru: `Попробовать код: {{curl -d '{"query":"{ unlock(pin: \\"000\\") }"}' http://gate.zarnitsa.test/graphql}}` },
    { en: 'The schema: {{http://gate.zarnitsa.test/schema}}', ru: 'Схема: {{http://gate.zarnitsa.test/schema}}' },
  ],
  hints: [
    {
      en: 'The gate counts requests. But a GraphQL query may ask for several things at once, and a name before a field lets the same one in twice: {{curl -d \'{"query":"{ a: unlock(pin: \\"000\\") b: unlock(pin: \\"001\\") }"}\' http://gate.zarnitsa.test/graphql}}',
      ru: 'Ворота считают запросы. Но в запросе GraphQL можно попросить сразу о нескольких вещах, а имя перед полем пускает одно и то же поле дважды: {{curl -d \'{"query":"{ a: unlock(pin: \\"000\\") b: unlock(pin: \\"001\\") }"}\' http://gate.zarnitsa.test/graphql}}',
      done: got(/"a\w*": [^]*"\w+": /),
    },
    {
      en: `Nobody types a thousand of them. The console can: {{Q=$(each 000..999 'pFUZZ: unlock(pin: \\"FUZZ\\")')}} and then look into the one answer for the value that is not null.`,
      ru: `Тысячу таких руками не набрать, но это может консоль: {{Q=$(each 000..999 'pFUZZ: unlock(pin: \\"FUZZ\\")')}}, а потом ищи в единственном ответе значение, которое не null.`,
      done: sent(/each \d+\.\.\d+/),
    },
    {
      en: `{{curl -d "{\\"query\\":\\"{ $Q }\\"}" http://gate.zarnitsa.test/graphql}}`,
      ru: `{{curl -d "{\\"query\\":\\"{ $Q }\\"}" http://gate.zarnitsa.test/graphql}}`,
      done: got(new RegExp(TOKEN)),
    },
    {
      en: `{{curl -H "X-Gate: ${TOKEN}" -d "phase=NS" http://gate.zarnitsa.test/signals/M-30}}`,
      ru: `{{curl -H "X-Gate: ${TOKEN}" -d "phase=NS" http://gate.zarnitsa.test/signals/M-30}}`,
    },
  ],
  route: ['E4', 'M-30', 'M-24', 'M-23', 'M-22', 'M-21', 'M-20', 'M-19', 'M-13', 'W2'],
  from: { kind: 'depot', name: { en: 'Tram depot', ru: 'Трамвайное депо' } },
  to: { kind: 'market', name: { en: 'Market', ru: 'Рынок' } },
  seed: 2,
  lesson: {
    en: 'The limit stood at the door and counted envelopes, not what was inside. Wherever one request can hold many actions, aliases in GraphQL, arrays in JSON, batches, check whether the limit sees all of them.',
    ru: 'Ограничение стояло у двери и считало конверты, а не то, что внутри. Везде, где в один запрос помещается много действий — алиасы в GraphQL, массивы в JSON, пакетные вызовы, — проверяй, видит ли ограничение каждое из них.',
  },
  fix: {
    ask: { en: 'Where does the limit belong?', ru: 'Где должно стоять ограничение?' },
    options: [
      {
        code: `limit_req zone=gate rate=1r/m;  # instead of 3`,
        why: { en: 'One request is enough for all thousand codes.', ru: 'На всю тысячу кодов хватает и одного запроса.' },
      },
      {
        code: `if (query.length > 2000) return tooLong()`,
        why: {
          en: 'About seventy codes still fit in, and honest long queries do not.',
          ru: 'Штук семьдесят кодов всё равно поместится, а честные длинные запросы — нет.',
        },
      },
      {
        code: `async unlock({ pin }, ctx) {
  await attempts.consume(ctx.user) // throws after 3
  return check(pin)
}`,
        ok: true,
        why: {
          en: 'The counter sits inside the action itself, so every try counts, however it was wrapped.',
          ru: 'Счётчик стоит внутри самого действия, поэтому считается каждая попытка, как её ни заверни.',
        },
      },
    ],
  },
  create: () => {
    let wrong: number[] = [];
    return {
      hosts: {
        'gate.zarnitsa.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'The gate. POST /graphql, GET /schema, POST /signals/M-01 phase=NS with X-Gate');
          if (req.path === '/schema') return text(200, `type Query {\n  # ${TRIES} wrong requests, then ${PAUSE} seconds of silence\n  unlock(pin: String!): String\n  weather: String\n}`);
          const id = /^\/signals\/([\w-]+)$/.exec(req.path)?.[1];
          if (id) {
            if (req.headers['x-gate'] !== TOKEN) return json(401, { error: 'wrong or missing X-Gate' });
            return req.method === 'POST' ? setPhase(ctx, id, readBody(req)?.phase) : json(405, { error: 'use POST' });
          }
          if (req.path !== '/graphql') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'POST {"query": "{ ... }"}' });
          wrong = wrong.filter((t) => t > ctx.now() - PAUSE);
          if (wrong.length >= TRIES) return json(429, { errors: [`too many wrong requests, try again in ${Math.ceil(wrong[0] + PAUSE - ctx.now())} s`] });
          const query = String(readBody(req)?.query ?? '').trim();
          const inner = /^(?:query\s*\w*\s*)?\{([\s\S]*)\}$/.exec(query)?.[1];
          if (inner === undefined) return json(400, { errors: ['body must be {"query": "{ field }"}'] });
          const data: Record<string, string | null> = {};
          for (const [, alias, field, pin] of inner.matchAll(/(?:(\w+)\s*:\s*)?\b(unlock|weather)\b\s*(?:\(\s*pin\s*:\s*"([^"]*)"\s*\))?/g)) {
            const name = alias ?? field;
            // The same name twice is one field, as in any GraphQL.
            if (!Object.hasOwn(data, name)) data[name] = field === 'weather' ? 'clear, -4' : pin === PIN ? TOKEN : null;
          }
          if (!Object.keys(data).length) return json(400, { errors: ['no such field, see /schema'] });
          if (/\bunlock\b/.test(inner) && !Object.values(data).includes(TOKEN)) wrong.push(ctx.now());
          return json(200, { data });
        },
      },
    };
  },
};
