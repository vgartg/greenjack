import { got, sent } from '../steps';
import { order } from '../common';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

export const posts: Mission = {
  id: 'posts',
  title: { en: 'The guard says no', ru: 'Охранник против' },
  weakness: { name: { en: 'A refusal nobody remembers', ru: 'Отказ, который никто не запомнил' }, cwe: 841 },
  brief: {
    en: 'The streets for people on foot are shut with steel posts. They go down for ten seconds if a visit is allowed, and the guard allows none tonight. For a patrol the posts are a wall: let the car through, bring them up behind it, and the way round is long.',
    ru: 'Пешеходные улицы перекрыты стальными столбиками. Их опускают на десять секунд, если визит разрешён, а охранник сегодня не разрешает никому. Для патруля столбики — стена: пропусти машину, подними их за ней, и объезжать придётся долго.',
  },
  known: [
    { en: 'The office of the old town: {{http://old.yasen.test/}}', ru: 'Контора старого города: {{http://old.yasen.test/}}' },
    { en: 'Ask for a visit: {{curl -d "who=florist" http://old.yasen.test/visits}}', ru: 'Попросить о визите: {{curl -d "who=florist" http://old.yasen.test/visits}}' },
    { en: 'A second press on the key brings the posts up early.', ru: 'Второе нажатие на кнопку поднимает столбики раньше срока.' },
  ],
  hints: [
    {
      en: 'A visit has three steps. Make one and ask the guard, then look at what the office says about the visit.',
      ru: 'У визита три шага. Заведи его, спроси охранника, а потом посмотри, что контора говорит об этом визите.',
      done: got(/the guard says no/),
    },
    {
      en: 'The guard has refused, and the visit is still there with its number. Who asks the guard again when the third step comes?',
      ru: 'Охранник отказал, а визит с номером никуда не делся. Кто переспросит охранника, когда дойдёт до третьего шага?',
      done: sent(/\/visits\/\d+\/lower/),
    },
    {
      en: 'Make a visit, {{curl -d "who=florist" http://old.yasen.test/visits}}, and go straight to the last step: {{curl -d "post=K1" http://old.yasen.test/visits/1/lower}}',
      ru: 'Заведи визит, {{curl -d "who=florist" http://old.yasen.test/visits}}, и иди сразу к последнему шагу: {{curl -d "post=K1" http://old.yasen.test/visits/1/lower}}',
    },
  ],
  route: ['W1', 'M-07', 'M-08', 'M-09', 'M-15', 'M-21', 'M-22', 'M-28', 'S3'],
  from: { kind: 'market', name: { en: 'Flower stall', ru: 'Цветы' } },
  to: { kind: 'hotel', name: { en: 'Old hotel', ru: 'Старая гостиница' } },
  seed: 1,
  chase: { patrols: [{ gate: 'W0', after: 3 }, { gate: 'N0', after: 6 }] },
  gear: { posts: true },
  lesson: {
    en: 'The guard did say no, but only to you: nothing was written down, and the last step believed that whoever comes to it has been let through. In everything with an approval, see what happens after a refusal. Often the next address still answers.',
    ru: 'Охранник отказал, но только тебе: нигде это не записали, а последний шаг верил, что до него доходят только с разрешением. Везде, где что-то согласуют, проверяй, что будет после отказа. Часто следующий адрес всё ещё отвечает.',
  },
  fix: {
    ask: { en: 'What should the third step look at?', ru: 'На что должен смотреть третий шаг?' },
    options: [
      {
        code: `visit.delete()   // when the guard says no`,
        why: {
          en: 'Somebody who never asks the guard never hears no, and the visit stays.',
          ru: 'Кто охранника не спросит, тот и отказа не получит, а визит останется.',
        },
      },
      {
        code: `if (visit.state !== 'allowed')   // set by the guard only
  return res.sendStatus(403)
visit.state = 'used'`,
        ok: true,
        why: {
          en: 'No answer and a refusal look the same to it: the posts wait for a clear yes, and one yes is good for one visit.',
          ru: 'Молчание и отказ для него одно и то же: столбики ждут ясного «да», и одного «да» хватает на один визит.',
        },
      },
      {
        code: `id = crypto.randomUUID()   // instead of 1, 2, 3`,
        why: { en: 'It is your own visit, its number is told to you.', ru: 'Визит твой собственный, его номер тебе и так сообщат.' },
      },
    ],
  },
  create: () => {
    const visits: string[] = [];
    return {
      hosts: {
        'old.yasen.test': (req, ctx) => {
          if (req.path === '/') return text(200, 'Old town, visits by car.\n\n1. POST /visits              who\n2. POST /visits/1/guard      the guard says yes or no\n3. POST /visits/1/lower      post=K1, K2 or K3, down for 10 s\n\nEvery visit goes through the guard.');
          if (req.path === '/visits') {
            if (req.method !== 'POST') return json(405, { error: 'use POST who=...' });
            const who = String(readBody(req)?.who ?? '').slice(0, 40);
            if (!who) return json(400, { error: 'who is it?' });
            if (visits.length < 1000) visits.push(who);
            return json(200, { visit: visits.length, who, state: 'new', next: `POST /visits/${visits.length}/guard` });
          }
          const m = /^\/visits\/(\d{1,4})(?:\/(guard|lower))?$/.exec(req.path);
          if (!m) return notFound();
          const who = visits[Number(m[1]) - 1];
          if (!who) return json(404, { error: 'no such visit' });
          if (!m[2]) return json(200, { visit: Number(m[1]), who, state: 'new', steps: ['guard', 'lower'] });
          if (req.method !== 'POST') return json(405, { error: 'use POST' });
          if (m[2] === 'guard') return json(403, { visit: Number(m[1]), answer: 'the guard says no: nobody drives in the old town at night', state: 'new' });
          return order(ctx, 'post', String(readBody(req)?.post ?? ''));
        },
      },
    };
  },
};
