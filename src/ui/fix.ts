import type { Mission } from '../missions/types';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

export interface FixState {
  solved: boolean;
  /** Options opened so far. */
  tried: number[];
  last: boolean;
}

export function fixView(
  mission: Mission,
  state: FixState,
  onTry: (index: number) => void,
  onNext: () => void,
): HTMLElement {
  if (!state.solved) return h('div', { class: 'fix' }, h('p', { class: 'brief' }, t(S.fixLocked)));
  const { fix, weakness } = mission;
  const done = !fix || state.tried.some((i) => fix.options[i].ok);
  return h(
    'div',
    { class: 'fix' },
    h('h2', {}, t(weakness?.name ?? mission.title)),
    weakness
      ? h(
          'p',
          { class: 'cwe' },
          h(
            'a',
            { href: `https://cwe.mitre.org/data/definitions/${weakness.cwe}.html`, target: '_blank', rel: 'noreferrer' },
            `CWE-${weakness.cwe}`,
          ),
        )
      : null,
    h('p', { class: 'brief' }, t(mission.lesson)),
    fix ? h('h3', {}, t(fix.ask)) : null,
    ...(fix?.options ?? []).map((o, i) => {
      const open = state.tried.includes(i);
      return h(
        'div',
        { class: `option${open ? (o.ok ? ' right' : ' wrong') : ''}` },
        h('button', { type: 'button', disabled: open || done, onclick: () => onTry(i) }, h('pre', {}, o.code)),
        open ? h('p', {}, h('b', {}, t(o.ok ? S.fixRight : S.fixWrong)), ` ${t(o.why)}`) : null,
      );
    }),
    done && !state.last ? h('button', { type: 'button', class: 'key', onclick: onNext }, t(S.next)) : null,
    done && state.last ? h('p', { class: 'goal' }, t(S.allDone)) : null,
  );
}
