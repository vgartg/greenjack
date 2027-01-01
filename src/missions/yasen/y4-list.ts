import { got, sent } from '../steps';
import { order } from '../common';
import { json, makeReq, notFound, readBody, text, type Res } from '../../net/http';
import { ipOf } from '../../net/ip';
import type { Ctx, Mission } from '../types';

const NEED = 3;
const RECORDER = '10.20.0.5';

function recorder(url: string, ctx: Ctx): Res {
  const req = makeReq('GET', url);
  const host = req.host.replace(/:80$/, '');
  if (/^cam-[12]\.pub$/.test(host)) return req.path === '/frame' ? text(200, '[jpeg, 52 KB: a wet corner, a tram, nobody]') : notFound();
  if (host !== 'recorder.lan' && ipOf(host) !== RECORDER) return json(502, { error: `cannot reach ${req.host}` });
  if (req.path === '/') return text(200, 'recorder, inner network only\nGET /loop?camera=C1');
  if (req.path !== '/loop') return notFound();
  return order(ctx, 'camera', req.query.camera ?? '');
}

export const list: Mission = {
  id: 'list',
  title: { en: 'Everybody knows you here', ru: 'Тебя тут все знают' },
  weakness: { name: { en: 'Race condition, and an address written another way', ru: 'Гонка и адрес, записанный иначе' }, cwe: 362 },
  chain: [
    { name: { en: 'Race condition', ru: 'Состояние гонки' }, cwe: 362 },
    { name: { en: 'SSRF past a filter', ru: 'SSRF в обход фильтра' }, cwe: 918 },
  ],
  brief: {
    en: 'Whoever lives in the old town lowers the posts from a phone. To be counted as living there, three neighbours have to vouch for you, and you know one. On both sides of the posts hangs a camera. Two services, two holes: open the way, shut it behind you, and be in no picture.',
    ru: 'Кто живёт в старом городе, опускает столбики с телефона. Чтобы тебя считали своим, за тебя должны поручиться трое соседей, а знаешь ты одну. С обеих сторон от столбиков висит по камере. Две службы, две дыры: открой проезд, закрой его за собой и не попади ни в один кадр.',
  },
  known: [
    { en: 'The house committee: {{http://yard.yasen.test/}}', ru: 'Домовой комитет: {{http://yard.yasen.test/}}' },
    { en: 'Zina is ready to vouch for you: {{curl -d "neighbour=zina" http://yard.yasen.test/vouch}}', ru: 'Зина готова за тебя поручиться: {{curl -d "neighbour=zina" http://yard.yasen.test/vouch}}' },
    { en: 'Is a camera alive: {{http://wall.yasen.test/check?url=http://cam-1.pub/frame}}', ru: 'Жива ли камера: {{http://wall.yasen.test/check?url=http://cam-1.pub/frame}}' },
    { en: 'What the wall is made of: {{http://wall.yasen.test/status}}', ru: 'Из чего собрана стена: {{http://wall.yasen.test/status}}' },
  ],
  hints: [
    {
      en: 'Zina may vouch once. Who looks that up, and when is it written down? Read {{http://yard.yasen.test/rules}}. If she has already done it, move in again: {{curl -X POST http://yard.yasen.test/move}}',
      ru: 'Зина может поручиться один раз. Кто это проверяет и когда записывает? Прочитай {{http://yard.yasen.test/rules}}. Если она уже поручилась, заселись заново: {{curl -X POST http://yard.yasen.test/move}}',
      part: 'post',
      done: got(/await save/),
    },
    {
      en: '{{curl -X POST http://yard.yasen.test/move}} then {{together 3 curl -d "neighbour=zina" http://yard.yasen.test/vouch}} and the posts are yours: {{curl -d "post=K2" http://yard.yasen.test/lower}}',
      ru: '{{curl -X POST http://yard.yasen.test/move}} потом {{together 3 curl -d "neighbour=zina" http://yard.yasen.test/vouch}} и столбики твои: {{curl -d "post=K2" http://yard.yasen.test/lower}}',
      part: 'post',
    },
    {
      en: 'The wall fetches the picture for you, and next to the cameras it can see a recorder. The filter does not like its name or anything with 10. in it. But dots are only one way to write an address.',
      ru: 'Стена сама ходит за картинкой, а рядом с камерами ей виден видеорегистратор. Фильтру не нравится его имя и всё, где есть «10.». Но точки — лишь один из способов записать адрес.',
      part: 'camera',
      done: sent(/\/check\?url=http:\/\/(0x|\d{6,})/i),
    },
    {
      en: 'An address is one number of four bytes: 10·256³ + 20·256² + 0·256 + 5 = 169082885. {{curl "http://wall.yasen.test/check?url=http://169082885/loop?camera=C1"}}',
      ru: 'Адрес — это одно число из четырёх байтов: 10·256³ + 20·256² + 0·256 + 5 = 169082885. {{curl "http://wall.yasen.test/check?url=http://169082885/loop?camera=C1"}}',
      part: 'camera',
    },
  ],
  route: ['W4', 'M-25', 'M-26', 'M-20', 'M-21', 'M-22', 'M-16', 'M-10', 'M-04', 'N3'],
  from: { kind: 'depot', name: { en: 'Bakery', ru: 'Пекарня' } },
  to: { kind: 'office', name: { en: 'Notary', ru: 'Нотариус' } },
  seed: 1,
  chase: { patrols: [{ gate: 'S0', after: 3 }, { gate: 'W3', after: 8 }] },
  gear: { posts: true, cameras: [{ id: 'C1', at: 'M-20' }, { id: 'C2', at: 'M-10' }] },
  lesson: {
    en: 'Two old friends in new coats. A rule "once each" holds only if looking and writing are one step. And a filter that compares letters loses to everything that can be spelled in two ways: addresses, paths, names of hosts.',
    ru: 'Две старые знакомые в новых пальто. Правило «по одному разу» работает, только если проверка и запись — одно действие. А фильтр, который сравнивает буквы, проигрывает всему, что пишется по-разному: адресам, путям, именам серверов.',
  },
  fix: {
    ask: { en: 'The wall first: how should it check an address?', ru: 'Сначала стена: как ей проверять адрес?' },
    options: [
      {
        code: `if (/10\\.|\\.lan|0x|\\d{6,}/.test(url)) return forbidden()`,
        why: { en: 'Left are octal numbers, IPv6, a name of your own that points to 10.20.0.5, and a redirect.', ru: 'Остались восьмеричные числа, IPv6, своё имя, которое указывает на 10.20.0.5, и редирект.' },
      },
      {
        code: `const url = PICTURES[req.query.camera]
if (!url) return notFound()
return fetch(url, { redirect: 'error' })`,
        ok: true,
        why: { en: 'The visitor names a camera and never an address, so there is nothing to spell in another way.', ru: 'Посетитель называет камеру, а не адрес, и записать по-другому уже нечего.' },
      },
      {
        code: `const ip = await dns.lookup(new URL(url).hostname)
if (isPrivate(ip)) return forbidden()
return fetch(url)`,
        why: { en: 'Better, but fetch asks the name once more, and the second answer may be another one.', ru: 'Уже лучше, но fetch спросит имя ещё раз, и второй ответ может оказаться другим.' },
      },
    ],
  },
  create: () => {
    let me = { zina: false, count: 0 };
    return {
      hosts: {
        'yard.yasen.test': (req, ctx) => {
          if (req.path === '/') return text(200, `House committee of the old town.\n\nPOST /move      start afresh with the neighbours\nPOST /vouch     neighbour=...   each of them once\nPOST /lower     post=K1, K2, K3   for people who live here\nGET  /rules\n\n${NEED} neighbours have to vouch for you.`);
          if (req.path === '/rules') return text(200, `async function vouch(me, neighbour) {\n  if (me.vouched.has(neighbour)) return 'once each, please'\n  me.count++\n  await save(me)                  // the notebook is slow\n  me.vouched.add(neighbour)\n  if (me.count >= ${NEED}) me.lives_here = true\n}`);
          if (!['/move', '/vouch', '/lower'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (req.path === '/move') {
            me = { zina: false, count: me.count >= NEED ? NEED : 0 };
            return text(200, 'Boxes in, boxes out. Now find your neighbours.');
          }
          const body = readBody(req) ?? {};
          if (req.path === '/vouch') {
            if (body.neighbour !== 'zina') return text(404, 'Nobody here knows you well enough, only zina does.');
            // Whoever comes in the same instant has read the same page of the notebook.
            const read = (req.crowd ?? {}) as { zina?: boolean };
            read.zina ??= me.zina;
            if (read.zina) return text(409, 'Once each, please.');
            me.count++;
            me.zina = true;
            return text(200, me.count >= NEED ? 'You live here. POST /lower post=K1' : `Vouched for. That makes ${me.count} of ${NEED}.`);
          }
          if (me.count < NEED) return text(403, `Only for people who live here. Vouched: ${me.count} of ${NEED}.`);
          return order(ctx, 'post', String(body.post ?? ''));
        },
        'wall.yasen.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'The wall of monitors.\nGET /check?url=   fetches a picture and shows what came\nGET /status');
          if (req.path === '/status') return text(200, `name           address       state\ncam-1.pub      10.20.0.31    ok, C1\ncam-2.pub      10.20.0.32    ok, C2\nrecorder.lan   ${RECORDER}     ok, plays recordings, not for visitors`);
          if (req.path !== '/check') return notFound();
          const { url } = req.query;
          if (!url) return json(400, { error: 'need ?url=' });
          if (/10\.|\.lan/i.test(url)) return json(403, { error: 'this address is not for visitors' });
          try {
            return recorder(url, ctx);
          } catch {
            return json(400, { error: 'bad url' });
          }
        },
      },
    };
  },
};
