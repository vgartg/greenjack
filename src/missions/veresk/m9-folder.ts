import { badJson, setPhase } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import { got } from '../steps';
import type { Mission } from '../types';

const KEY = 'heron-17';
const ALBUM = ['m-08-winter.jpg', 'm-15-new-pole.jpg', 'm-17-before.jpg', 'm-17-after.jpg'];

export const folder: Mission = {
  id: 'folder',
  title: { en: 'The long way round', ru: 'В обход' },
  weakness: { name: { en: 'Open directory listing', ru: 'Открытый список файлов' }, cwe: 548 },
  brief: {
    en: 'A camera hangs over the street between M-17 and M-18, and the police watch it on a screen of their own. It is on no network, so there is nothing to hack: keep the car out of the picture. Click a street on the map and the car will not use it, the orange line shows the new way. For the lights look at the photo album of the fitters.',
    ru: 'Над улицей между M-17 и M-18 висит камера, и полиция смотрит её на отдельном экране. Ни к какой сети она не подключена, взламывать нечего, поэтому машине лучше не попадать в кадр. Нажми на карте на улицу, и машина по ней не поедет: оранжевая линия покажет новый путь. А со светофорами поможет фотоальбом монтажников.',
  },
  known: [
    { en: 'The album of the fitters: {{http://album.veresk.test/}}', ru: 'Альбом монтажников: {{http://album.veresk.test/}}' },
    { en: 'The signal service: {{http://lights.veresk.test/}}', ru: 'Служба светофоров: {{http://lights.veresk.test/}}' },
    { en: 'A longer way has more lights on it. Choose it before the car leaves: a click closes a street, another click opens it again.', ru: 'Чем длиннее путь, тем больше светофоров. Выбирай его до выезда: первый щелчок закрывает улицу, второй открывает обратно.' },
  ],
  hints: [
    {
      en: 'Every picture of the album lies in one folder. Its address is in the page.',
      ru: 'Все снимки альбома лежат в одной папке. Её адрес есть на странице.',
      done: got(/Index of \/photos/),
    },
    {
      en: 'Ask for the folder itself, without the name of a picture: {{http://album.veresk.test/photos/}}',
      ru: 'Попроси саму папку, без имени снимка: {{http://album.veresk.test/photos/}}',
      done: got(/Index of \/photos/),
    },
    { en: 'One of the files is not a picture: {{http://album.veresk.test/photos/lights-key.txt}}', ru: 'Один из файлов совсем не снимок: {{http://album.veresk.test/photos/lights-key.txt}}', done: got(/heron-17/) },
    {
      en: `{{curl -H "X-Api-Key: ${KEY}" -d '{"phase":"EW"}' http://lights.veresk.test/signals/M-08}}`,
      ru: `{{curl -H "X-Api-Key: ${KEY}" -d '{"phase":"EW"}' http://lights.veresk.test/signals/M-08}}`,
    },
  ],
  route: ['W1', 'M-08', 'M-15', 'M-16', 'M-17', 'M-18', 'M-19', 'M-20', 'M-21', 'E2'],
  from: { kind: 'office', name: { en: 'Print shop', ru: 'Типография' } },
  to: { kind: 'museum', name: { en: 'Archive', ru: 'Архив' } },
  seed: 7,
  gear: { detour: true, cameras: [{ id: 'C1', on: 'M-17:M-18', sealed: true }] },
  lesson: {
    en: 'A web server that finds no start page in a folder may print the list of files instead. Whoever put the key there thought that nobody would guess its name, and nobody had to.',
    ru: 'Если в папке нет заглавной страницы, веб-сервер может показать вместо неё список файлов. Тот, кто положил туда ключ, думал, что имя файла никто не угадает. Угадывать и не пришлось.',
  },
  fix: {
    ask: { en: 'The key has been moved. What closes the folder itself?', ru: 'Ключ уже убрали. Что закроет саму папку?' },
    options: [
      { code: '# robots.txt\nDisallow: /photos/', why: { en: 'Search engines stay away. Everybody else now knows where to look.', ru: 'Поисковики уйдут. Остальные узнают, куда смотреть.' } },
      { code: 'location /photos/ {\n  autoindex off;\n}', ok: true, why: { en: 'The pictures still open by their names, the list is gone.', ru: 'Снимки по-прежнему открываются по имени, а списка больше нет.' } },
      { code: 'mv photos photos-8f3c', why: { en: 'The new name stands in the address of every picture on the page.', ru: 'Новое имя стоит в адресе каждого снимка на той же странице.' } },
    ],
  },
  create: () => ({
    hosts: {
      'album.veresk.test': ({ path }) => {
        if (path === '/') return text(200, `<h1>Signals of Veresk, our album</h1>\n${ALBUM.map((x) => `<img src="/photos/${x}">`).join('\n')}\n<p>More pictures on Friday. Oleg</p>`);
        if (/^\/photos\/?$/.test(path)) return text(200, `Index of /photos/\n\n${[...ALBUM, 'lights-key.txt'].sort().join('\n')}`);
        if (path === '/photos/lights-key.txt') return text(200, `For the new ones, so that they stop ringing me:\nhttp://lights.veresk.test/  X-Api-Key: ${KEY}\nOleg`);
        return ALBUM.some((x) => path === `/photos/${x}`) ? text(200, '(a picture of a traffic light)') : notFound();
      },
      'lights.veresk.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Signal service of Veresk.\nPOST /signals/M-08  {"phase": "NS" | "EW"}\nX-Api-Key: ask Oleg');
        const m = /^\/signals\/(M-\d\d)$/.exec(req.path);
        if (!m) return notFound();
        if (req.headers['x-api-key'] !== KEY) return json(401, { error: 'no valid key in X-Api-Key' });
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        return body ? setPhase(ctx, m[1], body.phase) : badJson();
      },
    },
  }),
};
