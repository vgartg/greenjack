import { ApiError, type Account, type Card } from '../account';
import { awards, streakOf } from '../awards';
import { cities, cityOf, isOpen, missions } from '../cities';
import { lamps, rankOf } from '../marks';
import type { Mission } from '../missions/types';
import type { Progress } from '../progress';
import { missionsOf, skills } from '../skills';
import { copyButton } from './answer';
import { badge } from './badges';
import { h } from './dom';
import { getLang, t } from './i18n';
import { lampWord } from './lamps';
import { levelRow } from './levels';
import { ME, playerHash } from './names';
import { addressOf, Page } from './page';
import { fill, S } from './strings';
import { timeOf } from './table';

type Lamps = Record<string, [boolean, boolean, boolean]>;

const locale = () => (getLang() === 'ru' ? 'ru-RU' : 'en-GB');
/** With a day in it the name of the month takes the right form in Russian, and then the day is left out. */
const monthOf = (since: string) => {
  const parts = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date(`${since}-15`));
  return ['month', 'year'].map((x) => parts.find((p) => p.type === x)!.value).join(' ');
};
const dayOf = (seconds: number) => new Date(seconds * 1000).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });

/** The page of a player: one's own with everything, somebody else's with what they have agreed to show. */
export class PlayerPage extends Page {
  private card: Card | null = null;
  private asked = '';
  private failed: string | null = null;

  constructor(
    private account: Account,
    private progress: Progress,
    private onPick: (m: Mission) => void,
    private onSignIn: () => void,
  ) {
    super();
  }

  match = (hash: string) => hash === ME || /^#p\/[a-z0-9]{12}$/.test(hash);

  private get handle() {
    return location.hash === ME ? (this.account.me?.handle ?? '') : location.hash.slice(3);
  }

  private get own() {
    return location.hash === ME || (!!this.account.me && this.handle === this.account.me.handle);
  }

  enter() {
    this.card = null;
    this.failed = null;
    this.asked = '';
    this.refresh();
  }

  refresh() {
    const { handle } = this;
    if (handle && this.asked !== handle + this.account.state) void this.load(handle);
    this.draw();
  }

  private async load(handle: string) {
    this.asked = handle + this.account.state;
    const { asked } = this;
    try {
      const card = await this.account.player(handle);
      if (asked !== this.asked) return;
      this.card = card;
      this.failed = null;
    } catch (e) {
      if (asked !== this.asked) return;
      this.failed = e instanceof ApiError ? e.code : 'server';
      this.card = null;
    }
    this.draw();
  }

  /** What is lit here: on one's own page straight from this browser, so a guest sees it too. */
  private mine(): Lamps {
    return Object.fromEntries(missions.filter((m) => this.progress.solved(m.id)).map((m) => [m.id, lamps(this.progress.get(m.id), !!(m.fix || m.case))]));
  }

  private draw() {
    const { own, card, account } = this;
    if (!own && !card) return this.fill(t(S.playerPage), h('p', { class: 'note' }, t(this.failed === 'gone' ? S.pageGone : this.failed ? S.errOffline : S.moment)));
    const proven = card?.lamps ?? {};
    const count = own && account.me ? account.proven : Object.values(own ? this.mine() : proven).flat().filter(Boolean).length;
    this.fill(
      card?.name ?? (account.me?.name || t(S.skills)),
      h(
        'div',
        { class: 'plate' },
        h('b', {}, t(rankOf(count).name)),
        h('span', {}, own && account.me ? `${t(S.checked)}: ${fill(t(S.checkedOf), { n: count, all: missions.length * 3 })}` : lampWord(count)),
        !!card && h('span', {}, fill(t(S.sinceMonth), { date: monthOf(card.since) })),
        !!card && !!card.shifts.count && h('span', {}, `${t(S.shiftsDone)}: ${fill(t(S.shiftsText), { n: card.shifts.count, row: streakOf(card.shifts.days) })}${card.shifts.sprint !== null ? `, ${fill(t(S.shiftsFast), { time: timeOf(card.shifts.sprint) })}` : ''}`),
      ),
      own && (account.me ? this.sharing() : account.state === 'guest' && h('div', { class: 'guest' }, h('p', {}, t(S.pageGuest)), h('button', { type: 'button', class: 'key', onclick: this.onSignIn }, t(S.signIn)))),
      (!!card || !!account.me) && this.awards(card),
      this.skills(own ? this.mine() : proven, own),
      !!card?.levels.length && h('section', {}, h('h3', {}, t(S.theirLevels)), h('ul', { class: 'levels' }, ...card.levels.map((l) => levelRow(l)))),
    );
  }

  private sharing() {
    const me = this.account.me!;
    const error = h('p', { class: 'error', role: 'alert' });
    const act = (label: string, run: () => Promise<unknown>) =>
      h('button', { type: 'button', class: 'mini', onclick: () => void run().then(() => this.enter(), () => (error.textContent = t(S.errOffline))) }, label);
    const waiting = this.progress.deeds.length;
    const all = Object.values(this.mine()).flat().filter(Boolean).length;
    return h(
      'div',
      { class: 'sharing' },
      h('p', {}, t(me.listed ? S.pageOpen : S.pageClosed), ' ', ...(me.listed ? [copyButton(() => addressOf(playerHash(me.handle)), t(S.copyLink), t(S.copied)), ' ', act(t(S.newLink), () => this.account.newHandle())] : [h('button', { type: 'button', class: 'mini', onclick: this.onSignIn }, t(S.openIt))])),
      waiting ? h('p', { class: 'note' }, fill(t(S.checkedWait), { n: waiting })) : all > this.account.proven ? h('p', { class: 'note' }, t(S.checkedOld)) : null,
      error,
    );
  }

  private awards(card: Card | null) {
    const mine = this.own ? this.account.me : null;
    const given = mine?.awards ?? card?.awards ?? {};
    const r = mine && { proofs: mine.proofs, days: card?.shifts.days ?? [], sprint: card?.shifts.sprint ?? null, guests: card?.guests ?? 0, visits: card?.visits ?? 0 };
    const has = (id: string) => Object.hasOwn(given, id);
    const list = [...awards.filter((a) => has(a.id)).sort((a, b) => given[b.id] - given[a.id]), ...(r ? awards.filter((a) => !has(a.id)) : [])];
    return h(
      'section',
      {},
      h('h3', {}, `${t(S.awards)} `, h('small', {}, fill(t(S.awardsOf), { n: Object.keys(given).length, all: awards.length }))),
      list.length
        ? h(
            'ul',
            { class: 'awards' },
            ...list.map((a) => {
              const [n, need] = r ? a.count(r) : [0, 0];
              return h(
                'li',
                { class: has(a.id) ? 'has' : '' },
                badge(a.id, 84),
                h('div', {}, h('b', {}, t(a.name)), h('p', {}, t(a.how)), has(a.id) ? h('small', {}, dayOf(given[a.id])) : need > 1 ? h('small', {}, h('progress', { max: String(need), value: String(n) }), ` ${n}/${need}`) : null),
              );
            }),
          )
        : h('p', {}, t(S.awardsNone)),
    );
  }

  private skills(lit: Lamps, own: boolean) {
    const open = (m: Mission) => isOpen(cityOf(m), this.progress.solved);
    return h(
      'section',
      {},
      // Without a name the page itself is called so.
      !!(this.card || this.account.me) && h('h3', {}, t(S.skills)),
      h('p', { class: 'note' }, t(own ? S.skillsNote : S.skillsTheirs)),
      h(
        'ul',
        { class: 'skills' },
        ...skills.map((s) => {
          const list = missionsOf(s).sort((a, b) => cities.indexOf(cityOf(a)) - cities.indexOf(cityOf(b)));
          const left = list.filter((m) => !lit[m.id]?.[0]);
          const next = left.find(open);
          const done = list.length - left.length;
          return h(
            'li',
            {},
            h('div', {}, h('b', {}, t(s.name)), h('small', {}, t(s.about))),
            h(
              'div',
              { class: 'squares' },
              ...list.map((m) => {
                const on = lit[m.id];
                const cls = !on?.[0] ? '' : on[2] ? 'clean' : 'helped';
                // What is ahead stays a secret: the name of the mission says enough.
                const label = `${t(cityOf(m).name)}: ${t(m.title)}`;
                return own && open(m)
                  ? h('button', { type: 'button', class: cls, title: label, 'aria-label': label, onclick: () => this.onPick(m) })
                  : h('i', { class: cls, title: label });
              }),
              h('span', {}, `${done}/${list.length}`),
            ),
            own && (next ? h('button', { type: 'button', class: 'train', 'data-key': s.id, onclick: () => this.onPick(next) }, t(S.train)) : h('small', { class: 'after' }, t(left.length ? S.trainShut : S.trainDone))),
          );
        }),
      ),
    );
  }
}
