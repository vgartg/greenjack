import { KEYS, TRACE, type Watchers } from '../city/watchers';
import { h } from './dom';
import { t, type Text } from './i18n';
import { S, fill } from './strings';

/** Whose machines the line goes through. Another pair every time. */
const RELAYS: [Text, Text][] = [
  [{ en: 'laundry', ru: 'прачечная' }, { en: 'library', ru: 'библиотека' }],
  [{ en: 'fish kiosk', ru: 'рыбный ларёк' }, { en: 'school no. 4', ru: 'школа № 4' }],
  [{ en: 'aquarium shop', ru: 'магазин аквариумов' }, { en: 'bath house', ru: 'баня' }],
  [{ en: 'dentist', ru: 'зубной кабинет' }, { en: 'planetarium', ru: 'планетарий' }],
  [{ en: 'pawnshop', ru: 'ломбард' }, { en: 'music school', ru: 'музыкальная школа' }],
];

export type News = 'trace' | 'changing' | 'locked';

/** The player's own line: who is following it, and what to do about that. Lies over the lower edge of the map and only when there is something to say. */
export class Wire {
  readonly el = h('div', { class: 'wire', role: 'alert', hidden: true });
  private shown = '';

  constructor(
    private relay: () => void,
    private again: () => void,
  ) {}

  /** What is going on, if anything. */
  static news({ trace, changing, locked }: Watchers): News | null {
    return changing !== null ? 'changing' : locked ? 'locked' : trace !== null ? 'trace' : null;
  }

  update(w: Watchers) {
    const news = Wire.news(w);
    const left = Math.ceil((news === 'trace' ? w.trace : news === 'changing' ? w.changing : w.cut) ?? 0);
    const key = news || w.cut ? `${news}|${w.cut > 0}|${left}|${t(S.wireYou)}` : '';
    if (news) this.el.style.setProperty('--left', String(news === 'trace' ? w.trace! / TRACE.lasts : news === 'changing' ? w.changing! / KEYS.lasts : 0));
    if (key === this.shown) return;
    const before = this.shown.split('|')[0];
    this.shown = key;
    this.el.hidden = !key;
    if (!key) return;
    this.el.dataset.news = news ?? 'cut';
    // The key must not be changed under the finger once a second.
    if (before === String(news) && news) {
      this.el.querySelector('.wire-text')!.replaceWith(this.words(w, news, left));
      return;
    }
    this.el.replaceChildren(
      this.words(w, news, left),
      ...(news === 'trace' ? [button(S.wireRelay, this.relay)] : news === 'locked' ? [button(S.wireAgain, this.again)] : []),
    );
  }

  private words(w: Watchers, news: News | null, left: number): HTMLElement {
    if (!news) return h('p', { class: 'wire-text' }, h('b', {}, fill(t(S.wireCut), { n: left })));
    if (news === 'changing') return h('p', { class: 'wire-text' }, h('b', {}, fill(t(S.wireChanging), { n: left })), h('span', {}, t(S.wireChangingHow)));
    if (news === 'locked') return h('p', { class: 'wire-text' }, h('b', {}, t(S.wireLocked)), h('span', {}, t(S.wireLockedHow)));
    const found = Math.floor((1 - w.trace! / TRACE.lasts) * 3);
    const [a, b] = RELAYS[w.relays % RELAYS.length];
    const stop = (name: string, i: number) => h(i < found ? 's' : 'span', {}, name);
    return h('p', { class: 'wire-text' }, h('b', {}, fill(t(S.wireTrace), { n: left })), h('span', { class: 'hops' }, stop(t(a), 0), ' → ', stop(t(b), 1), ' → ', stop(t(S.wireYou), 2)));
  }
}

const button = (text: Text, onclick: () => void) => h('button', { type: 'button', onclick }, t(text));
