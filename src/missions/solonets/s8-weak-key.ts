import { got, sent } from '../steps';
import { badJson, bearer, setPhase } from '../common';
import { json, notFound, readBody } from '../../net/http';
import { decodeJwt, hs256, signJwt } from '../../net/jwt';
import type { Mission } from '../types';

const SECRET = 'lighthouse';

export const weakKey: Mission = {
  id: 'weak-key',
  title: { en: 'A word by the sea', ru: 'Слово у моря' },
  weakness: { name: { en: 'Guessable signing key', ru: 'Угадываемый ключ подписи' }, cwe: 1391 },
  brief: {
    en: 'The pass office learned its lesson: only HS256, every signature is checked, “none” is refused. Everything rests on one secret now. The secret was chosen at lunch, with a view of the harbour.',
    ru: 'Бюро пропусков сделало выводы: только HS256, каждая подпись проверяется, «none» не проходит. Теперь всё держится на одном секрете. Секрет придумали за обедом, с видом на гавань.',
  },
  known: [
    { en: 'Visitor token: {{http://pass.solonets.test/visitor}}', ru: 'Токен посетителя: {{http://pass.solonets.test/visitor}}' },
    { en: 'Signals: POST {{http://pass.solonets.test/signals/M-01}}', ru: 'Светофоры: POST {{http://pass.solonets.test/signals/M-01}}' },
    { en: 'New tool: {{jwt crack TOKEN}} tries a list of common keys', ru: 'Новый инструмент: {{jwt crack ТОКЕН}} пробует список частых ключей' },
  ],
  hints: [
    {
      en: 'You have a signed token and you know the formula. So you can check guesses at home, without a single request to the server.',
      ru: 'У тебя есть подписанный токен, и формула известна. Значит, догадки можно проверять дома, не отправляя серверу ни одного запроса.',
      done: sent(/^jwt crack/),
    },
    {
      en: 'Save the token and run {{jwt crack $T}} . With the key you can sign any contents, for example another role.',
      ru: 'Сохрани токен и выполни {{jwt crack $T}} . С ключом можно подписать любое содержимое, например другую роль.',
      done: got(/^key found/),
    },
    {
      en: `Sign a badge of your own: {{T=$(jwt sign '{"alg":"HS256","typ":"JWT"}' '{"role":"operator"}' lighthouse)}}`,
      ru: `Подпиши свой пропуск: {{T=$(jwt sign '{"alg":"HS256","typ":"JWT"}' '{"role":"operator"}' lighthouse)}}`,
      done: sent(/^jwt sign .*operator/s),
    },
    {
      en: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://pass.solonets.test/signals/M-01}}`,
      ru: `{{curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://pass.solonets.test/signals/M-01}}`,
    },
  ],
  route: ['W0', 'M-01', 'M-02', 'M-09', 'M-16', 'M-23', 'M-24', 'M-25', 'M-26', 'M-19', 'M-20', 'M-21', 'E2'],
  from: { kind: 'office', name: { en: 'Pass office', ru: 'Бюро пропусков' } },
  to: { kind: 'garage', name: { en: 'Boathouse', ru: 'Эллинг' } },
  seed: 4,
  lesson: {
    en: 'A signature is as strong as its key, and guessing happens offline: no limits, no logs. When you meet an HS256 token, run it against a word list first, it takes a minute.',
    ru: 'Подпись сильна ровно настолько, насколько силён ключ, а перебор идёт офлайн: без ограничений и без следов в журнале. Встретишь токен HS256 — первым делом прогони его по словарю, это минута.',
  },
  fix: {
    ask: { en: 'Which key should sign the passes?', ru: 'Каким ключом подписывать пропуска?' },
    options: [
      {
        code: `JWT_KEY=L1ghth0use!`,
        why: {
          en: 'Cracking tools try 1 for i, 0 for o and an exclamation mark at the end right after the plain words.',
          ru: 'Программы перебора подставляют 1 вместо i, 0 вместо o и восклицательный знак в конце сразу после обычных слов.',
        },
      },
      {
        code: `JWT_KEY=$(openssl rand -base64 32)
# kept in the secret store, replaced every quarter`,
        ok: true,
        why: {
          en: '256 random bits cannot be guessed. Changing the key also kills every token forged with the old one.',
          ru: '256 случайных бит не угадать. А смена ключа заодно убивает все токены, подделанные старым.',
        },
      },
      {
        code: `// make tokens live for 5 minutes only
exp: now() + 300`,
        why: {
          en: 'Useful, but whoever has the key writes any exp they like.',
          ru: 'Полезно, но тот, у кого есть ключ, напишет себе любой exp.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'pass.solonets.test': (req, ctx) => {
        if (req.path === '/visitor') {
          return json(200, { token: signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'visitor', role: 'viewer' }, SECRET) });
        }
        const m = /^\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST {"phase": "NS" | "EW"}' });
        const token = decodeJwt(bearer(req.headers.authorization));
        if (!token) return json(401, { error: 'bad or missing token' });
        if (token.header.alg !== 'HS256') return json(401, { error: 'only HS256 is accepted' });
        if (token.signature !== hs256(token.signed, SECRET)) return json(401, { error: 'signature mismatch' });
        if (token.payload.role !== 'operator') return json(403, { error: `role is "${token.payload.role}", need "operator"` });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], body.phase) : badJson();
      },
    },
  }),
};
