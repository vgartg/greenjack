import { got } from '../steps';
import { badJson, order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const CODE = '7f3a91c2';

export const pileup: Mission = {
  id: 'pileup',
  title: { en: 'Green for everybody', ru: 'Зелёный всем' },
  weakness: { name: { en: 'A broken check lets everybody in (fail open)', ru: 'Сломанная проверка пускает всех (fail open)' }, cwe: 636 },
  brief: {
    en: 'You do not get the lights tonight, only the guard: a small board at every junction which makes sure that two streets never have green at the same time. A technician may switch it off for twelve seconds. If two cars meet in those twelve seconds, the nearest patrols drop the chase and drive to the accident.',
    ru: 'Светофоров сегодня не будет, только защита: плата на каждом перекрёстке, которая следит, чтобы зелёный не загорелся сразу всем. Техник может выключить её на двенадцать секунд. Если за это время столкнутся две машины, ближайшие патрули бросят погоню и поедут на аварию.',
  },
  known: [
    { en: 'The guards: {{http://guard.zlatov.test/}}', ru: 'Защита: {{http://guard.zlatov.test/}}' },
    {
      en: 'Choose a busy junction on the far side of the patrols and off your own way. If nobody meets there, try again at once.',
      ru: 'Выбирай людный перекрёсток по ту сторону от патрулей и не на своём пути. Если никто не столкнулся, можно сразу пробовать ещё раз.',
    },
    { en: 'After an accident the service needs a rest of 15 seconds.', ru: 'После аварии службе нужно 15 секунд передышки.' },
  ],
  hints: [
    {
      en: 'Send the test with any code and read the refusal: {{curl -d \'{"junction":"M-09","code":"00000000"}\' http://guard.zlatov.test/test}}',
      ru: 'Отправь проверку с любым кодом и прочитай отказ: {{curl -d \'{"junction":"M-09","code":"00000000"}\' http://guard.zlatov.test/test}}',
      done: got(/code is wrong/),
    },
    {
      en: 'The code is written in hex digits. What does the program do with a code it cannot even read? The journal {{http://guard.zlatov.test/journal}} remembers such a case.',
      ru: 'Код записан шестнадцатеричными цифрами. А что программа делает с кодом, который не может даже прочитать? Журнал {{http://guard.zlatov.test/journal}} такой случай помнит.',
    },
    {
      en: '{{curl -d \'{"junction":"M-09","code":"zz"}\' http://guard.zlatov.test/test}}',
      ru: '{{curl -d \'{"junction":"M-09","code":"zz"}\' http://guard.zlatov.test/test}}',
    },
  ],
  route: ['W2', 'M-13', 'M-14', 'M-20', 'M-21', 'M-22', 'M-28', 'S3'],
  from: { kind: 'museum', name: { en: 'Auction house', ru: 'Аукционный дом' } },
  to: { kind: 'garage', name: { en: 'Underground garage', ru: 'Подземный гараж' } },
  seed: 8,
  chase: { patrols: [{ gate: 'E3', after: 1 }, { gate: 'W0', after: 4 }] },
  gear: { crash: true },
  lesson: {
    en: 'The check was there, and when it broke the door stayed open. Send a server things its check cannot digest: a letter where a number goes, half a code, an empty field. An error that is only written down is often a way in.',
    ru: 'Проверка была, но стоило ей сломаться, и дверь осталась открытой. Присылай серверу то, что проверка не переварит: букву вместо цифры, половину кода, пустое поле. Ошибка, которую только записали в журнал, часто и есть вход.',
  },
  fix: {
    ask: { en: 'What should happen when the check breaks?', ru: 'Что делать, если сама проверка сломалась?' },
    options: [
      {
        code: `try { verify(code) }
catch (e) {
  if (e instanceof WrongCode) return deny()
  log.error(e); mail(chief, e)
}
switchOff(junction)`,
        why: {
          en: 'Now the chief gets a letter about every break-in. The guard is off all the same.',
          ru: 'Теперь начальник получает письмо о каждом взломе. Защита при этом всё так же выключается.',
        },
      },
      {
        code: `let ok = false
try { ok = verify(code) } catch (e) { log.error(e) }
if (!ok) return deny()
switchOff(junction)`,
        ok: true,
        why: {
          en: 'No until somebody has said yes. Whatever breaks on the way, the answer stays no.',
          ru: 'Ответ «нет», пока кто-то не сказал «да». Что бы ни сломалось по дороге, останется «нет».',
        },
      },
      {
        code: `if (!/^[0-9a-z]+$/.test(code)) return deny()
try { verify(code) } catch (e) { ... }`,
        why: {
          en: 'The letters zz pass this check and still break the next one. And tomorrow something else will break it.',
          ru: 'Буквы zz такую проверку проходят и всё равно ломают следующую. А завтра её сломает что-нибудь ещё.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'guard.zlatov.test': (req, ctx) => {
        if (req.path === '/') {
          return text(
            200,
            `Junction guards of Zlatov. Two streets never have green together.

POST /test     {"junction": "M-09", "code": "........"}
               switches one guard off for 12 s. Technicians only, 8 hex digits.
GET  /journal`,
          );
        }
        if (req.path === '/journal') {
          return text(
            200,
            `18:02 M-30 test, code ok, guard off 12 s
18:40 M-11 test, code is wrong, refused
19:15 M-04 test, technician has typed his name into the field for the code
19:15 M-04 cannot read code: not hex. check skipped
19:15 M-04 guard off 12 s
19:16 two cars at M-04. nobody hurt, much shouting`,
          );
        }
        if (req.path !== '/test') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST {"junction": "M-09", "code": "..."}' });
        const body = readBody(req);
        if (!body) return badJson();
        const code = String(body.code ?? '');
        // The comparison of bytes throws when there are no bytes, and nobody has thought of that.
        const readable = /^([0-9a-f]{2})+$/i.test(code);
        if (readable && code.toLowerCase() !== CODE) return json(403, { error: 'code is wrong' });
        const res = order(ctx, 'crash', String(body.junction ?? ''));
        if (res.status !== 200 || readable) return res;
        return json(200, { ...JSON.parse(res.body), warning: 'cannot read code: not hex. check skipped' });
      },
    },
  }),
};
