import { got, sent } from '../steps';
import { badJson, isAxis } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const baggage: Mission = {
  id: 'baggage',
  title: { en: 'What is in the bag', ru: 'Что в мешке' },
  weakness: { name: { en: 'Unsafe deserialization', ru: 'Небезопасная десериализация' }, cwe: 502 },
  brief: {
    en: 'Drivers save a trip to a file and load it again tomorrow. In the file the program has written down which of its own things lies inside, so that it can build it again exactly as it was. It builds whatever the file says.',
    ru: 'Водители сохраняют поездку в файл, а завтра загружают обратно. В файле программа записала, какая из её собственных вещей лежит внутри, чтобы потом собрать её точно такой же. И собирает всё, что в файле сказано.',
  },
  known: [
    { en: 'Save a trip: {{http://trips.polyn.test/save?from=bazaar&to=station}}', ru: 'Сохранить поездку: {{http://trips.polyn.test/save?from=bazaar&to=station}}' },
    { en: 'Load it: POST {{http://trips.polyn.test/load}} with that JSON', ru: 'Загрузить: POST {{http://trips.polyn.test/load}} с этим JSON' },
    { en: 'For programmers: {{http://trips.polyn.test/docs}}', ru: 'Для программистов: {{http://trips.polyn.test/docs}}' },
  ],
  hints: [
    {
      en: 'Save a trip and look at the first field, {{@type}}. Then load it with a name that does not exist: {{curl -d \'{"@type":"polyn.Camel"}\' http://trips.polyn.test/load}}',
      ru: 'Сохрани поездку и посмотри на первое поле, {{@type}}. Потом загрузи её с именем, которого нет: {{curl -d \'{"@type":"polyn.Camel"}\' http://trips.polyn.test/load}}',
      done: got(/ClassNotFound/),
    },
    {
      en: 'The program looks the name up among all its classes, not only trips. The docs list them. Which one does something as soon as it is made? {{http://trips.polyn.test/docs}}',
      ru: 'Программа ищет имя среди всех своих классов, а не только среди поездок. Список есть в документации. Какой из них что-то делает сразу, как только появится? {{http://trips.polyn.test/docs}}',
      done: (a) => sent(/polyn\.SignalJob/)(a),
    },
    {
      en: '{{curl -d \'{"@type":"polyn.SignalJob","signal":"M-30","phase":"NS"}\' http://trips.polyn.test/load}}',
      ru: '{{curl -d \'{"@type":"polyn.SignalJob","signal":"M-30","phase":"NS"}\' http://trips.polyn.test/load}}',
    },
  ],
  route: ['S5', 'M-30', 'M-29', 'M-23', 'M-17', 'M-18', 'M-12', 'M-06', 'N5'],
  from: { kind: 'garage', name: { en: 'Lorry park', ru: 'Стоянка фур' } },
  to: { kind: 'warehouse', name: { en: 'Customs shed', ru: 'Таможенный склад' } },
  seed: 2,
  lesson: {
    en: 'The data decided which class is built, so the visitor picked one that acts on its own. Signs of this: @type or $type in JSON, O:4: in PHP, rO0AB in Java, gASV in Python, usually in cookies, hidden fields and saved files.',
    ru: 'Какой класс собирать, решали сами данные, и гость выбрал тот, что действует сам. Признаки: @type или $type в JSON, O:4: в PHP, rO0AB в Java, gASV в Python. Чаще всего это cookie, скрытые поля и сохранённые файлы.',
  },
  fix: {
    ask: { en: 'How should a trip be loaded?', ru: 'Как загружать поездку?' },
    options: [
      {
        code: `if (type.contains("SignalJob")) throw new Refused();
return mapper.readValue(json, Class.forName(type));`,
        why: {
          en: 'One class is off the table, hundreds of others from all the libraries are still on it.',
          ru: 'Один класс убрали, а сотни других, из всех библиотек, остались.',
        },
      },
      {
        code: `record Trip(String from, String to) {}
Trip trip = mapper.readValue(json, Trip.class);   // no @type
check(trip);`,
        ok: true,
        why: {
          en: 'The program says itself what it expects, and the file can only fill in two words. There is nothing in it to choose.',
          ru: 'Программа сама говорит, чего ждёт, а файл может лишь вписать два слова. Выбирать в нём больше нечего.',
        },
      },
      {
        code: `String json = base64Decode(file);   // nobody can read it now`,
        why: { en: 'Base64 is an alphabet, not a lock. It is turned back by one command.', ru: 'Base64 — это алфавит, а не замок. Обратно его превращает одна команда.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'trips.polyn.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Trips.\nGET  /save?from=...&to=...\nPOST /load  a saved trip\nGET  /docs');
        if (req.path === '/docs')
          return text(200, 'package polyn\n\nTrip       from, to         a trip of a driver\nNote       text             a line for the log\nSignalJob  signal, phase    sets a light when it is created, for the night timetable\n\nObjects are saved with their class in @type and restored by it.');
        if (req.path === '/save') return json(200, { '@type': 'polyn.Trip', from: req.query.from ?? '', to: req.query.to ?? '' });
        if (req.path !== '/load') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST' });
        const body = readBody(req);
        if (!body) return badJson();
        const type = String(body['@type'] ?? '');
        if (!type) return json(400, { error: 'no @type: what is this?' });
        if (type === 'polyn.Trip') return text(200, `Restored polyn.Trip: from ${String(body.from ?? '')} to ${String(body.to ?? '')}. Have a good trip!`);
        if (type === 'polyn.Note') return text(200, 'Restored polyn.Note, but this is not a trip.');
        if (type !== 'polyn.SignalJob') return text(500, `ClassNotFoundException: ${type.slice(0, 80)}\n  at polyn.Loader.restore(Loader.java:31)\n  at java.lang.Class.forName`);
        const { signal, phase } = body;
        if (!isAxis(phase) || !ctx.force(String(signal ?? ''), phase)) return text(500, `SignalJob: cannot set ${String(signal ?? '(empty)')} ${String(phase ?? '')}`);
        return text(200, `Restored polyn.SignalJob: ${signal} is ${phase} now. But this is not a trip.`);
      },
    },
  }),
};
