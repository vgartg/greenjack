import { badJson, bearer, setPhase } from '../common';
import { json, notFound, readBody } from '../../net/http';
import { got, sent } from '../steps';
import type { Mission } from '../types';

const TOKEN = 'roadworks-22';
const MINE = 'M-22';

export const neighbour: Mission = {
  id: 'neighbour',
  title: { en: "The neighbour's light", ru: 'Соседский светофор' },
  weakness: {
    name: { en: 'Broken object level authorization (IDOR)', ru: 'Нет проверки доступа к объекту (IDOR)' },
    cwe: 639,
  },
  brief: {
    en: 'A road crew is digging at M-22, so the city gave the contractor an account that controls that one light. You are the contractor. The car does not pass M-22.',
    ru: 'У M-22 копают дорогу, и город выдал подрядчику учётку, которая управляет одним этим светофором. Подрядчик — это ты. Маршрут машины через M-22 не проходит.',
  },
  known: [
    { en: 'API: {{http://api.veresk.test/v1/me}}', ru: 'API: {{http://api.veresk.test/v1/me}}' },
    { en: `Your header: {{Authorization: Bearer ${TOKEN}}}`, ru: `Твой заголовок: {{Authorization: Bearer ${TOKEN}}}` },
    { en: 'You may switch M-22 only', ru: 'Тебе разрешён только M-22' },
  ],
  hints: [
    {
      en: 'Switch your own M-22 first and look at the request. Which part of it says whose light it is?',
      ru: 'Сначала переключи свой M-22 и посмотри на запрос. Какая его часть говорит, чей это светофор?',
      done: (a) => sent(/^PUT \S+M-22/)(a) && got(/^HTTP 200/)(a),
    },
    {
      en: 'Reading a foreign signal is refused. Do not stop there: reading and writing are often checked by different code.',
      ru: 'Читать чужой светофор не дают. Не останавливайся: чтение и запись часто проверяет разный код.',
    },
    {
      en: `{{curl -X PUT -H "Authorization: Bearer ${TOKEN}" -d '{"phase":"NS"}' http://api.veresk.test/v1/signals/M-29}}`,
      ru: `{{curl -X PUT -H "Authorization: Bearer ${TOKEN}" -d '{"phase":"NS"}' http://api.veresk.test/v1/signals/M-29}}`,
    },
  ],
  own: [MINE],
  route: ['W4', 'M-29', 'M-30', 'M-31', 'M-24', 'M-17', 'M-18', 'M-19', 'M-20', 'M-13', 'M-06', 'N5'],
  from: { kind: 'depot', name: { en: 'Road crew', ru: 'Дорожники' } },
  to: { kind: 'scrapyard', name: { en: 'Scrapyard', ru: 'Автосвалка' } },
  seed: 32,
  lesson: {
    en: 'The server knew who you were and never asked whether the light was yours. This is the most common API bug there is. Test every method on every object id with an account that should not have access.',
    ru: 'Сервер знал, кто ты, но не спросил, твой ли это светофор. Это самая частая ошибка в API. Проверяй каждый метод на каждом id учёткой, у которой доступа быть не должно.',
  },
  fix: {
    ask: { en: 'Which handler is safe?', ru: 'Какой обработчик безопасен?' },
    options: [
      {
        code: `put('/signals/:id', (req) => {
  const s = signals.find(req.params.id)
  if (s.ownerId !== req.user.id) return forbidden()
  s.setPhase(req.body.phase)
})`,
        ok: true,
        why: {
          en: 'The check compares the object with the logged in user, on the server, in the handler that changes things.',
          ru: 'Проверка сравнивает объект с вошедшим пользователем: на сервере и в том обработчике, который меняет данные.',
        },
      },
      {
        code: `put('/signals/:uuid', (req) => {
  // ids are random now, nobody can guess them
  signals.find(req.params.uuid).setPhase(req.body.phase)
})`,
        why: {
          en: 'Ids leak through logs, links and other endpoints. A hard to guess id is not a permission.',
          ru: 'Id утекают через логи, ссылки и соседние методы. Трудноугадываемый id не заменяет права доступа.',
        },
      },
      {
        code: `put('/signals/:id', (req) => {
  if (req.body.ownerId !== req.user.id) return forbidden()
  signals.find(req.params.id).setPhase(req.body.phase)
})`,
        why: {
          en: 'The owner comes from the request body, so the attacker writes their own id there and passes.',
          ru: 'Владелец берётся из тела запроса: атакующий впишет туда свой id и пройдёт.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'api.veresk.test': (req, ctx) => {
        if (bearer(req.headers.authorization) !== TOKEN) return json(401, { error: 'bad or missing token' });
        if (req.path === '/v1/me') {
          return json(200, { name: 'Roadworks 22 Ltd', role: 'contractor', signals: [`/v1/signals/${MINE}`] });
        }
        const m = /^\/v1\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (!ctx.has(m[1])) return json(404, { error: `no signal ${m[1]}` });
        if (req.method === 'GET') {
          if (m[1] !== MINE) return json(403, { error: `${m[1]} is not your signal` });
          return json(200, { id: MINE, owner: 'Roadworks 22 Ltd', update: 'PUT {"phase": "NS" | "EW"}' });
        }
        if (req.method !== 'PUT') return json(405, { error: 'use GET or PUT' });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], body.phase) : badJson();
      },
    },
  }),
};
