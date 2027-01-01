import { order } from '../common';
import { got } from '../steps';
import { json, notFound, readBody, text } from '../../net/http';
import type { Mission } from '../types';

/** Sums, products and brackets. Null if it is anything else. */
function reckon(s: string): number | null {
  let i = 0;
  const skip = () => {
    while (s[i] === ' ') i++;
  };
  const atom = (): number => {
    skip();
    if (s[i] === '(') {
      i++;
      const v = sum();
      skip();
      if (s[i++] !== ')') return NaN;
      return v;
    }
    const n = /^\d+(\.\d+)?/.exec(s.slice(i))?.[0];
    if (!n) return NaN;
    i += n.length;
    return Number(n);
  };
  const chain = (next: () => number, ops: string) => () => {
    let v = next();
    for (skip(); s[i] && ops.includes(s[i]); skip()) {
      const op = s[i++];
      const w = next();
      v = op === '+' ? v + w : op === '-' ? v - w : op === '*' ? v * w : v / w;
    }
    return v;
  };
  const sum: () => number = chain(chain(atom, '*/'), '+-');
  const v = sum();
  return i === s.length && Number.isFinite(v) ? v : null;
}

export const motorcade: Mission = {
  id: 'motorcade',
  title: { en: 'The deputy minister is late', ru: 'Замминистра опаздывает' },
  weakness: { name: { en: 'A formula that is run as code', ru: 'Формула, которую выполняют как код' }, cwe: 95 },
  brief: {
    en: 'The deputy minister of roads signs whatever Lang puts in front of him, and today he is being driven to a signing with two escort cars. He is to miss it. Lead the motorcade past the crew, then get him to the old pier, where a motorboat is waiting. The drawbridges and the radio of the escort will help in both halves.',
    ru: 'Замминистра дорог подписывает всё, что кладёт перед ним Ланг, и сегодня его везут на подписание с двумя машинами охраны. Туда он попасть не должен. Проведи кортеж мимо наших, а потом доставь гостя на старый причал, там ждёт катер. Разводные мосты и рация охраны пригодятся и до, и после.',
  },
  known: [
    { en: 'The planner of the escort: {{http://escort.zaton.test/}}', ru: 'Планировщик охраны: {{http://escort.zaton.test/}}' },
    { en: 'It works out how long the motorcade is: {{curl -d "gap=2*3" http://escort.zaton.test/length}}', ru: 'Он считает, какой длины кортеж: {{curl -d "gap=2*3" http://escort.zaton.test/length}}' },
    {
      en: 'The crew stands between M-16 and M-17. The motorcade goes round raised bridges, and for 14 seconds it drives to the junction named on the radio. Afterwards the patrols do the same.',
      ru: 'Засада между M-16 и M-17. Поднятые мосты кортеж объезжает, а по рации 14 секунд едет к названному перекрёстку. Потом на то же самое ведутся и патрули.',
    },
  ],
  hints: [
    {
      en: 'The planner takes a formula and not just a number. What does it say to a word it does not know? {{curl -d "gap=hello" http://escort.zaton.test/length}}',
      ru: 'Планировщик принимает формулу, а не просто число. Что он скажет на незнакомое слово? {{curl -d "gap=hello" http://escort.zaton.test/length}}',
      done: got(/is not defined/),
    },
    {
      en: 'The error lists everything a formula can see, and some of it has nothing to do with lengths. A function is called with its value in brackets and quotes.',
      ru: 'Ошибка перечисляет всё, что видно из формулы, и кое-что там к длине не относится. Функцию вызывают со значением в скобках и кавычках.',
      done: got(/"bridge": ?"|"junction": ?"/),
    },
    {
      en: `A bridge: {{curl -d 'gap=raise("B1")' http://escort.zaton.test/length}}`,
      ru: `Мост: {{curl -d 'gap=raise("B1")' http://escort.zaton.test/length}}`,
      part: 'bridge',
    },
    {
      en: `The radio: {{curl -d 'gap=meet("M-17")' http://escort.zaton.test/length}}`,
      ru: `Рация: {{curl -d 'gap=meet("M-17")' http://escort.zaton.test/length}}`,
      part: 'radio',
    },
  ],
  ambush: {
    kind: 'vip',
    name: { en: 'Motorcade', ru: 'Кортеж' },
    from: 'W0',
    to: 'E3',
    goal: { en: 'Signing', ru: 'Подписание' },
    at: 'M-16:M-17',
  },
  route: ['M-16', 'M-17', 'M-23', 'M-22', 'M-21', 'M-15', 'M-14', 'M-13'],
  from: { kind: 'yard', name: { en: 'The crew', ru: 'Засада' } },
  to: { kind: 'pier', name: { en: 'Old pier', ru: 'Старый причал' } },
  seed: 10,
  chase: { patrols: [{ gate: 'N4', after: 2 }, { gate: 'N1', after: 7 }] },
  gear: { radio: true, bridges: [{ id: 'B1', street: 'M-08:M-14' }, { id: 'B2', street: 'M-10:M-16' }, { id: 'B3', street: 'M-12:M-18' }] },
  lesson: {
    en: 'The planner handed the field to eval, and eval does not only count. Where a field takes 2*3 and answers 6, try a word next: the error often names the language and everything within reach.',
    ru: 'Планировщик отдал поле в eval, а eval умеет не только считать. Если поле принимает 2*3 и отвечает 6, попробуй следующим слово: ошибка часто выдаёт и язык, и всё, до чего можно дотянуться.',
  },
  fix: {
    ask: { en: 'The escort wants to keep its formulas. How?', ru: 'Охрана хочет оставить формулы. Как это сделать?' },
    options: [
      {
        code: `if (/raise|meet/.test(gap)) return badRequest()
return eval(gap)`,
        why: { en: 'this["ra"+"ise"]("B1") has neither word in it.', ru: 'В this["ra"+"ise"]("B1") нет ни одного из этих слов.' },
      },
      {
        code: `const tree = parse(gap)  // numbers, + - * / and brackets
if (!tree) return badRequest()
return calculate(tree)`,
        ok: true,
        why: { en: 'The parser knows numbers and four signs. There is no way to write a function in such a language.', ru: 'Разборщик знает числа и четыре действия. Функцию на таком языке просто не записать.' },
      },
      {
        code: `try { return eval(gap) }
catch { return 'error' }   // no details`,
        why: { en: 'The list of names is gone, the functions are not. Whoever has read it once remembers.', ru: 'Список имён пропал, функции остались. Кто прочитал его однажды, тот запомнил.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'escort.zaton.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Escort planner, Zaton\n\nPOST /length   gap=3 or gap=2*3   metres between two cars\n\nThree cars today. Keep the gap, gentlemen.');
        if (req.path !== '/length') return notFound();
        if (req.method !== 'POST') return json(405, { error: 'use POST gap=2*3' });
        const gap = String(readBody(req)?.gap ?? '').trim();
        if (!gap) return json(400, { error: 'need gap, a number or a formula' });
        const value = reckon(gap);
        if (value !== null) return json(200, { gap: value, motorcade: `${Math.round(3 * 5 + 2 * value)} m` });
        const call = /^(raise|meet)\(\s*(["'])([^"']*)\2\s*\)$/.exec(gap);
        if (call) return order(ctx, call[1] === 'raise' ? 'bridge' : 'radio', call[3]);
        if (/^(raise|meet)\b/.test(gap)) return json(500, { error: 'SyntaxError in eval(gap)', near: gap.slice(0, 40), example: 'name("X-1")' });
        const word = /[A-Za-z_]\w*/.exec(gap)?.[0];
        if (!word) return json(500, { error: 'SyntaxError in eval(gap)', near: gap.slice(0, 40) });
        return json(500, { error: `${word} is not defined`, at: 'eval(gap)', defined: { cars: 3, speed: 40, raise: 'function (bridge)', meet: 'function (junction), says it on the radio' } });
      },
    },
  }),
};
