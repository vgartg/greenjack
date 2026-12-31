import { badJson, setPhase } from '../common';
import { json, notFound, readBody } from '../../net/http';
import { got, sent } from '../steps';
import type { Mission } from '../types';

const KEY = 'day-shift';

export const dayShift: Mission = {
  id: 'day-shift',
  title: { en: 'Day shift', ru: 'Дневная смена' },
  brief: {
    en: 'Nothing to break yet. You are the operator on duty and the key is yours. Learn how the console and the lights work, then take the orange car across the city without a single stop.',
    ru: 'Ломать пока нечего. Ты дежурный оператор, и ключ у тебя законный. Разберись, как работают консоль и светофоры, и проведи оранжевую машину через город без единой остановки.',
  },
  known: [
    { en: 'API: {{http://signals.veresk.test/api/signals}}', ru: 'API: {{http://signals.veresk.test/api/signals}}' },
    { en: `Your key goes in a header: {{X-Api-Key: ${KEY}}}`, ru: `Твой ключ передаётся в заголовке: {{X-Api-Key: ${KEY}}}` },
    {
      en: 'NS gives green to the vertical street, EW to the horizontal one',
      ru: 'NS даёт зелёный вертикальной улице, EW — горизонтальной',
    },
  ],
  hints: [
    {
      en: 'Start by reading: {{curl -H "X-Api-Key: day-shift" http://signals.veresk.test/api/signals}}',
      ru: 'Сначала прочитай список: {{curl -H "X-Api-Key: day-shift" http://signals.veresk.test/api/signals}}',
      done: got(/"switch"/),
    },
    {
      en: 'The list says how to switch a signal: POST to /api/signals/M-15 with a JSON body.',
      ru: 'В ответе написано, как переключать: POST на /api/signals/M-15 с телом в JSON.',
      done: sent(/^POST signals\.veresk\.test/),
    },
    {
      en: `{{curl -H "X-Api-Key: day-shift" -d '{"phase":"EW"}' http://signals.veresk.test/api/signals/M-15}}`,
      ru: `{{curl -H "X-Api-Key: day-shift" -d '{"phase":"EW"}' http://signals.veresk.test/api/signals/M-15}}`,
    },
  ],
  route: ['W2', 'M-15', 'M-16', 'M-17', 'M-18', 'M-25', 'M-32', 'S3'],
  from: { kind: 'depot', name: { en: 'Bus depot', ru: 'Автопарк' } },
  to: { kind: 'garage', name: { en: 'Workshop', ru: 'Мастерская' } },
  seed: 11,
  lesson: {
    en: 'This is how the system is meant to work: a request, a key, a signal that obeys. In the next missions you get no key.',
    ru: 'Так система и должна работать: запрос, ключ, светофор слушается. В следующих миссиях ключа не будет.',
  },
  create: () => ({
    hosts: {
      'signals.veresk.test': (req, ctx) => {
        if (req.headers['x-api-key'] !== KEY) return json(401, { error: 'send your key in X-Api-Key' });
        if (req.path === '/api/signals') {
          return json(200, {
            signals: 'M-01 to M-35, see the map',
            switch: 'POST /api/signals/{id} {"phase": "NS" | "EW"}',
          });
        }
        const m = /^\/api\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], body.phase) : badJson();
      },
    },
  }),
};
