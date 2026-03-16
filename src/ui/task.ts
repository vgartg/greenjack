import type { Mission } from '../missions/types';
import type { Mark } from '../progress';
import { h, rich } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

export function taskView(
  mission: Mission,
  mark: Mark,
  use: (code: string) => void,
  onHint: () => void,
): HTMLElement {
  const { hints } = mark;
  const left = mission.hints.length - hints;
  return h(
    'div',
    { class: 'task' },
    h('h2', {}, t(mission.title)),
    h('p', { class: 'brief' }, t(mission.brief)),
    h('p', { class: 'goal' }, t(S.goal)),
    mark.solved && h('p', { class: 'best' }, fill(t(S.best), { p: mark.quiet })),
    h('h3', {}, t(S.known)),
    h('ul', {}, ...mission.known.map((k) => h('li', {}, ...rich(t(k), use)))),
    h('h3', {}, t(S.hints)),
    hints > 0 && h('ol', {}, ...mission.hints.slice(0, hints).map((x) => h('li', {}, ...rich(t(x), use)))),
    left > 0 && h('button', { type: 'button', class: 'key', onclick: onHint }, fill(t(S.hint), { n: left })),
  );
}
