import type { Game } from '../src/game';
import { run } from '../src/shell/shell';

/** Spoilers: one working way through every mission, as typed in the console. */
export const solutions: Record<string, (game: Game) => void> = {
  'day-shift': (g) => {
    run(g, `curl -H "X-Api-Key: day-shift" -d '{"phase":"EW"}' http://signals.veresk.test/api/signals/J15`);
  },
};
