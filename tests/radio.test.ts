import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { Game } from '../src/game';
import { Radio, type Line } from '../src/radio';
import { chapterOf, storyOf } from '../src/story';
import { rng } from '../src/city/rng';
import { drive } from './bot';
import { solutions } from './solutions';

const DT = 1 / 30;

/** The air of one attempt, with the quiet before it and some seconds after. */
function listen(id: string, lead: number, quiet = 40) {
  const mission = missions.find((m) => m.id === id)!;
  const heard: Line[] = [];
  let radio: Radio | null = null;
  const game = new Game(mission, siteOf(mission), { refused: (host) => radio?.refused(host) });
  radio = new Radio(game, storyOf(mission), chapterOf(mission), [], (l) => heard.push(l), rng(5));
  const step = game.world.step.bind(game.world);
  game.world.step = (dt: number) => {
    step(dt);
    radio!.update(dt);
  };
  for (let i = 0; i < quiet / DT; i++) game.world.step(DT);
  solutions[id](game);
  drive(game, lead);
  for (let i = 0; i < 15 / DT; i++) game.world.step(DT);
  return { heard, game };
}

test('a quiet town talks about itself, and the passenger says that they are there', () => {
  const { heard, game } = listen('cabinet', 8, 30);
  expect(game.world.run.state).toBe('arrived');
  expect(heard.some((l) => l.channel === 'town')).toBe(true);
  expect(heard.map((l) => l.text)).toContainEqual(storyOf(game.mission)!.home);
});

test('the patrols report what they see', () => {
  const { heard } = listen('alarm', 0);
  const police = heard.filter((l) => l.channel === 'police').map((l) => l.text.en);
  expect(police.some((x) => x.startsWith('Base'))).toBe(true);
  expect(police.some((x) => x.startsWith('07'))).toBe(true);
});

test('no line has an empty place left in it', () => {
  for (const id of ['cabinet', 'alarm', 'header', 'folder']) {
    for (const { text } of listen(id, 8).heard) for (const s of [text.en, text.ru]) expect(s).not.toMatch(/[{}]|undefined| {2}| [,.]|^[:.]/);
  }
});

test('the same is not said twice in one run', () => {
  const said = listen('alarm', 8).heard.map((l) => l.text.en);
  expect(new Set(said).size).toBe(said.length);
});
