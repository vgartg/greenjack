import type { Mission } from '../missions/types';
import { h } from './dom';
import { t, type Text } from './i18n';
import { S } from './strings';

export interface FixState {
  solved: boolean;
  /** The lamp is lit. */
  fixed: boolean;
  /** The first try is gone. */
  missed: boolean;
  /** Ways the player has found. */
  ways: string[];
  /** Options opened so far. */
  tried: number[];
  /** On a run from memory the options change places. */
  order: number[];
  last: boolean;
  /** Where the key at the end leads. */
  next: Text;
  /** Told once, when this mission has opened the next city. */
  news: string;
}

export function fixView(
  mission: Mission,
  state: FixState,
  onTry: (index: number) => void,
  onNext: () => void,
  /** Comes after the answer, or it would give it away. */
  debrief: () => HTMLElement | null = () => null,
): HTMLElement {
  if (!state.solved) return h('div', { class: 'fix' }, h('p', { class: 'brief' }, t(S.fixLocked)));
  const { fix, weakness } = mission;
  const done = !fix || state.fixed || state.tried.some((i) => fix.options[i].ok);
  return h(
    'div',
    { class: 'fix' },
    h('h2', {}, t(weakness?.name ?? mission.title)),
    mission.chain
      ? h('ol', { class: 'chain', 'aria-label': t(S.chain) }, ...mission.chain.map((w) => h('li', {}, `${t(w.name)} `, cwe(w.cwe))))
      : weakness
        ? h('p', { class: 'cwe' }, cwe(weakness.cwe))
        : null,
    !!mission.ways && h('ul', { class: 'found' }, ...mission.ways.map((w) => h('li', {}, `${t(w.name)}: `, state.ways.includes(w.id) ? h('span', {}, t(w.weakness.name), ' ', cwe(w.weakness.cwe)) : '?'))),
    h('p', { class: 'brief' }, t(mission.lesson)),
    fix
      ? h(
          'section',
          { class: `quiz${done ? ' done' : ''}` },
          h('p', { class: 'quiz-tag' }, t(!done ? S.quiz : state.fixed ? S.quizDone : S.quizLate)),
          h('h3', {}, t(fix.ask)),
          done ? null : h('p', { class: 'note' }, t(state.missed ? S.quizMissed : S.quizHow)),
          ...state.order.map((i, place) => {
            const o = fix.options[i];
            const open = state.tried.includes(i) || (done && o.ok);
            return h(
              'div',
              { class: `option${open ? (o.ok ? ' right' : ' wrong') : ''}` },
              h('button', { type: 'button', disabled: open || done, onclick: () => onTry(i) }, h('b', {}, 'ABCDEF'[place]), h('pre', {}, o.code)),
              open ? h('p', {}, h('b', {}, t(o.ok ? S.fixRight : S.fixWrong)), ` ${t(o.why)}`) : null,
            );
          }),
        )
      : null,
    done && state.news ? h('p', { class: 'goal' }, state.news) : null,
    done && !state.last ? h('button', { type: 'button', class: 'key', onclick: onNext }, t(state.next)) : null,
    done && state.last ? h('p', { class: 'goal' }, t(S.allDone)) : null,
    done ? debrief() : null,
  );
}

export const cwe = (id: number) =>
  h('a', { href: `https://cwe.mitre.org/data/definitions/${id}.html`, target: '_blank', rel: 'noreferrer' }, `CWE-${id}`);
