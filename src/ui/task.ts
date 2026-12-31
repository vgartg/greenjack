import type { Game } from '../game';
import { opened, type Mark, type WayMark } from '../marks';
import { nextHint, type Hint } from '../missions/steps';
import type { Way } from '../missions/types';
import { h, refs, rich, type Uses } from './dom';
import { t } from './i18n';
import { lampHelp, lampList } from './lamps';
import { fill, S } from './strings';

export interface TaskActions {
  use: Uses;
  onHint: (index: number, way?: string) => void;
  /** Starts the mission afresh to earn the third lamp back. */
  onByHeart: () => void;
}

/** `byHeart`: hints opened before are hidden, and only those opened now count. */
export function taskView(game: Game, mark: Mark, byHeart: { seen: Record<string, number> } | null, act: TaskActions): HTMLElement {
  const { mission } = game;
  const letters = game.places.map((p) => p.letter);
  const seen = (m: { hints: number; seen?: number }, way = '') => (byHeart ? (byHeart.seen[way] ?? 0) : opened(m));
  const costs = !mark.alone && (byHeart ? !Object.keys(byHeart.seen).length : !mark.solved && !mark.hints);
  return h(
    'div',
    { class: 'task' },
    h('h2', {}, t(mission.title)),
    h('div', { class: 'lamp-line' }, lampList(mission, mark), lampHelp()),
    byHeart && h('p', { class: 'memo' }, t(S.byHeartOn)),
    !byHeart &&
      mark.solved &&
      !mark.alone &&
      h('div', { class: 'memo' }, h('p', {}, t(S.lampLost)), h('button', { type: 'button', class: 'key', onclick: act.onByHeart }, t(S.byHeart))),
    h('p', { class: 'brief' }, ...refs(t(mission.brief))),
    h(
      'ol',
      { class: 'way', 'aria-label': t(S.way) },
      ...[mission.from, ...(mission.via ?? []).map((v) => v.place), mission.to].map((p, i) => h('li', {}, h('b', {}, letters[i]), t(p.name))),
    ),
    h('p', { class: 'goal' }, fill(t(mission.chase ? S.goalChase : mission.limit ? S.goalLimit : S.goal), { a: letters[0], z: letters[letters.length - 1], n: mission.limit ?? 0 })),
    mark.solved && h('p', { class: 'best' }, fill(t(S.best), { p: mark.quiet })),
    h('h3', {}, t(S.known)),
    h('ul', {}, ...mission.known.map((k) => h('li', {}, ...rich(t(k), act.use)))),
    ...(mission.ways
      ? [
          h('h3', {}, t(S.ways)),
          h('p', { class: 'note' }, t(S.waysNote)),
          ...mission.ways.map((w) => {
            const m = mark.ways?.[w.id];
            return wayCard(w, m, hintBox(w.hints, game.passed(w.id), seen(m ?? { hints: 0 }, w.id), false, act, w.id));
          }),
        ]
      : [h('h3', {}, t(S.hints)), hintBox(mission.hints, game.passed(), seen(mark), costs, act)]),
  );
}

/** Hints that are open, then a key for the next one that would tell the player something new. */
function hintBox(hints: Hint[], passed: boolean[], seen: number, costs: boolean, act: TaskActions, way?: string): HTMLElement {
  const next = nextHint(passed, seen);
  const step = passed.indexOf(false);
  const shown = hints.map((x, i) => [x, i] as const).filter(([, i]) => seen & (1 << i));
  // Hints about one step belong together: count the steps, not the hints.
  const ends = hints.map((x, i) => !!x.done || i === hints.length - 1 || x.part !== hints[i + 1].part);
  const number = ends.slice(0, Math.max(0, step)).filter(Boolean).length + 1;
  const all = ends.filter(Boolean).length;
  return h(
    'div',
    { class: 'hints' },
    shown.length > 0 && h('ol', {}, ...shown.map(([x, i]) => h('li', { class: passed[i] ? 'known' : '' }, ...rich(t(x), act.use)))),
    step < 0
      ? h('p', { class: 'note' }, t(S.hintsNone))
      : next < 0
        ? h('p', { class: 'note' }, t(S.hintsOut))
        : h(
            'div',
            { class: 'ask' },
            h('span', { class: 'steps', 'aria-hidden': 'true' }, ...Array.from({ length: all }, (_, i) => h('i', { class: i < number - 1 ? 'on' : i === number - 1 ? 'now' : '' }))),
            h('p', { class: 'note' }, fill(t(S.hintStep), { n: number, all }), costs && ` ${t(S.hintCost)}`),
            h('button', { type: 'button', class: 'key', onclick: () => act.onHint(next, way) }, t(S.hint)),
          ),
  );
}

/** One direction with hints of its own. What is behind the others stays unknown. */
function wayCard({ name, tools, weakness }: Way, mark: WayMark | undefined, hints: HTMLElement) {
  const done = !!mark?.done;
  return h(
    'section',
    { class: `road${done ? ' done' : ''}` },
    h('h4', {}, t(name), done && h('em', {}, t(S.wayDone))),
    h('p', {}, tools.map((x) => t(S[x])).join(' + '), done && `. ${t(weakness.name)}`),
    hints,
  );
}
