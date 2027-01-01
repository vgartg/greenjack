import { veresk } from '../cities/veresk';
import { json, notFound } from '../net/http';
import { setPhase } from '../missions/common';
import type { Mission } from '../missions/types';
import { auth, axisOf, found, need, nightOf, shut, tokenOf, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const ROADS = 'http://roads.veresk.test';
const KEYS: Record<string, string> = { 'lind-40': 't.lind', 'depot-2': 'old-terminal' };

const lind = visitor('10.0.4.40', UA.desk, 'lind');
const terminal = visitor('10.0.9.2', 'terminal/1.4 (2011)', 'old');
const thief = visitor('192.0.2.9', UA.curl, 'thief');
const forger = visitor('192.0.2.200', UA.curl, 'forger');

const route = ['N6', 'M-07', 'M-14', 'M-21', 'M-28', 'M-27', 'M-26', 'M-33', 'M-32', 'M-31', 'M-30', 'S1'];

const phase = (s: Stage, who: Visitor, id: string, axis: string, token: string, tag?: string) =>
  s.send(who, 'POST', `${ROADS}/phase?signal=${id}&phase=${axis}`, { headers: auth(token), tag });
const old = (s: Stage, who: Visitor, id: string, axis: string, token = '', tag?: string) =>
  s.send(who, 'POST', `${ROADS}/old/phase?signal=${id}&phase=${axis}`, { headers: token ? auth(token) : {}, tag });
const track = (s: Stage, who: Visitor, ref: string, tag?: string) => s.send(who, 'GET', `${ROADS}/track?ref=${encodeURIComponent(ref)}`, { tag });

const raid = (ip: string) => (s: Stage) => (id: string, axis: string) => void old(s, { ...thief, ip }, id, axis);
/** Does the log now hold a line that nobody has written? */
const forge = (ref: string) => (s: Stage) => {
  track(s, forger, ref);
  return s.rows.some((r) => r.log === 'app' && / by t\.lind$/.test(r.text) && !/track/.test(r.text));
};

export const forged: Mission = {
  id: 'forged',
  title: { en: 'The log lies', ru: 'Журнал врёт' },
  weakness: { name: { en: 'Log injection, and an old door without a lock', ru: 'Подделка записей в журнале и старая дверь без замка' }, cwe: 117 },
  brief: {
    en: 'In the morning they are going to fire Lind, the trainee. The journal says in black and white that the trainee switched ten lights for the orange car. Lind says it was not them. You have one hour and two logs.',
    ru: 'Утром уволят стажёра Линд. В журнале чёрным по белому: десять светофоров для оранжевой машины переключил стажёр. Линд говорит, что ничего такого не было. У тебя есть час и два журнала.',
  },
  known: [
    { en: 'Journal: written by the program itself, every line has a number', ru: 'Журнал: его ведёт сама программа, у каждой строки есть номер' },
    { en: 'Web server: written by another program, which knows nothing of the first', ru: 'Веб-сервер: его ведёт другая программа, которая о первой ничего не знает' },
    { en: 'The old terminal at the depot still uses the address {{/old/phase}}', ru: 'Старый терминал в депо до сих пор ходит на адрес {{/old/phase}}' },
  ],
  hints: [
    {
      en: 'Read {{by t.lind}} and watch the numbers and the times: a program never counts backwards.',
      ru: 'Прочитай {{by t.lind}} и следи за номерами и временем: программа не умеет считать назад.',
      done: found(1),
    },
    {
      en: 'The false lines stand right after a {{track}} line. In the web log that request is unusually long: open it and read it decoded.',
      ru: 'Поддельные строки стоят сразу после строки {{track}}. В журнале веб-сервера этот запрос необычно длинный: раскрой его и прочитай раскодированным.',
      done: found(2),
    },
    {
      en: 'The journal is silent about the old address. Ask the web server: {{/old/phase -10.0.9.2}}',
      ru: 'Про старый адрес журнал молчит. Спроси веб-сервер: {{/old/phase -10.0.9.2}}',
      done: found(3),
    },
    {
      en: 'There are two holes here. What comes from outside must never start a new line in the log, and the old door needs the same lock as the new one: the terminal does have a key.',
      ru: 'Дыр здесь две. Чужой текст не должен начинать в журнале новую строку, а старой двери нужен тот же замок, что и новой: ключ у терминала есть.',
      done: shut,
    },
  ],
  site: nightOf(veresk),
  route,
  from: { kind: 'office', name: { en: 'Studio', ru: 'Студия' } },
  to: { kind: 'warehouse', name: { en: 'Archive', ru: 'Архив' } },
  seed: 87,
  lesson: {
    en: 'A log is evidence only as long as strangers cannot write into it. A line break in an address was enough to invent ten lines about an innocent person. What saved Lind was a second log, kept by somebody else. So escape what comes from outside, keep a copy of the logs on another machine, and take old doors off the wall or lock them like the new ones.',
    ru: 'Журнал остаётся уликой, пока в него не могут писать чужие. Одного переноса строки в адресе хватило, чтобы придумать десять записей про невиновного. Спас Линд второй журнал, который вёл кто-то другой. Поэтому экранируй всё, что пришло снаружи, храни копию журналов на другой машине, а старые двери убирай или запирай так же, как новые.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 2,
    logs: [
      { id: 'app', name: { en: 'Journal', ru: 'Журнал' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Show a line in the journal that is a fake.', ru: 'Покажи в журнале строку, которая подделана.' },
        log: 'app',
        right: ['forge-line'],
        wrong: {
          lind: { en: 'Genuine: the number follows the one before it, and so does the time.', ru: 'Настоящая: номер идёт сразу за предыдущим, и время тоже.' },
          forge: { en: 'This line is genuine, the program did write it. But look at what comes right after it.', ru: 'Эта строка настоящая, её написала программа. Но посмотри, что идёт сразу за ней.' },
          track: { en: 'Somebody came by a link. The program notes that every time.', ru: 'Кто-то пришёл по ссылке. Программа отмечает это каждый раз.' },
        },
        told: { en: 'numbers and times jump back: the program did not write this', ru: 'номера и время скачут назад: программа такого не писала' },
      },
      {
        ask: { en: 'Which request wrote these lines into it?', ru: 'Каким запросом эти строки вписали?' },
        log: 'access',
        right: ['forge'],
        wrong: {
          track: { en: 'An ordinary link from another site. Open the line: one word, no line breaks.', ru: 'Обычная ссылка с другого сайта. Раскрой строку: одно слово, никаких переносов.' },
          lind: { en: 'This is Lind at work, with a key and under a name.', ru: 'Это Линд за работой, с ключом и под своим именем.' },
          first: { en: 'This is somebody else’s work. He switched lights, but wrote nothing into the journal.', ru: 'Это другая работа. Тут переключали светофоры, но в журнал ничего не писали.' },
          old: { en: 'The old terminal in the depot. It writes nothing into the journal.', ru: 'Старый терминал в депо. В журнал он ничего не пишет.' },
          more: { en: 'This is somebody else’s work. He switched lights, but wrote nothing into the journal.', ru: 'Это другая работа. Тут переключали светофоры, но в журнал ничего не писали.' },
        },
        told: { en: 'line breaks (%0A) in the address became new lines', ru: 'переносы строк (%0A) из адреса стали новыми строками' },
      },
      {
        ask: { en: 'Then who switched the lights? Find the first command.', ru: 'Кто же тогда переключал? Найди первую команду.' },
        log: 'access',
        right: ['first'],
        wrong: {
          old: { en: 'The terminal at the depot, it has worked like this since 2011.', ru: 'Терминал в депо, он так работает с 2011 года.' },
          lind: { en: 'That is Lind’s own work, and it is in the journal as well.', ru: 'Это честная работа Линд, она есть и в журнале.' },
          '*': { en: 'Only a link from another site.', ru: 'Просто ссылка с другого сайта.' },
          more: { en: 'This is the one, but not the first light.', ru: 'Это он, но светофор уже не первый.' },
          forge: { en: 'This covers the tracks. The lights came before it.', ru: 'Это заметание следов. Светофоры были раньше.' },
        },
        told: { en: 'a stranger came through the old door, which asks nobody for a key', ru: 'чужой прошёл через старую дверь, где ключа не спрашивают' },
      },
    ],
    file: 'roads.js',
    code: [
      `app.get('/track', (req, res) => {`,
      {
        id: 'line',
        variants: [
          { code: "  log('track ref=' + req.query.ref)", why: { en: 'A line break from outside starts a new line in the log.', ru: 'Перенос строки снаружи начинает в журнале новую строку.' } },
          {
            code: "  log('track ref=' + req.query.ref.slice(0, 60))",
            why: { en: 'Sixty characters are plenty for one false line.', ru: 'На одну ложную строку шестидесяти символов хватает с запасом.' },
          },
          {
            code: "  log('track ref=' + req.query.ref.replace('\\n', ' '))",
            why: { en: 'replace with a string changes only the first line break.', ru: 'replace со строкой меняет только первый перенос.' },
          },
          {
            code: "  log('track ref=' + JSON.stringify(req.query.ref))",
            why: { en: 'A line break is now written as \\n and stays inside its line.', ru: 'Перенос теперь записывается как \\n и остаётся внутри своей строки.' },
          },
        ],
      },
      `  res.redirect('/')
})

app.post('/old/phase', (req, res) => {`,
      {
        id: 'door',
        variants: [
          { code: '  // the 2011 terminals, do not touch', why: { en: 'Whoever knows the address switches the lights.', ru: 'Кто знает адрес, тот и переключает.' } },
          {
            code: "  if (req.ip === '192.0.2.9') return res.status(403).end()",
            why: { en: 'He has more than one address.', ru: 'Адрес у него не один.' },
          },
          { code: '  return res.status(410).end()', why: { en: 'The door is gone, and the depot cannot switch its lights.', ru: 'Двери больше нет, и депо осталось без своих светофоров.' } },
          {
            code: '  if (!keys[token(req)]) return res.status(401).end()',
            why: { en: 'The same lock as on the new door. The terminal has sent its key all along.', ru: 'Тот же замок, что на новой двери. Терминал всё это время и так присылал ключ.' },
          },
        ],
      },
      `  lights.set(req.query.signal, req.query.phase)
  res.end()
})`,
    ],
    check: {
      kind: 'bench',
      text: {
        en: 'Whoever framed Lind has read the paper and gone quiet. The patch is tried on a copy: the same false lines, the same old door, and the lights of the bench.',
        ru: 'Тот, кто подставил Линд, прочитал газету и затих. Заплатку проверят на копии: те же ложные строки, та же старая дверь и светофоры стенда.',
      },
    },
    waves: [
      { name: { en: 'Through the old door from another address', ru: 'Через старую дверь с другого адреса' }, run: raid('192.0.2.31') },
      { name: { en: 'A short false line in the journal', ru: 'Короткая ложная строка в журнале' }, run: forge('x\n02:15:01 #9 M-07 NS by t.lind') },
      { name: { en: 'Several false lines', ru: 'Несколько ложных строк' }, run: forge(`guest\n\n${'.'.repeat(70)}\n02:15:01 #9 signal M-07 NS by t.lind`) },
    ],
    guests: [
      {
        name: { en: 'The old terminal switches M-02', ru: 'Старый терминал переключает M-02' },
        works: (s) => old(s, terminal, 'M-02', 'NS', 'depot-2').status === 200,
        broken: { en: 'buses stand in the depot and cannot get out', ru: 'автобусы стоят в депо и не могут выехать' },
      },
      {
        name: { en: 'Lind switches M-16', ru: 'Линд переключает M-16' },
        works: (s) => phase(s, lind, 'M-16', 'EW', 'lind-40').status === 200,
        broken: { en: 'the trainee cannot work', ru: 'стажёр не может работать' },
      },
    ],
    hosts: (patch, s) => {
      let n = 1180;
      // The number is part of the line, so a forger has to guess it.
      const write = (line: string) => s.log('app', `#${n++} ${line}`);
      return {
        'roads.veresk.test': logged(s, 'access', (req, ctx) => {
          const { signal = '', phase = '', ref = '' } = req.query;
          const by = Object.hasOwn(KEYS, tokenOf(req)) ? KEYS[tokenOf(req)] : '';
          if (req.path === '/track') {
            write(`track ref=${[ref, ref.slice(0, 60), ref.replace('\n', ' '), JSON.stringify(ref)][patch.line ?? 0]}`);
            return json(200, { ok: true });
          }
          if (req.path === '/phase') {
            if (!by) return need('a key');
            const res = setPhase(ctx, signal, phase);
            if (res.status === 200) write(`signal ${signal} ${phase} by ${by}`);
            return res;
          }
          if (req.path !== '/old/phase') return notFound();
          if (patch.door === 1 && req.ip === '192.0.2.9') return json(403, { error: 'blocked' });
          if (patch.door === 2) return json(410, { error: 'gone' });
          if (patch.door === 3 && !by) return need('a key');
          return setPhase(ctx, signal, phase);
        }),
      };
    },
    evening(s) {
      s.every('01:25:00', '02:50:00', 170, (i) => phase(s, lind, s.pick(s.ids), axisOf(i), 'lind-40'));
      s.every('01:26:00', '02:50:00', 230, (i) => old(s, terminal, s.pick(['M-01', 'M-02', 'M-08', 'M-09']), axisOf(i), 'depot-2'));
      const refs = ['veresk-news', 'bus-forum', 'taxi', 'city-map', 'newsletter-12', 'school-4'];
      s.every('01:25:30', '02:50:00', 105, () => track(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 80)}`, s.pick([UA.desk, UA.phone]), 'track'), s.pick(refs)));
      const mid = route.slice(1, -1);
      const axis = (k: number) => (k % 2 ? 'NS' : 'EW');
      const time = (k: number) => `02:15:0${1 + k * 5}`.replace(/:0(\d\d)$/, ':$1');
      mid.forEach((id, k) => s.at(time(k), () => old(s, thief, id, axis(k), '', k ? 'more' : 'first')));
      const lie = mid.map((id, k) => `${time(k)} #${1231 + k} signal ${id} ${axis(k)} by t.lind`);
      s.at('02:31:40', () => track(s, forger, `taxi\n${lie.join('\n')}`, 'forge'));
    },
  },
};
