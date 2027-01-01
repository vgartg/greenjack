import { lamps, type Mark } from '../marks';
import type { Mission } from '../missions/types';
import { h } from './dom';
import { getLang, t } from './i18n';
import { S } from './strings';

const NAMES = [S.lampDriven, S.lampFixed, S.lampAlone] as const;
const HOW = [S.lampDrivenHow, S.lampFixedHow, S.lampAloneHow] as const;
const CASE_NAMES = [S.lampFound, S.lampFixed, S.lampAlone] as const;
const CASE_HOW = [S.lampFoundHow, S.lampShutHow, S.lampAloneCase] as const;

export const lampRow = (on: boolean[]) => h('span', { class: 'lamps', 'aria-hidden': 'true' }, ...on.map((l) => h('i', { class: l ? 'on' : '' })));

/** Three lamps, each with its name. */
export const lampList = (mission: Mission, mark: Mark) =>
  h(
    'ul',
    { class: 'lamp-list' },
    ...lamps(mark, !!(mission.fix || mission.case)).map((on, i) => h('li', { class: on ? 'on' : '' }, h('i', {}), t((mission.case ? CASE_NAMES : NAMES)[i]))),
  );

/** 1 lamp, 2 lamps. */
export const lampWord = (n: number) => `${n} ${{ one: t(S.lampOne), few: t(S.lampFew), many: t(S.lampMany), zero: '', two: '', other: t(S.lampMany) }[new Intl.PluralRules(getLang()).select(n)]}`;

let last = 0;

/** A question mark that says what the lamps are given for. Opens on hover, on focus and on a tap. Without a mission it speaks of all. */
export function lampHelp(mission?: Mission): HTMLElement {
  const names = mission?.case ? CASE_NAMES : NAMES;
  const id = `lamps-${++last}`;
  const box = h(
    'span',
    { class: 'tip-box', role: 'tooltip', id },
    h('b', {}, t(S.lampsHelp)),
    ...(mission?.case ? CASE_HOW : HOW).map((text, i) => h('span', { class: 'tip-row' }, lampRow([0, 1, 2].map((k) => k === i)), h('span', {}, h('strong', {}, t(names[i])), t(text)))),
    mission ? null : h('span', { class: 'tip-note' }, t(S.lampsWatch)),
    h('span', { class: 'tip-note' }, t(S.lampsNote)),
  );
  const key = h('button', { type: 'button', 'aria-label': t(S.lampsHelp), 'aria-describedby': id }, '?');
  const tip = h('span', { class: 'tip' }, key, box);
  key.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !tip.matches(':focus-within')) return;
    e.preventDefault();
    key.blur();
  });
  return tip;
}
