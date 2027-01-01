import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { missions } from '../src/cities';
import { storyOf } from '../src/story';

const LIST = new URL('voices.json', import.meta.url);
const CLIPS = new URL('../public/voices/', import.meta.url);

/** Still to be recorded. Their lines are typed out until then. */
const SILENT = ['towline', 'rolling', 'leap', 'cashvan', 'motorcade', 'transfer', 'extra', 'farewell', 'snapshot', 'pinger', 'nightpass', 'echo', 'cellar', 'letterhead', 'tearoom', 'shopwindow', 'stamps', 'errand', 'blotter', 'everybody'];

/** Every line with a short hash of its words: when the words change, the clip has to be made anew. */
const lines = Object.fromEntries(
  missions.filter((m) => !SILENT.includes(m.id)).flatMap((m) =>
    (['en', 'ru'] as const).flatMap((lang) =>
      (['say', 'home'] as const).map((part) => [`${lang}/${m.id}-${part}`, createHash('sha1').update(storyOf(m)![part][lang]).digest('hex').slice(0, 8)]),
    ),
  ),
);

test('every line is spoken, in the words that are on the screen', () => {
  // After new clips: VOICES=1 npx vitest run tests/voices.test.ts
  if (process.env.VOICES) writeFileSync(LIST, `${JSON.stringify(lines, null, 1)}\n`);
  expect(JSON.parse(readFileSync(LIST, 'utf8'))).toEqual(lines);
  for (const key of Object.keys(lines)) expect(existsSync(new URL(`${key}.mp3`, CLIPS)), key).toBe(true);
  for (const lang of ['en', 'ru']) for (const f of readdirSync(new URL(`${lang}/`, CLIPS))) expect(lines, f).toHaveProperty([`${lang}/${f.replace('.mp3', '')}`]);
});
