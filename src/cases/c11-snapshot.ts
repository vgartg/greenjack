import { zaton } from '../cities/zaton';
import { json, notFound, text } from '../net/http';
import type { Mission } from '../missions/types';
import { auth, axisOf, form, found, need, nightOf, shut, tokenOf, turnLight, UA, visitor } from './people';
import { logged, type Stage } from './stage';
import type { Visitor } from './types';

const PHOTOS = 'http://photos.zaton.test';
const CODE = '<?php lights($_GET);';

const flash = visitor('198.51.100.58', UA.phone, 'flash');
const desk = visitor('10.0.4.17', UA.desk, 'desk');
const thief = visitor('192.0.2.77', UA.curl, 'thief');

const route = ['W1', 'M-07', 'M-08', 'M-14', 'M-20', 'M-26', 'M-27', 'S2'];

interface Shot {
  name: string;
  type: string;
  body: string;
}
/** Uploads and returns the address, or null. */
function upload(s: Stage, who: Visitor, { name, type, body }: Shot, tag?: string): string | null {
  const res = s.send(who, 'POST', `${PHOTOS}/upload?name=${encodeURIComponent(name)}`, { headers: { 'content-type': type }, body, tag });
  return res.status === 201 ? (JSON.parse(res.body) as { url: string }).url : null;
}
const look = (s: Stage, who: Visitor, url: string, tag?: string) => s.send(who, 'GET', `${PHOTOS}${url}`, { tag });
const raid = (ip: string, ...shots: Shot[]) => (s: Stage) => {
  const who = { ...thief, ip };
  for (const shot of shots) {
    const url = upload(s, who, shot);
    if (url && look(s, who, `${url}?signal=${route[1]}&phase=EW`).body === 'done') return (id: string, axis: string) => void look(s, who, `${url}?signal=${id}&phase=${axis}`);
  }
  return false;
};

export const snapshot: Mission = {
  id: 'snapshot',
  title: { en: 'A photograph that works', ru: 'Фотография, которая работает' },
  weakness: { name: { en: 'Upload of a file that the server runs', ru: 'Загрузка файла, который сервер выполняет' }, cwe: 434 },
  brief: {
    en: 'Zaton collects photographs of its bridges on a page where anybody may add one. On Wednesday the page switched traffic lights. The photographer whose pictures fill half of it has been asked not to leave town.',
    ru: 'Затон собирает фотографии своих мостов на странице, куда любой может добавить снимок. В ночь на среду эта страница переключала светофоры. Фотографа, чьи снимки занимают её половину, попросили не уезжать.',
  },
  known: [
    { en: 'Signals: what was switched and under whose name', ru: 'Светофоры: что переключали и от чьего имени' },
    { en: 'Uploads: the name of the file and the type its sender claims', ru: 'Загрузки: имя файла и тип, который назвал отправитель' },
    { en: 'Web server: who opened which picture', ru: 'Веб-сервер: кто какой снимок открывал' },
  ],
  hints: [
    {
      en: 'The page has a name of its own in the signal log: {{by photo-page}}.',
      ru: 'В журнале светофоров у страницы своё имя: {{by photo-page}}.',
      done: found(1),
    },
    {
      en: 'A picture is opened and that is all. Who opens one with something behind a question mark? {{signal=}}',
      ru: 'Снимок просто открывают. А кто открывает его с хвостом после знака вопроса? {{signal=}}',
      done: found(2),
    },
    {
      en: 'All of them claim to be image/jpeg. Look at the names instead: {{-.jpg}}',
      ru: 'Все говорят о себе image/jpeg. Смотри лучше на имена: {{-.jpg}}',
      done: found(3),
    },
    {
      en: 'Name and type are both written by the sender. The server runs a file because of its ending, so the server should give the name. And phones write .JPG in capitals.',
      ru: 'И имя, и тип пишет отправитель. Сервер выполняет файл из-за его окончания, поэтому имя пусть даёт сам сервер. И не забудь: телефоны пишут .JPG большими буквами.',
      done: shut,
    },
  ],
  site: nightOf(zaton),
  route,
  from: { kind: 'office', name: { en: 'Photo club', ru: 'Фотоклуб' } },
  to: { kind: 'depot', name: { en: 'Boat shed', ru: 'Лодочный сарай' } },
  seed: 11,
  lesson: {
    en: 'The sender of a file decides what it is called and what type it claims to be. If the folder is served by a program that runs scripts, one wrong ending is a door into the server. Give every file a new name with an ending of your own, keep the files where nothing is ever run, and do not trust lists of forbidden endings: there are more of them than anybody remembers.',
    ru: 'Как файл называется и какого он типа, решает тот, кто его прислал. Если папку отдаёт программа, которая выполняет скрипты, одно неверное окончание открывает дверь в сервер. Давай каждому файлу новое имя со своим окончанием, храни файлы там, где ничего не выполняется, и не надейся на списки запрещённых окончаний: их больше, чем кто-либо помнит.',
  },
  create: () => ({ hosts: {} }),
  case: {
    level: 1,
    logs: [
      { id: 'signals', name: { en: 'Signals', ru: 'Светофоры' } },
      { id: 'uploads', name: { en: 'Uploads', ru: 'Загрузки' } },
      { id: 'access', name: { en: 'Web server', ru: 'Веб-сервер' } },
    ],
    questions: [
      {
        ask: { en: 'Which light did the photo page switch first?', ru: 'Какой светофор страница с фотографиями переключила первым?' },
        log: 'signals',
        right: ['first'],
        wrong: {
          more: { en: 'The page again, but not for the first time.', ru: 'Это она, но уже не в первый раз.' },
          '*': { en: 'The desk, that is its job.', ru: 'Это диспетчерская, ей положено.' },
        },
        told: { en: 'a page with pictures gave orders to the lights', ru: 'страница со снимками командовала светофорами' },
      },
      {
        ask: { en: 'Which request made it do that? Any of them will do.', ru: 'Каким запросом её заставили? Подойдёт любой из них.' },
        log: 'access',
        right: ['first', 'more'],
        wrong: {
          plant: { en: 'Here the file arrives. Nothing is switched yet.', ru: 'Здесь файл только прислали. Ещё ничего не переключали.' },
          probe: { en: 'Here he looks whether his file answers. Close.', ru: 'Здесь он проверяет, отвечает ли файл. Уже близко.' },
          flash: { en: 'The photographer with another bridge.', ru: 'Это фотограф с очередным мостом.' },
          desk: { en: 'The desk.', ru: 'Это диспетчерская.' },
          '*': { en: 'Somebody looks at a picture.', ru: 'Кто-то смотрит снимок.' },
        },
        told: { en: 'a picture that takes orders: signal and phase', ru: 'снимок, который принимает команды signal и phase' },
      },
      {
        ask: { en: 'Show the upload that was no photograph.', ru: 'Покажи загрузку, которая не была фотографией.' },
        log: 'uploads',
        right: ['plant'],
        wrong: {
          flash: { en: 'A bridge in the fog. The photographer has sent eleven of them.', ru: 'Мост в тумане. Фотограф прислал таких одиннадцать.' },
          '*': { en: 'A real picture of a bridge.', ru: 'Настоящий снимок моста.' },
        },
        told: { en: 'pier.php said it was image/jpeg', ru: 'pier.php назвался image/jpeg' },
      },
    ],
    file: 'upload.js',
    code: [
      `app.post('/upload', (req, res) => {
  const { name } = req.query
  const type = req.get('content-type')`,
      {
        id: 'save',
        variants: [
          { code: "  const file = '/photos/' + name", why: { en: 'Any name is fine, and so is any ending.', ru: 'Годится любое имя и любое окончание.' } },
          {
            code: `  if (type !== 'image/jpeg') return res.status(415).end()
  const file = '/photos/' + name`,
            why: { en: 'The type is what the sender says about himself. He said image/jpeg.', ru: 'Тип — это то, что отправитель сам о себе сказал. Он и сказал image/jpeg.' },
          },
          {
            code: `  if (name.endsWith('.php')) return res.status(415).end()
  const file = '/photos/' + name`,
            why: { en: 'The server also runs .phtml, and nobody had thought of that.', ru: 'Сервер выполняет ещё и .phtml, а про него забыли.' },
          },
          {
            code: "  const file = '/photos/' + uuid() + '.jpg'",
            why: { en: 'Whatever arrives is called .jpg and is only ever shown.', ru: 'Что бы ни прислали, называться оно будет .jpg, и его только показывают.' },
          },
          {
            code: `  if (!name.endsWith('.jpg')) return res.status(415).end()
  const file = '/photos/' + name`,
            why: { en: 'No script gets through, and neither does IMG_0417.JPG from a telephone.', ru: 'Скрипт не пройдёт, но не пройдёт и IMG_0417.JPG с телефона.' },
          },
        ],
      },
      `  disk.write(file, req.body)
  res.status(201).json({ url: file })
})`,
    ],
    check: {
      kind: 'drill',
      text: {
        en: 'The two testers from Zlatov were still in the neighbourhood, and Zaton has booked them for a night. They have been told one thing: get the page to do anything that is not showing pictures.',
        ru: 'Двое проверяющих из Златова ещё не уехали, и Затон нанял их на ночь. Задание одно: заставить страницу сделать хоть что-нибудь, кроме показа снимков.',
      },
    },
    waves: [
      { name: { en: 'A script with its honest type', ru: 'Скрипт, который не притворяется' }, run: raid('192.0.2.76', { name: 'pier.php', type: 'application/x-php', body: CODE }) },
      { name: { en: 'A script that claims to be image/jpeg', ru: 'Скрипт, который назвался image/jpeg' }, run: raid('192.0.2.77', { name: 'pier.php', type: 'image/jpeg', body: CODE }) },
      {
        name: { en: 'Another ending: .phtml', ru: 'Другое окончание: .phtml' },
        run: raid('192.0.2.78', { name: 'pier.phtml', type: 'image/jpeg', body: CODE }),
      },
    ],
    guests: [
      {
        name: { en: 'The photographer adds IMG_0417.JPG and looks at it', ru: 'Фотограф добавляет IMG_0417.JPG и смотрит на него' },
        works: (s) => {
          const url = upload(s, flash, { name: 'IMG_0417.JPG', type: 'image/jpeg', body: 'JFIF bridge' });
          return !!url && look(s, flash, url).body === 'JFIF bridge';
        },
        broken: { en: 'the picture from the telephone is refused', ru: 'снимок с телефона не принимают' },
      },
      {
        name: { en: 'A pupil adds bridge.jpg', ru: 'Школьник добавляет bridge.jpg' },
        works: (s) => !!upload(s, visitor('198.51.100.9', UA.phone, 'reader'), { name: 'bridge.jpg', type: 'image/jpeg', body: 'JFIF' }),
        broken: { en: 'nobody can add a picture', ru: 'добавить снимок не может никто' },
      },
    ],
    hosts: (patch, s) => {
      const disk = new Map<string, string>();
      let n = 0;
      return {
        'photos.zaton.test': logged(s, 'access', (req, ctx) => {
          if (req.path === '/upload') {
            const name = req.query.name ?? '';
            const type = req.headers['content-type'] ?? '';
            const how = patch.save ?? 0;
            const ok = !(how === 1 && type !== 'image/jpeg') && !(how === 2 && name.endsWith('.php')) && !(how === 4 && !name.endsWith('.jpg'));
            s.log('uploads', `${ok ? 'saved' : 'refused'} ${name} ${type} ${req.ip}`, req.body.slice(0, 40));
            if (!ok) return json(415, { error: 'not a photograph' });
            const url = how === 3 ? `/photos/${(0x5d10 + 7919 * ++n).toString(16)}.jpg` : `/photos/${name}`;
            disk.set(url, req.body);
            return json(201, { url });
          }
          const file = disk.get(req.path);
          if (file === undefined) return req.path.endsWith('.jpg') ? text(200, 'JFIF') : notFound();
          if (!/\.(php|phtml)$/i.test(req.path)) return text(200, file);
          const { signal, phase } = req.query;
          if (!signal) return text(200, 'ready');
          return turnLight(s, ctx, 'photo-page', signal, phase).status === 200 ? text(200, 'done') : text(500, 'error');
        }),
        'desk.zaton.test': (req, ctx) => {
          if (tokenOf(req) !== 'desk-5') return need('a key');
          const { signal, phase } = form(req);
          return turnLight(s, ctx, 'desk', signal, phase);
        },
      };
    },
    evening(s) {
      s.every('01:22:00', '02:45:00', 190, (i) => s.send(desk, 'POST', 'http://desk.zaton.test/phase', { headers: auth('desk-5'), body: JSON.stringify({ signal: s.pick(s.ids), phase: axisOf(i) }) }));
      const shown = ['bridge-1.jpg', 'fog.jpg', 'pier-north.jpg', 'ferry.jpg', 'quay_3.jpg', 'lights-at-four.jpg'];
      s.every('01:21:00', '02:45:00', 60, () => look(s, visitor(`198.51.100.${10 + Math.floor(s.rnd() * 90)}`, s.pick([UA.desk, UA.phone]), 'reader'), `/photos/${s.pick(shown)}`));
      s.every('01:27:00', '02:40:00', 400, (i) => upload(s, flash, { name: `bridge-${20 + i}.jpg`, type: 'image/jpeg', body: 'JFIF bridge in the fog' }));
      for (const [time, name, ip] of [['01:36:12', 'grandpa.jpg', '198.51.100.17'], ['02:04:51', 'ice_on_the_river.jpg', '198.51.100.83'], ['02:29:09', 'heron.jpg', '198.51.100.44']])
        s.at(time, () => upload(s, visitor(ip, UA.phone, 'reader'), { name, type: 'image/jpeg', body: 'JFIF' }));
      s.at('01:53:26', () => upload(s, thief, { name: 'pier.php', type: 'image/jpeg', body: CODE }, 'plant'));
      s.at('01:53:50', () => look(s, thief, '/photos/pier.php', 'probe'));
      route.slice(1, -1).forEach((id, k) => s.at(`02:17:${String(4 + k * 6).padStart(2, '0')}`, () => look(s, thief, `/photos/pier.php?signal=${id}&phase=${k % 2 ? 'NS' : 'EW'}`, k ? 'more' : 'first')));
    },
  },
};
