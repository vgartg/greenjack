import { badJson, order, setPhase } from '../common';
import { got } from '../steps';
import { cookies, html, json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const SESSION = 'sh4-c07d5';

export const transfer: Mission = {
  id: 'transfer',
  title: { en: 'Transfer of one prisoner', ru: 'Перевозка одного заключённого' },
  weakness: { name: { en: 'A session that never ends, then a hidden field', ru: 'Вечная сессия, затем скрытое поле' }, cwe: 613 },
  chain: [
    { name: { en: 'The session survives signing out', ru: 'Сессия живёт и после выхода' }, cwe: 613 },
    { name: { en: 'Trust in a hidden field of the form', ru: 'Доверие к скрытому полю формы' }, cwe: 472 },
  ],
  brief: {
    en: 'A prison bus takes somebody from the mine jail to the train, with a police car behind it. Friends of the passenger wait with a ladder in a side street. Put a rubbish truck across the usual road and the bus will come past them. They do the lively part, you do the streets, and then it is the orange car’s turn.',
    ru: 'Автозак везёт одного человека из шахтной тюрьмы к поезду, следом едет патруль. Друзья пассажира ждут в боковой улице с лестницей. Поставь мусоровоз поперёк обычной дороги, и автозак поедет мимо них. Живая часть на них, улицы на тебе, а дальше очередь оранжевой машины.',
  },
  known: [
    { en: 'Lost property of the police: {{http://finds.kremen.test/}}', ru: 'Бюро находок полиции: {{http://finds.kremen.test/}}' },
    { en: 'The desk that plans transports: {{http://convoy.kremen.test/}}', ru: 'Стол, который планирует перевозки: {{http://convoy.kremen.test/}}' },
    {
      en: 'The crew stands between M-20 and M-26. The bus goes round a street with a truck in it. There are three trucks, each needs a while to arrive and then stays for 24 seconds, so order the first one early.',
      ru: 'Засада между M-20 и M-26. Улицу, где стоит мусоровоз, автозак объезжает. Машин три, каждой нужно время доехать, потом она стоит 24 секунды, поэтому первую заказывай заранее.',
    },
  ],
  hints: [
    {
      en: 'People lose interesting things. Look through the list and open the one with a screen: {{http://finds.kremen.test/items/3}}',
      ru: 'Люди теряют интересные вещи. Просмотри список и открой ту, что с экраном: {{http://finds.kremen.test/items/3}}',
      done: got(/session=sh4/),
    },
    {
      en: `The shift signed out long ago. Does the server know that as well? {{curl -H "Cookie: session=${SESSION}" http://convoy.kremen.test/}}`,
      ru: `Смена давно вышла из системы. А сервер об этом знает? {{curl -H "Cookie: session=${SESSION}" http://convoy.kremen.test/}}`,
      done: got(/name="approved"/),
    },
    {
      en: 'The officer on duty approves every order, and the form says so itself in a field you do not see on the page. You write the request, so you fill in that field too.',
      ru: 'Каждый приказ одобряет дежурный, и сообщает об этом сама форма, в поле, которого на странице не видно. Запрос пишешь ты, значит, и это поле заполняешь ты.',
      done: got(/"street": ?"|"signal": ?"/),
    },
    {
      en: `A truck: {{curl -H "Cookie: session=${SESSION}" -d "street=M-20:M-21&approved=yes" http://convoy.kremen.test/trucks}}`,
      ru: `Мусоровоз: {{curl -H "Cookie: session=${SESSION}" -d "street=M-20:M-21&approved=yes" http://convoy.kremen.test/trucks}}`,
      part: 'truck',
    },
    {
      en: `The lights: {{curl -H "Cookie: session=${SESSION}" -d "signal=M-26&phase=EW&approved=yes" http://convoy.kremen.test/lights}}`,
      ru: `Светофоры: {{curl -H "Cookie: session=${SESSION}" -d "signal=M-26&phase=EW&approved=yes" http://convoy.kremen.test/lights}}`,
      part: 'light',
    },
  ],
  ambush: {
    kind: 'prison',
    name: { en: 'Prison bus', ru: 'Автозак' },
    from: 'N1',
    to: 'E4',
    goal: { en: 'Train', ru: 'Поезд' },
    at: 'M-20:M-26',
  },
  route: ['M-20', 'M-26', 'M-27', 'M-28', 'M-22', 'M-16', 'M-17', 'M-11', 'M-12', 'E1'],
  from: { kind: 'yard', name: { en: 'The friends', ru: 'Друзья' } },
  to: { kind: 'warehouse', name: { en: 'Ladder store', ru: 'Склад лестниц' } },
  seed: 55,
  chase: { patrols: [{ gate: 'W4', after: 1 }, { gate: 'N3', after: 8 }] },
  gear: { trucks: 3, lights: true },
  lesson: {
    en: 'Signing out only cleared the screen, the server went on believing the cookie. After you sign out, send an old request again: it has to be refused. And read the hidden fields of a form, each is a question the server should have asked itself.',
    ru: 'Выход из системы только очистил экран, а сервер продолжал верить cookie. После выхода повтори старый запрос: в нём должны отказать. И читай скрытые поля форм, каждое из них отвечает на вопрос, который сервер должен был задать себе сам.',
  },
  fix: {
    ask: { en: 'What closes both holes?', ru: 'Что закроет обе дыры?' },
    options: [
      {
        code: `app.post('/logout', (req, res) => {
  res.clearCookie('session')
  res.redirect('/')
})`,
        why: { en: 'This is how it was. The cookie leaves the browser, but whoever has copied it can go on.', ru: 'Так оно и было. Из браузера cookie исчезла, но тот, кто её переписал, работает дальше.' },
      },
      {
        code: `app.post('/logout', (req, res) => {
  sessions.delete(req.cookies.session)
  res.clearCookie('session').redirect('/')
})
// orders
if (!approvals.has(order.id)) return forbidden()`,
        ok: true,
        why: { en: 'The session ends where it lives, on the server. And the approval is looked up in the records instead of the form.', ru: 'Сессия кончается там, где живёт, на сервере. А одобрение ищут в записях, а не в форме.' },
      },
      {
        code: `<input type="hidden" name="approved" value="no" readonly>`,
        why: { en: 'curl has never seen this page and does not know that the field is read-only.', ru: 'curl этой страницы не видел и не знает, что поле нельзя менять.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'finds.kremen.test': (req) => {
        if (req.path === '/') return text(200, 'Lost property, police of Kremen\n\n/items/1   one glove, left\n/items/2   umbrella, in January\n/items/3   tablet, still on\n/items/4   another left glove');
        const n = /^\/items\/([1-4])$/.exec(req.path)?.[1];
        if (!n) return notFound();
        return json(
          200,
          {
            1: { item: 'glove', note: 'left, grey, smells of soup' },
            2: { item: 'umbrella', note: 'found on the slope, open' },
            3: { item: 'tablet', note: 'found in the canteen. On the screen: "Shift 4, you have signed out on 2 December. Thank you!" Technical line below, copied for the owner: convoy.kremen.test session=' + SESSION },
            4: { item: 'glove', note: 'left again. Is anybody missing two left hands?' },
          }[n],
        );
      },
      'convoy.kremen.test': (req, ctx) => {
        if (cookies(req).session !== SESSION) return json(401, { error: 'sign in at the desk, please', cookie: 'session' });
        if (req.path === '/') {
          return html(
            200,
            `<h1>Transports, shift 4</h1>
<p>Signed out: 2 December. Welcome back!</p>
<form method="post" action="/trucks">
  <input name="street" value="M-20:M-21"> put a rubbish truck there
  <input type="hidden" name="approved" value="no">
</form>
<form method="post" action="/lights">
  <input name="signal" value="M-26"> <input name="phase" value="EW">
  <input type="hidden" name="approved" value="no">
</form>`,
          );
        }
        if (req.path !== '/trucks' && req.path !== '/lights') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        if (!body) return badJson();
        if (body.approved !== 'yes') return json(403, { error: 'the officer on duty has not approved this', approved: String(body.approved ?? 'no') });
        return req.path === '/trucks' ? order(ctx, 'truck', String(body.street ?? '')) : setPhase(ctx, String(body.signal ?? ''), body.phase);
      },
    },
  }),
};
