import type { Account, Rating } from '../account';
import { missions } from '../cities';
import { rankOf } from '../marks';
import { Dialog } from './dialog';
import { h } from './dom';
import { t } from './i18n';
import { lampWord } from './lamps';
import { fill, S } from './strings';

const SHORT = 5;
export const RATING = '#rating';

/** Who has the most lamps: five in a sheet over the board, twenty on a page of their own. */
export class RatingView {
  private dialog = new Dialog('rating');
  /** The page. Stands in place of the board and the desk. */
  readonly page = h('section', { class: 'rating-page' });

  /** From the board, so Back leads there. */
  private came = false;

  constructor(
    private account: Account,
    private onSignIn: () => void,
  ) {}

  get open() {
    return location.hash === RATING;
  }

  show() {
    void this.account.loadRating();
    this.sheet();
  }

  close() {
    this.dialog.close();
  }

  refresh() {
    // Signing in or out has thrown the old one away.
    const shown = this.dialog.open || this.open;
    if (shown && !this.account.rating && !this.account.ratingFailed) void this.account.loadRating();
    if (this.dialog.open) this.sheet();
    if (this.open) this.fillPage();
  }

  private sheet() {
    const { rating } = this.account;
    this.dialog.show(
      t(S.rating),
      this.list(SHORT),
      !!rating &&
        h(
          'div',
          { class: 'buttons' },
          rating.top.length > SHORT && h('button', { type: 'button', class: 'key', onclick: () => this.go() }, t(S.ratingAll)),
          this.own(rating),
        ),
    );
  }

  /** The board is in view again. */
  left() {
    this.came = false;
  }

  fillPage() {
    const { rating } = this.account;
    const back = h('button', { type: 'button', class: 'key', onclick: () => this.leave() }, t(S.ratingBack));
    const held = this.page.contains(document.activeElement) ? document.activeElement!.tagName : '';
    this.page.replaceChildren(
      h('div', { class: 'top' }, h('h2', { tabindex: '-1' }, t(S.ratingFull)), back),
      h('p', { class: 'note' }, fill(t(S.ratingHow), { all: missions.length * 3 })),
      this.list(20),
      h('div', { class: 'table-foot' }, rating && this.own(rating), !!rating?.me && this.consent(rating.me.listed)),
    );
    if (held) this.page.querySelector<HTMLElement>(held.toLowerCase())?.focus({ preventScroll: true });
  }

  private go() {
    this.came = true;
    location.hash = RATING;
  }

  leave() {
    if (this.came) return history.back();
    // Opened by its address: there is nothing behind it.
    history.replaceState(null, '', location.pathname + location.search);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }

  private list(size: number): HTMLElement {
    const { rating, ratingFailed } = this.account;
    if (!rating) return h('p', { class: 'note' }, t(ratingFailed ? S.errOffline : S.moment));
    if (!rating.top.length) return h('p', {}, t(S.ratingEmpty));
    return h(
      'ol',
      { class: 'rows' },
      ...rating.top.slice(0, size).map(({ name, lamps, me }, i) =>
        h(
          'li',
          { class: me ? 'me-row' : '' },
          h('b', {}, String(i + 1)),
          h('span', {}, (name ?? t(S.nameless)) + (me ? ` (${t(S.you)})` : '')),
          h('small', {}, t(rankOf(lamps).name)),
          h('strong', {}, lampWord(lamps)),
        ),
      ),
    );
  }

  /** Said to the player alone. */
  private own({ me, top }: Rating): HTMLElement {
    if (!me) return h('div', { class: 'guest' }, h('p', {}, t(S.ratingGuest)), h('button', { type: 'button', class: 'key', onclick: () => this.onSignIn() }, t(S.signIn)));
    const last = top.at(-1);
    return h(
      'p',
      {},
      me.place === null
        ? t(S.ratingNone)
        : me.place <= top.length
          ? fill(t(S.ratingIn), { place: me.place, lamps: lampWord(me.lamps) })
          : fill(t(S.ratingOut), { lamps: lampWord(me.lamps), more: lampWord(last!.lamps - me.lamps + 1) }),
    );
  }

  private consent(listed: boolean): HTMLElement {
    const box = h('input', { type: 'checkbox', checked: listed, onchange: () => void this.account.setListed(box.checked) });
    return h('label', {}, box, h('span', {}, t(S.listMe)));
  }
}
