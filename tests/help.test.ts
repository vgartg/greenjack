import { expect, test } from 'vitest';
import { missions } from '../src/cities';
import { Game } from '../src/game';
import { siteOf } from '../src/cities';
import { SLASH } from '../src/shell/complete';
import { helpText, TOPICS } from '../src/shell/help';
import { run } from '../src/shell/shell';

test('every example in the help is a command the console knows', () => {
  const m = missions[0];
  for (const { line } of TOPICS.flatMap((x) => x.entries)) {
    const game = new Game(m, siteOf(m));
    if (line === '/clear') continue;
    try {
      run(game, line.replace('{url}', 'http://example.test/a'));
    } catch (e) {
      // A made-up host or token may fail, an unknown command or a wrong way to write it may not.
      expect(String(e), line).not.toMatch(/unknown|usage/);
    }
  }
});

test('the help names every command that begins with a slash', () => {
  for (const x of SLASH.filter((s) => s !== '/help')) expect(helpText()).toContain(x);
});
