import { badJson, bearer, setPhase } from '../common';
import { json, notFound, readBody } from '../../net/http';
import { got } from '../steps';
import type { Mission } from '../types';

const TOKEN = 'intern-7';

export const promotion: Mission = {
  id: 'promotion',
  title: { en: 'Self promotion', ru: 'Повышение по службе' },
  weakness: { name: { en: 'Mass assignment', ru: 'Массовое присваивание полей' }, cwe: 915 },
  brief: {
    en: 'You are an intern in the traffic office. Interns may look at the map and keep their profile up to date. The office is proud of its new profile page.',
    ru: 'Ты стажёр в дорожном центре. Стажёрам можно смотреть на карту и следить за своим профилем. Центр очень гордится новой страницей профиля.',
  },
  known: [
    { en: 'Profile: {{http://office.veresk.test/api/profile}}', ru: 'Профиль: {{http://office.veresk.test/api/profile}}' },
    { en: 'Signals: POST {{http://office.veresk.test/api/signals/M-07}}', ru: 'Светофоры: POST {{http://office.veresk.test/api/signals/M-07}}' },
    { en: `Your header: {{Authorization: Bearer ${TOKEN}}}`, ru: `Твой заголовок: {{Authorization: Bearer ${TOKEN}}}` },
  ],
  hints: [
    {
      en: 'Try to switch a signal and read why it is refused. Then read your profile: what does the server keep there?',
      ru: 'Попробуй переключить светофор и прочитай причину отказа. Потом открой профиль: что сервер там хранит?',
      done: got(/"editable"/),
    },
    {
      en: 'PATCH changes your phone. The server says which fields it changed. Would it mind one more?',
      ru: 'PATCH меняет твой телефон. Сервер отвечает, какие поля изменил. А если прислать ещё одно?',
      done: got(/"updated"/),
    },
    {
      en: `{{curl -X PATCH -H "Authorization: Bearer ${TOKEN}" -d '{"role":"operator"}' http://office.veresk.test/api/profile}}`,
      ru: `{{curl -X PATCH -H "Authorization: Bearer ${TOKEN}" -d '{"role":"operator"}' http://office.veresk.test/api/profile}}`,
      done: got(/"role": "operator"/),
    },
    {
      en: `You are an operator now. Switch a light: {{curl -H "Authorization: Bearer ${TOKEN}" -d '{"phase":"EW"}' http://office.veresk.test/api/signals/M-07}}`,
      ru: `Теперь ты оператор. Переключи светофор: {{curl -H "Authorization: Bearer ${TOKEN}" -d '{"phase":"EW"}' http://office.veresk.test/api/signals/M-07}}`,
    },
  ],
  route: ['E0', 'M-07', 'M-06', 'M-05', 'M-04', 'M-11', 'M-10', 'M-09', 'M-08', 'W1'],
  from: { kind: 'office', name: { en: 'Road office', ru: 'Дорожный центр' } },
  to: { kind: 'villa', name: { en: 'Home', ru: 'Дом' } },
  seed: 43,
  lesson: {
    en: 'The handler copied everything you sent straight into the user record. The form showed only the phone, but forms do not limit requests. Compare what an object contains with what you are allowed to send, then send the difference.',
    ru: 'Обработчик скопировал всё присланное прямо в запись пользователя. В форме был только телефон, но форма не ограничивает запрос. Сравни, что объект содержит и что тебе разрешено менять, и пришли разницу.',
  },
  fix: {
    ask: { en: 'How should the profile be updated?', ru: 'Как правильно обновлять профиль?' },
    options: [
      {
        code: `delete req.body.role
Object.assign(user, req.body)`,
        why: {
          en: 'It works until somebody adds isAdmin or balance to the record. Lists of forbidden fields fall behind.',
          ru: 'Работает, пока в запись не добавят isAdmin или balance. Списки запрещённых полей всегда отстают.',
        },
      },
      {
        code: `const { phone } = req.body
user.update({ phone })`,
        ok: true,
        why: {
          en: 'Only named fields pass. A new column in the table does not open a new hole.',
          ru: 'Проходят только перечисленные поля. Новая колонка в таблице не откроет новую дыру.',
        },
      },
      {
        code: `<input name="phone">
<input name="role" type="hidden" disabled>`,
        why: {
          en: 'That is the page, not the server. curl has never seen this form.',
          ru: 'Это страница, а не сервер. curl эту форму никогда не видел.',
        },
      },
    ],
  },
  create: () => {
    const user: Record<string, unknown> = { name: 'Intern 7', phone: '555-0107', role: 'viewer' };
    return {
      hosts: {
        'office.veresk.test': (req, ctx) => {
          if (bearer(req.headers.authorization) !== TOKEN) return json(401, { error: 'bad or missing token' });
          const body = readBody(req);
          if (!body) return badJson();
          if (req.path === '/api/profile') {
            if (req.method === 'GET') return json(200, { ...user, editable: 'PATCH {"phone": "..."}' });
            if (req.method !== 'PATCH') return json(405, { error: 'use GET or PATCH' });
            Object.assign(user, body);
            return json(200, { updated: Object.keys(body), profile: user });
          }
          const m = /^\/api\/signals\/(M-\d\d)$/.exec(req.path);
          if (!m) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST {"phase": "NS" | "EW"}' });
          if (user.role !== 'operator') return json(403, { error: `role "operator" required, you are "${user.role}"` });
          return setPhase(ctx, m[1], body.phase);
        },
      },
    };
  },
};
