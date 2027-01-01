import type { Desk } from '../cases/desk';
import type { Night } from '../cases/night';
import { h } from './dom';
import { cwe } from './fix';
import { t } from './i18n';
import { S } from './strings';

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
            ...part.variants.map((_, i) =>
              h(
                'button',
                { type: 'button', 'aria-pressed': String(i === now), disabled: state.running, 'data-key': `${part.id}-${i}`, onclick: () => act.onChoose(part.id, i) },
                i ? String(i) : t(S.asIs),
              ),
            ),
          ),
          h('pre', {}, part.variants[now].code),
          desk.night && h('p', { class: 'why' }, t(part.variants[now].why)),
        );
      }),
    ),
    !shut && h('button', { type: 'button', class: 'key again', disabled: state.running, onclick: act.onNight }, t(state.running ? S.nightOn : S.night)),
    desk.night && !state.running && nightTable(desk.night),
    !!shut && !state.running && h('section', { class: 'quiz done' }, h('p', { class: 'quiz-tag' }, t(state.fixed ? S.caseDone : S.caseLate)), h('p', {}, t(desk.mission.lesson))),
    state.fixed && !shut && h('p', { class: 'note' }, t(S.caseWas)),
    !!shut && state.news && h('p', { class: 'goal' }, state.news),
    !!shut && state.last && h('p', { class: 'goal' }, t(S.allDone)),
    (!!shut || state.fixed) && h('button', { type: 'button', class: 'key', onclick: act.onNext }, t(S.nextCase)),
    (!!shut || state.fixed) && act.debrief(),
  );
}

function nightTable(night: Night): HTMLElement {
  return h(
    'section',
    { class: 'night' },
    h('h3', {}, t(S.nightWaves)),
    h('ul', {}, ...night.waves.map((w) => h('li', { class: w.through ? 'bad' : 'ok' }, h('span', {}, t(w.name)), h('b', {}, t(w.through ? S.waveIn : S.waveOut))))),
    h('h3', {}, t(S.nightGuests)),
    h('ul', {}, ...night.guests.map((g) => h('li', { class: g.ok ? 'ok' : 'bad' }, h('span', {}, t(g.name), g.ok ? null : h('small', {}, t(g.broken))), h('b', {}, t(g.ok ? S.guestOk : S.guestBad))))),
  );
}
