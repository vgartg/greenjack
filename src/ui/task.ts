import type { Mission, Way } from '../missions/types';
import type { Mark } from '../marks';
import { h, rich } from './dom';
import { t, type Text } from './i18n';
import { fill, S } from './strings';

export function taskView(
  mission: Mission,
  mark: Mark,
  letters: string[],
  use: (code: string) => void,
  onHint: (way?: string) => void,
): HTMLElement {
  const { hints } = mark;
  const left = mission.hints.length - hints;
  return h(
    'div',
    { class: 'task' },
    h('h2', {}, t(mission.title)),
    h('p', { class: 'brief' }, t(mission.brief)),
    h(
      'ol',
      { class: 'way', 'aria-label': t(S.way) },
      ...[mission.from, ...(mission.via ?? []).map((v) => v.place), mission.to].map((p, i) => h('li', {}, h('b', {}, letters[i]), t(p.name))),
    ),
    h('p', { class: 'goal' }, fill(t(mission.chase ? S.goalChase : mission.limit ? S.goalLimit : S.goal), { a: letters[0], z: letters[letters.length - 1], n: mission.limit ?? 0 })),
    mark.solved && h('p', { class: 'best' }, fill(t(S.best), { p: mark.quiet })),
    h('h3', {}, t(S.known)),
    h('ul', {}, ...mission.known.map((k) => h('li', {}, ...rich(t(k), use)))),
    ...(mission.ways
      ? [h('h3', {}, t(S.ways)), h('p', { class: 'note' }, t(S.waysNote)), ...mission.ways.map((w) => wayCard(w, mark, use, onHint))]
      : [
          h('h3', {}, t(S.hints)),
          list(mission.hints.slice(0, hints), use),
          left > 0 && h('button', { type: 'button', class: 'key', onclick: () => onHint() }, fill(t(S.hint), { n: left })),
        ]),
  );
}

const list = (hints: Text[], use: (code: string) => void) =>
  hints.length > 0 && h('ol', {}, ...hints.map((x) => h('li', {}, ...rich(t(x), use))));

/** One direction with hints of its own. What is behind the others stays unknown. */
function wayCard({ id, name, tools, hints, weakness }: Way, mark: Mark, use: (code: string) => void, onHint: (way: string) => void) {
  const { hints: open = 0, done = false } = mark.ways?.[id] ?? {};
  const left = hints.length - open;
  return h(
    'section',
    { class: `road${done ? ' done' : ''}` },
    h('h4', {}, t(name), done && h('em', {}, t(S.wayDone))),
    h('p', {}, tools.map((x) => t(S[x])).join(' + '), done && `. ${t(weakness.name)}`),
    list(hints.slice(0, open), use),
    left > 0 && h('button', { type: 'button', class: 'key', onclick: () => onHint(id) }, fill(t(S.hint), { n: left })),
  );
}
