import { got } from '../steps';
import { order } from '../common';
import { json, notFound, parseForm, text } from '../../net/http';
import type { Mission } from '../types';

export const radio: Mission = {
  id: 'dispatch',
  title: { en: 'All units', ru: 'Всем постам' },
  weakness: { name: { en: 'The same parameter twice', ru: 'Один параметр дважды' }, cwe: 235 },
  brief: {
    en: 'A jeweller’s in the old town, a car at the door and two patrols on the way. They drive where the dispatcher tells them, and the dispatcher writes down whatever comes in as a report. Citizens may report too, only nobody reads those.',
    ru: 'Ювелирный в старом городе, машина у дверей и два патруля в пути. Едут они туда, куда скажет диспетчер, а диспетчер записывает всё, что приходит рапортом. Горожане тоже могут писать, просто их никто не читает.',
  },
  known: [
    { en: 'Reports: {{http://radio.zaton.test/}}', ru: 'Рапорты: {{http://radio.zaton.test/}}' },
    { en: 'Yours: {{curl -d "unit=citizen&at=M-05" http://radio.zaton.test/report}}', ru: 'Твой: {{curl -d "unit=citizen&at=M-05" http://radio.zaton.test/report}}' },
    {
      en: 'Patrols believe a report for 14 seconds and then need 10 before they fall for the next. Send them far from the road ahead of you.',
      ru: 'Рапорту патрули верят 14 секунд, а на следующий поведутся не раньше чем через 10. Отправляй их подальше от дороги впереди.',
    },
  ],
  hints: [
    {
      en: 'Two programs read your report: the gate decides whether you may use that name, the radio room writes it down. Try the name of a real unit first and see who refuses.',
      ru: 'Твой рапорт читают две программы: проходная решает, можно ли тебе так называться, а радиорубка записывает. Попробуй назваться настоящим экипажем и посмотри, кто откажет.',
      done: got(/you may not report as/),
    },
    {
      en: 'What if there are two names in one report? The gate looks at the first {{unit}}, but which one does the radio room keep?',
      ru: 'А если в одном рапорте два имени? Проходная смотрит на первый {{unit}}, а какой оставит себе радиорубка?',
    },
    {
      en: '{{curl -d "unit=citizen&unit=car-12&at=M-05" http://radio.zaton.test/report}}',
      ru: '{{curl -d "unit=citizen&unit=car-12&at=M-05" http://radio.zaton.test/report}}',
    },
  ],
  route: ['N0', 'M-01', 'M-02', 'M-08', 'M-14', 'M-20', 'M-21', 'M-27', 'M-28', 'S3'],
  from: { kind: 'market', name: { en: 'Jeweller', ru: 'Ювелирный' } },
  to: { kind: 'garage', name: { en: 'Tyre shop', ru: 'Шиномонтаж' } },
  seed: 112,
  chase: { patrols: [{ gate: 'S1', after: 3 }, { gate: 'S5', after: 7 }] },
  gear: { radio: true },
  lesson: {
    en: 'The standard does not say what two parameters with one name mean. Some programs take the first, some the last, some join them. Where one program checks and another acts, send the parameter twice and watch who takes which.',
    ru: 'Стандарт не говорит, что значат два параметра с одним именем. Одни программы берут первый, другие последний, третьи склеивают. Если одна программа проверяет, а другая исполняет, пошли параметр дважды и посмотри, кто какой возьмёт.',
  },
  fix: {
    ask: { en: 'How do the gate and the radio room agree?', ru: 'Как проходной и радиорубке договориться?' },
    options: [
      {
        code: `// gate
if (count(body, 'unit') > 2) return badRequest()`,
        why: { en: 'The attack needs exactly two.', ru: 'Атаке нужно ровно два.' },
      },
      {
        code: `// gate
const report = parseStrict(body) // a repeated name is an error
if (!mayUse(user, report.unit)) return forbidden()
return radioRoom.send(report)    // the parsed object, not the text`,
        ok: true,
        why: {
          en: 'It is read once, and what was checked is what goes on. There is nothing left to disagree about.',
          ru: 'Разбирают один раз, и дальше уходит именно то, что проверили. Спорить больше не о чем.',
        },
      },
      {
        code: `// radio room: take the first one, like the gate
const unit = getAll(body, 'unit')[0]`,
        why: {
          en: 'Works until one of the two is updated. And unit[]=, UNIT= or %75nit= may be read differently again.',
          ru: 'Работает, пока одну из программ не обновят. А unit[]=, UNIT= или %75nit= снова могут прочитать по-разному.',
        },
      },
    ],
  },
  create: () => ({
    hosts: {
      'radio.zaton.test': (req, ctx) => {
        if (req.path === '/') {
          return text(200, 'Radio room of Zaton.\nOn air tonight: car-07, car-12.\nPOST /report   unit, at\nReports from "citizen" go to the archive.');
        }
        if (req.path !== '/report') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST unit=...&at=M-05' });
        // The gate stops at the first match.
        const first = /(?:^|&)unit=([^&]*)/.exec(req.body)?.[1] ?? '';
        if (first !== 'citizen') return json(403, { gate: `you may not report as "${first}", only as citizen` });
        // The radio room reads the whole form, and the last value stays.
        const { unit, at = '' } = parseForm(req.body);
        if (!/^car-(07|12)$/.test(unit)) return json(200, { room: `thank you, ${unit}`, filed: 'archive' });
        return order(ctx, 'radio', at);
      },
    },
  }),
};
