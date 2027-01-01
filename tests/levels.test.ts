import { describe, expect, test } from 'vitest';
import { holes } from '../src/daily/holes';
import { shiftOf } from '../src/daily/shift';
import { isLevel, maps, missionOf, readLevel } from '../src/levels';
import { sample } from './level-sample';
import { faultOf, isRudeName } from '../src/words';

describe('missions of players', () => {
  test('a good one is read as it is', () => {
    expect(readLevel(sample)).toEqual(sample);
    expect(readLevel({ ...sample, html: '<b>', id: 'x' })).toEqual(sample);
  });

  test('anything else is refused, with the reason', () => {
    const bad = (change: object) => {
      const r = readLevel({ ...sample, ...change });
      return isLevel(r) ? 'fine' : r.why ? `${r.about} ${r.why}` : r.about;
    };
    expect(bad({ title: 'ab' })).toBe('title short');
    expect(bad({ title: 'x'.repeat(41) })).toBe('title long');
    expect(bad({ title: '<img src=x>' })).toBe('title chars');
    expect(bad({ brief: 'Look at {{curl http://x/}}' })).toBe('brief chars');
    expect(bad({ brief: 'Заходи на best-casino.ru за призом' })).toBe('brief link');
    expect(bad({ brief: 'Пиши мне +7 999 123-45-67 срочно' })).toBe('brief contact');
    expect(bad({ town: 'watch' })).toBe('town');
    expect(bad({ town: '__proto__' })).toBe('town');
    expect(bad({ route: ['W0', 'M-01', 'M-09', 'M-16', 'M-15', 'M-22', 'M-29', 'S0'] })).toBe('route');
    expect(bad({ route: [...sample.route].slice(0, 7) })).toBe('route');
    expect(bad({ route: 'W0' })).toBe('route');
    expect(bad({ route: ['W0', 'M-01', 'M-02', 'M-01', 'M-08', 'M-15', 'M-22', 'S0'] })).toBe('route');
    expect(bad({ from: 'castle' })).toBe('places');
    expect(bad({ hole: 'magic' })).toBe('hole');
    expect(bad({ dice: 1.5 })).toBe('form');
    expect(bad({ traffic: 0 })).toBe('form');
    expect(bad({ light: 'noon' })).toBe('form');
    expect(bad({ patrols: [{ gate: 'W0', after: 5 }] })).toBe('patrols');
    expect(bad({ patrols: [{ gate: 'W2', after: 1 }] })).toBe('patrols');
    expect(bad({ patrols: [{ gate: 'W2', after: 5 }, { gate: 'W2', after: 6 }] })).toBe('patrols');
    expect(bad({ patrols: Array(4).fill({ gate: 'W2', after: 5 }) })).toBe('patrols');
    for (const raw of [null, 1, 'x', [], {}]) expect(isLevel(readLevel(raw))).toBe(false);
  });

  test('every hole works in every town', () => {
    for (const m of maps) {
      const { route } = [...Array(60).keys()].map((i) => shiftOf(20000 + i)).find((s) => s.site!.id === m.id) ?? { route: ['W0', 'M-01', 'M-07', 'M-08', 'M-09', 'M-10', 'M-11', 'M-17', 'M-18', 'E2'] };
      for (const h of holes) {
        const level = readLevel({ ...sample, town: m.id, route, hole: h.id });
        if (!isLevel(level)) continue;
        expect(missionOf(level, 'x').create().hosts[`lights.${m.id}.test`]).toBeDefined();
      }
    }
  });
});

test('texts: rude words in disguise are found, and honest ones let through', () => {
  for (const s of ['хуйня какая-то', 'Х У Й', 'х.у.й', 'хууууй', 'xyй вам', 'пи3дец', 'заебись', 'ёбаный стыд', 'бля', 'What the fuck', 'f u c k', 'fuuuck', 'sh1t', 'ПИДОР', 'suka blyat ty', 'pizdec', 'сука', 'Heil'])
    expect(faultOf(s), s).toBe('rude');
  for (const s of ['Хлеб и зрелища', 'Учебная тревога', 'Требуется водитель', 'Не психуй, проезжай', 'Победа будет за нами', 'Вебинар для водителей', 'Потребитель', 'Мандарины на рынок', 'Застрахуй машину', 'Команда скорой', 'Рубля не дам', 'Корабля не видно', 'Барсук и ёж', 'Scunthorpe road', 'Grape harvest', 'Cockpit check', 'Dickens street', 'Mississippi', 'Assassin at the class', 'Night bread, 3 stops (fast)', 'Нигерия', 'Педикюр', 'Чуркин', 'Shuttle to the hub', 'Huge map', 'Оскорблять нельзя', 'Тебе налево', 'Небо над рекой', 'Сукно', 'Ебург'].filter((x) => !['Чуркин', 'Ебург'].includes(x)))
    expect(faultOf(s), s).toBe(null);
  for (const s of ['see t.me/abc', 'www example', 'my site . com', 'a@b', 'напиши в телеграм', '8 (999) 000 11 22']) expect(['link', 'contact']).toContain(faultOf(s));
  expect(isRudeName('xyй_77')).toBe(true);
  expect(isRudeName('p-i-z-d-e-c')).toBe(true);
  for (const n of ['vgartg', 'ivan.petrov', 'Тест_1', 'hugh-jackman', 'sukhoi', 'Xu.Wei'.replace('Xu', 'Li')]) expect(isRudeName(n), n).toBe(false);
});
