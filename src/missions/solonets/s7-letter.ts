import { got } from '../steps';
import { setPhase } from '../common';
import { cookies, json, makeReq, notFound, readBody, reason, text } from '../../net/http';
import type { Host, Mission } from '../types';

const SESSION = 'c19a77f0e2';

export const letter: Mission = {
  id: 'letter',
  title: { en: 'A letter to the dispatcher', ru: 'Письмо диспетчеру' },
  weakness: { name: { en: 'Cross-site request forgery (CSRF)', ru: 'Межсайтовая подделка запроса (CSRF)' }, cwe: 352 },
  brief: {
    en: 'The desk is closed properly this time: one dispatcher, one session, nothing leaks. But the dispatcher is a conscientious person. Citizens may report a problem with a link to a photo, and every link gets opened.',
    ru: 'На этот раз пульт закрыт как следует: один диспетчер, одна сессия, ничего не утекает. Но диспетчер — человек ответственный. Горожане могут пожаловаться и приложить ссылку на фото, и каждую ссылку открывают.',
  },
  known: [
    {
      en: 'Report: {{curl -d "text=The light is stuck&link=http://photo.solonets.test/1" http://desk.solonets.test/report}}',
      ru: 'Жалоба: {{curl -d "text=Светофор завис&link=http://photo.solonets.test/1" http://desk.solonets.test/report}}',
    },
    { en: 'Script of the desk: {{http://desk.solonets.test/desk.js}}', ru: 'Скрипт пульта: {{http://desk.solonets.test/desk.js}}' },
  ],
  hints: [
    {
      en: 'You have no session, the dispatcher has. Whose browser opens your link, and what does it send along to the desk?',
      ru: 'У тебя нет сессии, а у диспетчера есть. Чей браузер откроет твою ссылку и что он прихватит с собой к пульту?',
      done: got(/\/desk\/phase\?signal/),
    },
    {
      en: 'The script shows that a light is switched by a plain GET address. Such an address is a link like any other. In the form, the & inside your link has to be written as {{%26}}',
      ru: 'Из скрипта видно, что свет переключается обычным адресом через GET. А адрес — это такая же ссылка, как любая другая. В форме знак & внутри твоей ссылки надо записать как {{%26}}',
    },
    {
      en: '{{curl -d "text=Look&link=http://desk.solonets.test/desk/phase?signal=M-26%26phase=NS" http://desk.solonets.test/report}}',
      ru: '{{curl -d "text=Look&link=http://desk.solonets.test/desk/phase?signal=M-26%26phase=NS" http://desk.solonets.test/report}}',
    },
  ],
  route: ['E3', 'M-28', 'M-27', 'M-26', 'M-25', 'M-18', 'M-11', 'M-10', 'M-09', 'M-08', 'M-01', 'N0'],
  from: { kind: 'petrol', name: { en: 'Petrol', ru: 'Заправка' } },
  to: { kind: 'villa', name: { en: 'Dispatcher', ru: 'Диспетчер' } },
  seed: 3,
  lesson: {
    en: 'The browser adds cookies by the address of the request and does not ask who thought of it. So the server saw an honest dispatcher. Look for actions that work with a GET, or with a POST that carries no token of its own.',
    ru: 'Браузер добавляет cookie по адресу запроса и не спрашивает, кто его придумал. Поэтому сервер увидел честного диспетчера. Ищи действия, которые срабатывают от GET или от POST без собственного токена.',
  },
  fix: {
    ask: { en: 'How does the desk tell its own page from a foreign link?', ru: 'Как пульту отличить свою страницу от чужой ссылки?' },
    options: [
      {
        code: `// GET -> POST, the rest as before
app.post('/desk/phase', requireSession, setPhase)`,
        why: {
          en: 'A better start, but a foreign page can send a hidden form by POST, and old browsers attach the cookie.',
          ru: 'Уже лучше, но чужая страница может отправить скрытую форму методом POST, и старые браузеры приложат cookie.',
        },
      },
      {
        code: `setCookie('desk', id, { sameSite: 'strict', httpOnly: true, secure: true })
app.post('/desk/phase', requireSession, (req) => {
  if (!equal(req.headers['x-csrf'], req.session.csrf))
    return forbidden()
  setPhase(req.body)
})`,
        ok: true,
        why: {
          en: 'The action needs a value that only the desk’s own page knows, and the cookie no longer travels with foreign requests.',
          ru: 'Для действия нужно значение, известное только странице самого пульта, а cookie больше не ходит с чужими запросами.',
        },
      },
      {
        code: `if (report.link.includes('desk.solonets.test'))
  return badRequest()`,
        why: {
          en: 'The link may lead to any page, and that page sends the browser on to the desk.',
          ru: 'Ссылка может вести на любую страницу, а уже та отправит браузер к пульту.',
        },
      },
    ],
  },
  create: () => {
    const desk: Host = (req, ctx) => {
      if (req.path === '/desk.js') {
        return text(
          200,
          `// the desk, runs in the dispatcher's browser
function setLight(id, phase) {
  fetch('/desk/phase?signal=' + id + '&phase=' + phase)
}`,
          { 'content-type': 'text/javascript' },
        );
      }
      if (req.path === '/desk/phase') {
        if (cookies(req).desk !== SESSION) return text(401, 'Dispatcher only.');
        return setPhase(ctx, req.query.signal ?? '', req.query.phase);
      }
      if (req.path === '/') return text(200, 'Something wrong on the road? POST /report text=...&link=...');
      if (req.path !== '/report') return notFound();
      if (req.method !== 'POST') return json(405, { error: 'use POST' });
      const { text: words = '', link = '' } = (readBody(req) ?? {}) as Record<string, string>;
      if (!words || !link) return text(400, 'Need text and link.');
      let seen;
      try {
        const visit = makeReq('GET', String(link), { cookie: `desk=${SESSION}` });
        // The browser sends a cookie only to the site it belongs to.
        if (visit.host === 'desk.solonets.test') seen = desk(visit, ctx);
        else if (visit.host === 'photo.solonets.test') seen = text(200, '[photo]');
      } catch {
        return text(400, 'This is not a link.');
      }
      return text(200, `Thank you. The dispatcher has opened your link: ${seen ? `${seen.status} ${reason(seen.status)}` : 'page not found'}.`);
    };
    return { hosts: { 'desk.solonets.test': desk, 'photo.solonets.test': () => text(200, '[photo: a traffic light and a seagull]') } };
  },
};
