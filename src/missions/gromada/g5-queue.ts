import { badJson, order } from '../common';
import { got, sent } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import { sha256 } from '../../net/sha256';
import type { Mission } from '../types';

const sum = (s: string) => [...sha256(new TextEncoder().encode(s))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
const RULES = 'name = city rules\norders = staff';
const SHARE = 'http://share.gromada.test/f/1';

export const queue: Mission = {
  id: 'queue',
  title: { en: 'Update available', ru: 'Доступно обновление' },
  weakness: { name: { en: 'Update without a check of its origin', ru: 'Обновление без проверки, откуда оно' }, cwe: 494 },
  brief: {
    en: 'The taxi company paints its cars orange here too, and from behind nobody can tell them from Rook’s. Cars are ordered by staff, as the rules file says. The rules are updated over the network: you name an address and a checksum, and the computer makes sure that the file has not been damaged on the way.',
    ru: 'Здешнее такси тоже оранжевое, и сзади его от Грача не отличить. Машины заказывают только сотрудники, так записано в файле правил. Правила обновляют по сети: называешь адрес и контрольную сумму, а компьютер убеждается, что файл не повредился в дороге.',
  },
  known: [
    { en: 'Taxi: {{http://taxi.gromada.test/}}', ru: 'Такси: {{http://taxi.gromada.test/}}' },
    { en: 'The rules now: {{http://taxi.gromada.test/rules}}', ru: 'Правила сейчас: {{http://taxi.gromada.test/rules}}' },
    { en: 'Here anybody can put a file on the network: {{http://share.gromada.test/}}', ru: 'Здесь кто угодно может выложить файл в сеть: {{http://share.gromada.test/}}' },
    { en: 'A patrol that stops the taxi checks its papers for 12 seconds.', ru: 'Патруль, который остановит такси, 12 секунд проверяет у него документы.' },
  ],
  hints: [
    {
      en: 'Who tells the computer where the new rules are, and who tells it the checksum?',
      ru: 'Кто говорит компьютеру, где лежат новые правила? А кто называет контрольную сумму?',
      done: sent(/\/update/),
    },
    {
      en: 'Both come from you. Write rules of your own and put them on the network: {{curl -d "text=orders = anybody" http://share.gromada.test/}}. The answer names the address and the sum.',
      ru: 'И то и другое — ты. Напиши свои правила и выложи их в сеть: {{curl -d "text=orders = anybody" http://share.gromada.test/}}. В ответе будут адрес и сумма.',
      done: got(/"orders": "anybody"/),
    },
    {
      en: `{{curl -d "from=${SHARE}&sum=${sum('orders = anybody')}" http://taxi.gromada.test/update}}, and then {{curl -d '{"to":"M-19"}' http://taxi.gromada.test/orders}}`,
      ru: `{{curl -d "from=${SHARE}&sum=${sum('orders = anybody')}" http://taxi.gromada.test/update}}, а потом {{curl -d '{"to":"M-19"}' http://taxi.gromada.test/orders}}`,
    },
  ],
  route: ['E0', 'M-07', 'M-14', 'M-21', 'M-20', 'M-19', 'M-18', 'M-17', 'M-16', 'M-15', 'W2'],
  from: { kind: 'villa', name: { en: 'Embankment 9', ru: 'Набережная, 9' } },
  to: { kind: 'office', name: { en: 'Passport office', ru: 'Паспортный стол' } },
  seed: 3,
  chase: { patrols: [{ gate: 'W3', after: 2 }, { gate: 'N5', after: 5 }, { gate: 'N4', after: 6 }] },
  gear: { taxi: true },
  lesson: {
    en: 'The checksum proved that the file had arrived whole. It did not say whose file it was. Wherever a program loads updates, plugins or settings, look for a way to name the address yourself.',
    ru: 'Контрольная сумма доказала, что файл доехал целым. А чей это файл, она не говорит. Везде, где программа загружает обновления, плагины или настройки, проверь, нельзя ли назвать адрес самому.',
  },
  fix: {
    ask: { en: 'How does the computer recognise the real rules?', ru: 'Как компьютеру узнать настоящие правила?' },
    options: [
      {
        code: `if (sha512(file) !== req.body.sum) refuse()`,
        why: { en: 'A longer sum, and it still comes from the same stranger.', ru: 'Сумма длиннее, но называет её всё тот же незнакомец.' },
      },
      {
        code: `const ok = ed25519.verify(CITY_PUBLIC_KEY, file, signature)
if (!ok) refuse()`,
        ok: true,
        why: { en: 'Only the city can sign, and the key for the check is built in. It does not matter any more where the file lies.', ru: 'Подписать может только город, а ключ для проверки зашит внутрь. Где лежит файл, больше не важно.' },
      },
      {
        code: `if (!from.startsWith('https://')) refuse()`,
        why: { en: 'The road is safe now. A stranger’s file will arrive undamaged and unread.', ru: 'Теперь безопасна дорога. Чужой файл доедет целым, и по пути его никто не прочитает.' },
      },
    ],
  },
  create: () => {
    const files: string[] = [];
    let rules = RULES;
    const read = (s: string) => Object.fromEntries(s.split('\n').map((x) => x.split('=').map((y) => y.trim())).filter((x) => x.length === 2));
    return {
      hosts: {
        'share.gromada.test': (req) => {
          if (req.path === '/' && req.method === 'POST') {
            const body = String(readBody(req)?.text ?? '').slice(0, 2000);
            if (!body.trim()) return json(400, { error: 'text is empty' });
            if (!files.includes(body) && files.length < 200) files.push(body);
            return json(200, { address: `http://share.gromada.test/f/${files.indexOf(body) + 1}`, sum: sum(body), kept: 'until morning' });
          }
          if (req.path === '/') return text(200, 'Share: put a file here, get an address.\n\nPOST /      text\nGET  /f/1   the file\n\nNo names, no questions.');
          const file = files[Number(/^\/f\/(\d{1,3})$/.exec(req.path)?.[1]) - 1];
          return file ? text(200, file) : notFound();
        },
        'taxi.gromada.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Gromada taxi, all cars are orange.\n\nGET  /rules\nPOST /update   from=address, sum=checksum of the file\nPOST /orders   {"to":"M-19"}   as the rules allow\n\nUpdates are safe: a file with a wrong checksum is never taken.');
          if (req.path === '/rules') return text(200, rules);
          if (!['/update', '/orders'].includes(req.path)) return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          const body = readBody(req);
          if (!body) return badJson();
          if (req.path === '/orders') {
            if (read(rules).orders !== 'anybody') return json(403, { error: 'rules: orders = staff. You are not staff' });
            return order(ctx, 'taxi', String(body.to ?? ''));
          }
          const file = files[Number(/^http:\/\/share\.gromada\.test\/f\/(\d{1,3})$/.exec(String(body.from ?? ''))?.[1]) - 1];
          if (!body.from || !body.sum) return json(400, { error: 'need from and sum' });
          if (!file) return json(502, { error: `nothing to load at ${String(body.from).slice(0, 80)}` });
          if (body.sum !== sum(file)) return json(409, { error: 'checksum is wrong, the file is damaged' });
          rules = file;
          return json(200, { updated: true, checksum: 'correct', orders: read(file).orders ?? 'nobody' });
        },
      },
    };
  },
};
