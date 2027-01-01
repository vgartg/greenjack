import { isAxis } from '../common';
import { got, sent } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

const LOG = ['SAY Happy birthday, Lyuda from the ninth floor', 'GREEN M-20 no such light', 'GREEN M-13 NS', 'SAY Traffic on the ring, as always', 'GREEN M-06 EW'];

export const greeting: Mission = {
  id: 'greeting',
  title: { en: 'Greetings on the air', ru: 'Передаю привет' },
  weakness: { name: { en: 'Line break injection (CRLF)', ru: 'Внедрение перевода строки (CRLF)' }, cwe: 93 },
  brief: {
    en: 'City radio reads out greetings from listeners. They go to the studio by a wire on which every line is an order. The traffic hall sends its own orders by the same wire, because there was only one.',
    ru: 'Городское радио читает приветы от слушателей. В студию они идут по проводу, где каждая строка — приказ. Зал управления движением шлёт свои приказы по нему же, потому что провод был один.',
  },
  known: [
    { en: 'The greetings page: {{http://radio.gromada.test/}}', ru: 'Страница приветов: {{http://radio.gromada.test/}}' },
    { en: 'A greeting: {{curl -d "text=Hello, mum" http://radio.gromada.test/greet}}', ru: 'Привет: {{curl -d "text=Hello, mum" http://radio.gromada.test/greet}}' },
    { en: 'The streets with arrows go one way only, for patrols too.', ru: 'По улицам со стрелками ездят только в одну сторону, и патрули тоже.' },
  ],
  hints: [
    {
      en: 'The page shows what has gone along the wire in the last minute. Your greeting is not the only thing there: {{http://radio.gromada.test/wire}}',
      ru: 'Страница показывает, что прошло по проводу за последнюю минуту. Там не только приветы: {{http://radio.gromada.test/wire}}',
      done: got(/GREEN M-13 NS/),
    },
    {
      en: 'An order ends where the line ends. In a form a line break is written as {{%0A}}. What does the studio see if there is one inside a greeting?',
      ru: 'Приказ кончается там, где кончается строка. В форме перевод строки пишут как {{%0A}}. Что увидит студия, если он окажется внутри привета?',
      done: sent(/%0A|%0D|\\n/i),
    },
    {
      en: '{{curl -d "text=Hello, mum%0AGREEN M-10 NS" http://radio.gromada.test/greet}}',
      ru: '{{curl -d "text=Hello, mum%0AGREEN M-10 NS" http://radio.gromada.test/greet}}',
    },
  ],
  route: ['N2', 'M-03', 'M-10', 'M-17', 'M-24', 'M-25', 'M-26', 'M-27', 'M-34', 'S5'],
  from: { kind: 'hotel', name: { en: 'Hotel Meridian', ru: 'Гостиница «Меридиан»' } },
  to: { kind: 'office', name: { en: 'Radio house', ru: 'Радиодом' } },
  seed: 2,
  limit: 36,
  lesson: {
    en: 'You typed a line break, and behind it began a line that the page had never meant to send. Mail headers, logs, Redis and old modems all work line by line: put %0A or %0D%0A into every field that ends up there.',
    ru: 'В поле оказался перевод строки, и за ним началась строка, которую страница отправлять не собиралась. По строкам живут заголовки писем, журналы, Redis и старые модемы: пробуй %0A и %0D%0A в каждом поле, которое попадает туда.',
  },
  fix: {
    ask: { en: 'How can a greeting stay one greeting?', ru: 'Как сделать, чтобы привет оставался одним приветом?' },
    options: [
      {
        code: `text = text.replace("GREEN", "");`,
        why: { en: 'GREGREENEN turns into GREEN again after that. And the studio surely knows other words.', ru: 'После этого GREGREENEN снова превращается в GREEN. И наверняка студия знает другие слова.' },
      },
      {
        code: `if (/[\\r\\n]/.test(text)) return res.sendStatus(400);
wire.write(\`SAY \${text}\\n\`);`,
        ok: true,
        why: { en: 'What separates one order from the next may not appear inside an order.', ru: 'То, что отделяет один приказ от другого, внутри приказа встречаться не может.' },
      },
      {
        code: `if (text.length > 80) return res.sendStatus(400);`,
        why: { en: 'GREEN M-10 NS is thirteen letters long. There is room for mum as well.', ru: 'GREEN M-10 NS — тринадцать знаков. Ещё и на маму останется.' },
      },
    ],
  },
  create: () => {
    const wire = [...LOG];
    return {
      hosts: {
        'radio.gromada.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Radio Gromada, greetings on the air.\n\nPOST /greet   text, one line please\nGET  /wire    what goes to the studio right now');
          if (req.path === '/wire') return text(200, wire.slice(-8).join('\n'));
          if (req.path !== '/greet') return notFound();
          if (req.method !== 'POST') return json(405, { error: 'use POST text=...' });
          const said = String(readBody(req)?.text ?? '').slice(0, 300);
          if (!said.trim()) return json(400, { error: 'say something' });
          const out: string[] = [];
          for (const line of `SAY ${said}`.split(/\r\n|\r|\n/)) {
            if (!line.trim()) continue;
            wire.push(line);
            const [word, id, axis] = line.trim().split(/\s+/);
            if (word === 'SAY') out.push(`> ${line}`, '< on the air in a minute');
            else if (word === 'GREEN') out.push(`> ${line}`, isAxis(axis) && ctx.force(id, axis) ? `< ${id} ${axis} set` : `< ${id ?? ''} no such light`);
            else out.push(`> ${line}`, '< unknown order, skipped');
          }
          return text(200, out.join('\n'));
        },
      },
    };
  },
};
