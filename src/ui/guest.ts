import type { Account, Shown, Vote } from '../account';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

export const HARD = [S.easy, S.midway, S.tough];

/** Who has made this one, and a way to complain. Stands above the task. */
export function levelBanner(l: Shown, account: Account): HTMLElement {
  const why = { rude: S.reportRude, ad: S.reportAd, person: S.reportPerson, broken: S.reportBroken, other: S.reportOther };
  const line = h('span', {});
  const ask = h('button', { type: 'button', class: 'mini' }, t(S.report));
  ask.addEventListener('click', () => {
    if (account.state !== 'in') return ask.replaceWith(h('small', {}, t(S.reportGuest)));
    ask.replaceWith(
      h(
        'span',
        { class: 'reasons' },
        `${t(S.reportWhat)} `,
        ...Object.entries(why).map(([id, text]) =>
          h('button', { type: 'button', class: 'mini', onclick: () => void account.complain(l.slug, id).then(() => line.replaceChildren(t(S.reportSent)), () => line.replaceChildren(t(S.errOffline))) }, t(text)),
        ),
      ),
    );
  });
  line.append(ask);
  return h('div', { class: 'timer by-player' }, h('span', {}, fill(t(S.levelBanner), { name: l.author ?? t(S.levelSomebody) })), l.mine ? null : line, l.vote ? levelVotes(l, account) : null);
}

/** For whoever has got through. There is no key for "bad": the author would only be hurt by it, and a real fault goes into a letter. */
export function levelVotes(l: Shown, account: Account): HTMLElement {
  const box = h('div', { class: 'votes' });
  const draw = () => {
    const now = l.vote!;
    const set = (vote: Vote, key: string) => async () => {
      try {
        Object.assign(l, await account.vote(l.slug, vote));
        draw();
        box.querySelector<HTMLElement>(`[data-key=${key}]`)?.focus({ preventScroll: true });
      } catch {
        box.append(h('small', { role: 'alert' }, t(S.errOffline)));
      }
    };
    box.replaceChildren(
      h('button', { type: 'button', class: 'like', 'data-key': 'like', 'aria-pressed': String(now.liked), onclick: set({ ...now, liked: !now.liked }, 'like') }, t(S.likeIt)),
      h('span', { role: 'group', 'aria-label': t(S.howHard) }, `${t(S.howHard)} `, ...HARD.map((name, i) => h('button', { type: 'button', class: 'mini', 'data-key': `hard-${i}`, 'aria-pressed': String(now.hard === i + 1), onclick: set({ ...now, hard: now.hard === i + 1 ? null : i + 1 }, `hard-${i}`) }, t(name)))),
    );
  };
  draw();
  return box;
}
