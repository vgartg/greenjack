import { got } from '../steps';
import { setPhase } from '../common';
import { json, makeReq, notFound, text, type Res } from '../../net/http';
import type { Host, Mission } from '../types';

export const detour: Mission = {
  id: 'detour',
  title: { en: 'Detour', ru: 'Объезд' },
  weakness: { name: { en: 'Open redirect feeding SSRF', ru: 'Открытый редирект, который ведёт в SSRF' }, cwe: 918 },
  chain: [
    { name: { en: 'Open redirect', ru: 'Открытый редирект' }, cwe: 601 },
    { name: { en: 'Server-side request forgery', ru: 'Подделка запросов от сервера' }, cwe: 918 },
  ],
  brief: {
    en: 'Kremen has read about Veresk’s cameras. The notice board here still fetches pages for a preview, but from one host only: the city’s own timetable, compared letter by letter. The controller again sits inside and trusts its neighbours.',
    ru: 'В Кремне читали про камеры Вереска. Доска объявлений по-прежнему скачивает страницы для превью, но только с одного узла: с городского расписания, и имя сверяют буква в букву. Контроллер опять внутри и опять верит соседям.',
  },
  known: [
    {
      en: 'Preview: {{http://board.kremen.test/preview?url=http://timetable.kremen.test/}}',
      ru: 'Превью: {{http://board.kremen.test/preview?url=http://timetable.kremen.test/}}',
    },
    { en: 'Timetable: {{http://timetable.kremen.test/}}', ru: 'Расписание: {{http://timetable.kremen.test/}}' },
    { en: 'From an old report: {{http://ctrl.lan/set?node=M-07&phase=NS}}, inside only', ru: 'Из старого отчёта: {{http://ctrl.lan/set?node=M-07&phase=NS}}, только изнутри' },
  ],
  hints: [
    {
      en: 'The check looks at the address you give. What if the allowed host itself sends the server somewhere else? Read the links on the timetable.',
      ru: 'Проверяют адрес, который дал ты. А если разрешённый узел сам отправит сервер дальше? Присмотрись к ссылкам в расписании.',
      done: got(/\/go\?to=|Moving on to/),
    },
    {
      en: '{{http://timetable.kremen.test/go?to=http://example.test/}} goes anywhere. Now put one address into another. Each host unpacks one layer of encoding: the innermost & has to be {{%2526}}',
      ru: '{{http://timetable.kremen.test/go?to=http://example.test/}} ведёт куда угодно. Осталось вложить один адрес в другой. Каждый узел снимает один слой кодирования: самый внутренний & должен стать {{%2526}}',
    },
    {
      en: '{{curl "http://board.kremen.test/preview?url=http://timetable.kremen.test/go?to=http://ctrl.lan/set?node=M-07%2526phase=EW"}}',
      ru: '{{curl "http://board.kremen.test/preview?url=http://timetable.kremen.test/go?to=http://ctrl.lan/set?node=M-07%2526phase=EW"}}',
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-14', 'M-20', 'M-21', 'M-22', 'M-28', 'S3'],
  from: { kind: 'garage', name: { en: 'Mine garage', ru: 'Гараж шахты' } },
  to: { kind: 'depot', name: { en: 'Bus depot', ru: 'Автобаза' } },
  seed: 2,
  lesson: {
    en: 'An open redirect alone is usually filed as “low”. Next to a server that fetches by an allow list it opens the inner network. Keep the small findings of a test in a list and look at them again when you meet a wall.',
    ru: 'Открытый редирект сам по себе обычно получает «низкий» уровень. Рядом с сервером, который качает по белому списку, он открывает внутреннюю сеть. Веди список мелких находок и возвращайся к нему, когда упрёшься в стену.',
  },
  fix: {
    ask: { en: 'Which change breaks the chain in the preview?', ru: 'Какая правка в превью рвёт цепочку?' },
    options: [
      {
        code: `const res = await fetch(url)
if (new URL(res.url).host !== ALLOWED) return forbidden()`,
        why: {
          en: 'Checked too late: by then the request has already reached the controller and the light has changed.',
          ru: 'Проверка опоздала: запрос уже дошёл до контроллера, и свет переключился.',
        },
      },
      {
        code: `const u = new URL(url)
if (u.host !== ALLOWED) return forbidden()
return fetch(u, { redirect: 'error' })`,
        ok: true,
        why: {
          en: 'No following, no detour. If redirects are needed, each step has to pass the same check. The timetable’s /go should be closed as well.',
          ru: 'Не ходим по перенаправлениям — нет и объезда. Если они нужны, каждый шаг должен пройти ту же проверку. И /go в расписании тоже стоит закрыть.',
        },
      },
      {
        code: `if (url.includes('go?to=')) return forbidden()`,
        why: {
          en: 'go?x=1&to=, go?%74o= and the next redirect somebody adds.',
          ru: 'go?x=1&to=, go?%74o= и следующий редирект, который кто-нибудь добавит.',
        },
      },
    ],
  },
  create: () => {
    const timetable: Host = (req) => {
      if (req.path === '/') {
        return text(200, 'Funicular: every 12 minutes until 01:00\nBus 5: Mine No. 2, Centre, Smelter\n\nPartners:\n  /go?to=http://weather.kremen.test/');
      }
      if (req.path !== '/go') return notFound();
      const { to } = req.query;
      return to ? text(302, `Moving on to ${to}`, { location: to }) : json(400, { error: 'need ?to=' });
    };
    const ctrl: Host = (req, ctx) =>
      req.path === '/set' ? setPhase(ctx, req.query.node ?? '', req.query.phase) : text(200, 'signal controller\nGET /set?node=M-01&phase=NS');
    const inside: Record<string, Host> = { 'timetable.kremen.test': timetable, 'ctrl.lan': ctrl };
    return {
      hosts: {
        'timetable.kremen.test': timetable,
        'board.kremen.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Notice board. /preview?url= shows a page of the timetable.');
          if (req.path !== '/preview') return notFound();
          if (!req.query.url) return json(400, { error: 'need ?url=' });
          let url = req.query.url;
          for (let hop = 0; hop < 4; hop++) {
            let inner;
            try {
              inner = makeReq('GET', url);
            } catch {
              return json(400, { error: 'bad url' });
            }
            if (hop === 0 && inner.host !== 'timetable.kremen.test') {
              return json(403, { error: `only timetable.kremen.test, not ${inner.host}` });
            }
            const host = inside[inner.host];
            if (!host) return json(502, { error: `cannot reach ${inner.host}` });
            const res: Res = host(inner, ctx);
            if (res.status !== 302) return res;
            url = res.headers.location;
          }
          return json(508, { error: 'too many redirects' });
        },
      },
    };
  },
};
