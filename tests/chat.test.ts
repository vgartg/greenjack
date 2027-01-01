import { expect, test } from 'vitest';
import { pack } from '../src/chat';
import { cities, missions, siteOf } from '../src/cities';
import { Game } from '../src/game';
import { Radio, type Line } from '../src/radio';
import { rng } from '../src/city/rng';
import { chapterOf, storyOf } from '../src/story';

const all = Object.entries(pack).flatMap(([topic, talks]) => talks.map((talk) => [topic, talk] as const));

test('there is enough to say for many evenings', () => {
  expect(all.length).toBeGreaterThan(900);
  expect(all.flatMap(([, talk]) => talk).length).toBeGreaterThan(1100);
  for (const c of cities) expect(pack[c.id === 'watch' ? 'watch' : c.id]?.length, c.id).toBeGreaterThan(20);
  for (const light of ['day', 'dusk', 'night']) expect(pack[light].length).toBeGreaterThan(10);
});

test('every line has both languages and the same places to fill in', () => {
  const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
  for (const [topic, talk] of all) {
    for (const { en, ru } of talk) {
      expect(en && ru, `${topic}: ${en}`).toBeTruthy();
      expect(holes(en), en).toBe(holes(ru));
      expect(ru, ru).toMatch(/[а-яё]/i);
      expect(en, en).not.toMatch(/[а-яё]/i);
      expect(ru.length, ru).toBeLessThan(150);
    }
  }
});

test('nothing is there twice', () => {
  for (const lang of ['en', 'ru'] as const) {
    const first = all.map(([, talk]) => talk.map((x) => x[lang]).join(' ')).filter((x) => x.length > 24);
    expect(first.filter((x, i) => first.indexOf(x) !== i)).toEqual([]);
  }
});

test('an idle town talks for a quarter of an hour without repeating itself', () => {
  const mission = missions.find((m) => m.id === 'day-shift')!;
  const game = new Game(mission, siteOf(mission));
  const heard: Line[] = [];
  const radio = new Radio(game, storyOf(mission), chapterOf(mission), [], (l) => heard.push(l), rng(3), pack);
  for (let i = 0; i < 27000; i++) {
    game.world.step(1 / 30);
    radio.update(1 / 30);
  }
  const words = heard.map((l) => l.text.en);
  expect(words.length).toBeGreaterThan(45);
  expect(words.filter((x, i) => words.indexOf(x) !== i)).toEqual([]);
  for (const l of heard) for (const s of [l.text.en, l.text.ru]) expect(s).not.toMatch(/[{}]|undefined| {2}/);
});
