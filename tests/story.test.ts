import { expect, test } from 'vitest';
import { cities, missions } from '../src/cities';
import { chapters, storyOf } from '../src/story';
import { cast } from '../src/story/cast';
import { newsOf, numberOfIssue, press } from '../src/press';
import { papers } from '../src/press/papers';

test('every mission has its story, and no story is without a mission', () => {
  expect(Object.keys(chapters).sort()).toEqual(cities.map((c) => c.id).sort());
  for (const c of cities) expect(Object.keys(chapters[c.id].missions).sort(), c.id).toEqual(c.missions.map((m) => m.id).sort());
});

test('both languages everywhere, and no two headlines alike', () => {
  const heads = new Set<string>();
  const all = [
    ...Object.values(chapters).flatMap((c) => [c.paper, c.intro, ...c.idle]),
    ...Object.values(papers).flatMap((p) => [p.motto, p.price, p.office, ...p.by, ...p.weather, ...p.ads]),
    ...missions.flatMap((m) => {
      const { say, home, talk } = storyOf(m)!;
      const { head, deck, text, caption } = newsOf(m)!;
      heads.add(head.en).add(head.ru);
      return [say, home, head, deck, text, caption, talk];
    }),
  ];
  for (const x of all) {
    expect(x.ru, x.ru).toMatch(/[а-яё]/i);
    expect(x.en, x.en).not.toMatch(/[а-яё]/i);
  }
  expect(heads.size).toBe(missions.length * 2);
});

test('everybody in the cast rides at least once, and the Client never twice in the same mask', () => {
  const rides = missions.map((m) => storyOf(m)!.who);
  expect(new Set(rides)).toEqual(new Set(Object.keys(cast)));
  const masked = rides.filter((id) => 'mask' in cast[id].look && cast[id].look.mask);
  expect(new Set(masked).size).toBe(masked.length);
  expect(masked.length).toBeGreaterThanOrEqual(7);
});

test('every mission is in the paper of its town, on a day after the last one', () => {
  expect(Object.keys(press).sort()).toEqual(cities.map((c) => c.id).sort());
  for (const c of cities) {
    expect(Object.keys(press[c.id]).sort(), c.id).toEqual(c.missions.map((m) => m.id).sort());
    const numbers = c.missions.map(numberOfIssue);
    expect(numbers[0], c.id).toBe(papers[c.id].first);
    for (let i = 1; i < numbers.length; i++) expect(numbers[i], c.missions[i].id).toBeGreaterThan(numbers[i - 1]);
  }
});

test('an article is as long as an article, and both languages have the same paragraphs', () => {
  for (const m of missions) {
    const { text, deck, head } = newsOf(m)!;
    expect(text.en.split('¶').length, m.id).toBe(3);
    expect(text.ru.split('¶').length, m.id).toBe(3);
    expect(text.en.split(/\s+/).length, m.id).toBeGreaterThan(60);
    for (const x of [head.en, head.ru, deck.en, deck.ru]) expect(x, m.id).not.toMatch(/\.$/);
  }
});
