import { got } from '../steps';
import { bearer, order } from '../common';
import { json, notFound, text } from '../../net/http';
import type { Mission } from '../types';

const TOKEN = 'yard-9-pelmeni';
const OWNERS: Record<string, string> = { C1: 'city', C2: 'city', C3: 'city', C9: 'you' };

export const eyes: Mission = {
  id: 'eyes',
  title: { en: 'Eyes on the corners', ru: 'Глаза на углах' },
  weakness: { name: { en: 'Broken object level authorization (IDOR)', ru: 'Нет проверки доступа к объекту (IDOR)' }, cwe: 639 },
  brief: {
    en: 'There is a camera over three corners of the way, and the operators know the orange car. Open the Cameras tab above the map: that is what they see. For repairs a camera can show a recording of the last seconds, and while it does, a corner is empty whatever drives there. You have a camera too, over your own yard.',
    ru: 'Над тремя перекрёстками на пути висят камеры, и операторы знают оранжевую машину в лицо. Открой вкладку «Камеры» над картой: так видят город они. На время ремонта камера умеет показывать запись последних секунд, и пока она идёт, на углу пусто, кто бы там ни ехал. Своя камера есть и у тебя, над двором.',
  },
  known: [
    { en: 'Cameras: {{http://cams.yasen.test/}}', ru: 'Камеры: {{http://cams.yasen.test/}}' },
    { en: `Yours: {{curl -H "Authorization: Bearer ${TOKEN}" http://cams.yasen.test/cameras/C9}}`, ru: `Твоя: {{curl -H "Authorization: Bearer ${TOKEN}" http://cams.yasen.test/cameras/C9}}` },
    { en: 'Start the recording before the car comes into the picture, or it will be on the tape.', ru: 'Включай запись до того, как машина въедет в кадр, иначе она попадёт на плёнку.' },
  ],
  hints: [
    {
      en: 'Look at your own camera first. The answer says what an owner may do with it.',
      ru: 'Сначала посмотри на свою камеру. В ответе написано, что с ней может сделать хозяин.',
      done: got(/"loop": "POST/),
    },
    {
      en: 'The key proves who you are. Does anybody compare that with whose camera it is? The number stands in the address.',
      ru: 'Ключ доказывает, кто ты. А сравнивает ли кто-нибудь это с тем, чья камера? Номер стоит прямо в адресе.',
    },
    {
      en: `{{curl -X POST -H "Authorization: Bearer ${TOKEN}" http://cams.yasen.test/cameras/C1/loop}}`,
      ru: `{{curl -X POST -H "Authorization: Bearer ${TOKEN}" http://cams.yasen.test/cameras/C1/loop}}`,
    },
  ],
  route: ['N1', 'M-02', 'M-08', 'M-14', 'M-20', 'M-21', 'M-27', 'M-28', 'M-29', 'S4'],
  from: { kind: 'villa', name: { en: 'Your yard', ru: 'Твой двор' } },
  to: { kind: 'garage', name: { en: 'Workshop', ru: 'Мастерская' } },
  seed: 1,
  limit: 95,
  gear: { cameras: [{ id: 'C1', at: 'M-08' }, { id: 'C2', at: 'M-20' }, { id: 'C3', at: 'M-28' }] },
  lesson: {
    en: 'The server asked who you are and forgot to ask whether this one is yours. With cameras, locks and meters that is worse than with pages: a number in the address is a thing on somebody\'s wall. Take your own device, change the number, and see who answers.',
    ru: 'Сервер спросил, кто ты, и забыл спросить, твоё ли это. С камерами, замками и счётчиками это хуже, чем со страницами: номер в адресе — вещь на чьей-то стене. Возьми своё устройство, поменяй номер и посмотри, кто ответит.',
  },
  fix: {
    ask: { en: 'What is missing before the recording starts?', ru: 'Чего не хватает перед запуском записи?' },
    options: [
      {
        code: `if (!user) return res.sendStatus(401)
if (!/^C\\d$/.test(id)) return res.sendStatus(400)`,
        why: { en: 'The number has the right form. It is still not your camera.', ru: 'Номер правильного вида. Но камера всё ещё не твоя.' },
      },
      {
        code: `const camera = await Camera.findOne({ id, owner: user.id })
if (!camera) return res.sendStatus(404)`,
        ok: true,
        why: {
          en: 'The owner is part of the question to the database, so somebody else\'s camera does not exist for you.',
          ru: 'Хозяин входит в сам запрос к базе, поэтому чужой камеры для тебя просто нет.',
        },
      },
      {
        code: `log.info('loop', { id, user })   // and a mail to the owner`,
        why: { en: 'Good to have in the morning. Tonight the camera has shown an empty street.', ru: 'Утром пригодится. А сегодня ночью камера показала пустую улицу.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'cams.yasen.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Cameras of Yasen.\nEverybody can hang up one of their own and look after it here.\n\nGET  /cameras/C9\nAuthorization: Bearer <your key>');
        const m = /^\/cameras\/(C\d)(\/loop)?$/.exec(req.path);
        if (!m) return notFound();
        if (bearer(req.headers.authorization) !== TOKEN) return json(401, { error: 'no valid key' });
        const owner = Object.hasOwn(OWNERS, m[1]) ? OWNERS[m[1]] : null;
        if (!owner) return json(404, { error: `no camera ${m[1]}` });
        if (!m[2]) return json(200, { camera: m[1], owner, live: true, repair: { loop: `POST /cameras/${m[1]}/loop`, shows: 'the last 4 s again and again, for 16 s' } });
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        if (m[1] === 'C9') return json(200, { camera: 'C9', seconds: 16, picture: 'your yard, a cat, and the cat again' });
        return order(ctx, 'camera', m[1]);
      },
    },
  }),
};
