import type { Desk } from '../cases/desk';
import { CHECKS } from '../cases/check';
import type { Night } from '../cases/night';
import { shown } from '../cases/order';
import { h } from './dom';
import { cwe } from './fix';
import { t } from './i18n';
import { fill, S } from './strings';

export interface PatchActions {
  onChoose: (spot: string, variant: number) => void;
  onNight: () => void;
  onNext: () => void;
  toLogs: () => void;
  debrief: () => HTMLElement | null;
}

/** The code of the server with places to change, and how the night went with it. */
export function patchView(desk: Desk, state: { solved: boolean; fixed: boolean; running: boolean; last: boolean; news: string }, act: PatchActions): HTMLElement {
  const kase = desk.mission.case!;
  const shut = desk.night?.quiet;
  const words = CHECKS[kase.check.kind];
  // In the hard cases nobody explains a patch until the hole is closed.
  const told = !!desk.night && (kase.level < 3 || !!shut || state.fixed);
  if (!state.solved) {
    return h('div', { class: 'patch' }, h('p', { class: 'brief' }, t(S.patchLocked)), h('button', { type: 'button', class: 'key', onclick: act.toLogs }, t(S.toLogs)));
  }
  return h(
    'div',
    { class: 'patch' },
    h('h2', {}, t(desk.mission.weakness!.name)),
    h('p', { class: 'cwe' }, cwe(desk.mission.weakness!.cwe)),
    h('p', { class: 'note' }, t(S.patchHow)),
    h(
      'div',
      { class: 'listing' },
      h('p', { class: 'file' }, kase.file),
      ...kase.code.map((part) => {
        if (typeof part === 'string') return h('pre', {}, part);
        const now = desk.patch[part.id];
        return h(
          'div',
          { class: `spot${now ? ' changed' : ''}` },
          h(
            'div',
            { class: 'variants', role: 'group', 'aria-label': t(S.variants) },
            ...shown(desk.mission.id, part).map((i, n) =>
              h(
                'button',
                { type: 'button', 'aria-pressed': String(i === now), disabled: state.running, 'data-key': `${part.id}-${i}`, onclick: () => act.onChoose(part.id, i) },
                n ? String(n) : t(S.asIs),
              ),
            ),
          ),
          h('pre', {}, part.variants[now].code),
          told && h('p', { class: 'why' }, t(part.variants[now].why)),
        );
      }),
    ),
    !shut && h('section', { class: 'check' }, h('h3', {}, t(words.name)), h('p', {}, t(kase.check.text)), h('button', { type: 'button', class: 'key again', disabled: state.running, onclick: act.onNight }, t(state.running ? S.nightOn : words.go))),
    desk.night && !state.running && nightTable(desk.night, t(words.tried), kase.level > 3 && !shut && !state.fixed),
    !!shut && !state.running && h('section', { class: 'quiz done' }, h('p', { class: 'quiz-tag' }, t(state.fixed ? S.caseDone : S.caseLate)), h('p', {}, t(desk.mission.lesson))),
    state.fixed && !shut && h('p', { class: 'note' }, t(S.caseWas)),
    !!shut && state.news && h('p', { class: 'goal' }, state.news),
    !!shut && state.last && h('p', { class: 'goal' }, t(S.allDone)),
    (!!shut || state.fixed) && h('button', { type: 'button', class: 'key', onclick: act.onNext }, t(S.nextCase)),
    (!!shut || state.fixed) && act.debrief(),
  );
}

/** With `dumb` the attacks are only counted. */
function nightTable(night: Night, tried: string, dumb: boolean): HTMLElement {
  const inside = night.waves.filter((w) => w.through).length;
  return h(
    'section',
    { class: 'night' },
    h('h3', {}, tried),
    dumb
      ? h('p', { class: inside ? 'tried bad' : 'tried' }, fill(t(S.nightCount), { n: inside, all: night.waves.length }))
      : h('ul', {}, ...night.waves.map((w) => h('li', { class: w.through ? 'bad' : 'ok' }, h('span', {}, t(w.name)), h('b', {}, t(w.through ? S.waveIn : S.waveOut))))),
    h('h3', {}, t(S.nightGuests)),
    h('ul', {}, ...night.guests.map((g) => h('li', { class: g.ok ? 'ok' : 'bad' }, h('span', {}, t(g.name), g.ok ? null : h('small', {}, t(g.broken))), h('b', {}, t(g.ok ? S.guestOk : S.guestBad))))),
  );
}
