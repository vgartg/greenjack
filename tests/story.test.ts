import { expect, test } from 'vitest';
import { cities, missions } from '../src/cities';
import { chapters, storyOf } from '../src/story';

test('every mission has its story, and no story is without a mission', () => {
  expect(Object.keys(chapters).sort()).toEqual(cities.map((c) => c.id).sort());
  for (const c of cities) expect(Object.keys(chapters[c.id].missions).sort(), c.id).toEqual(c.missions.map((m) => m.id).sort());
});

test('both languages everywhere, and no two headlines alike', () => {
  const heads = new Set<string>();
  const all = [
    ...Object.values(chapters).flatMap((c) => [c.paper, c.intro, ...c.idle]),
    ...missions.flatMap((m) => {
      const { say, home, head, news, caption, talk } = storyOf(m)!;
      heads.add(head.en).add(head.ru);
      return [say, home, head, news, caption, talk];
    }),
  ];
  for (const x of all) {
    expect(x.ru, x.ru).toMatch(/[а-яё]/i);
    expect(x.en, x.en).not.toMatch(/[а-яё]/i);
  }
  expect(heads.size).toBe(missions.length * 2);
});
