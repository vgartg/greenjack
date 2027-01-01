import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** Leads to the board and its city. */
export function toCity() {
  history.pushState(null, '', location.pathname + location.search);
  dispatchEvent(new HashChangeEvent('hashchange'));
}

/** What stands in place of the board and the desk. Each has an address of its own. */
export abstract class Page {
  readonly el = h('section', { class: 'page' });

  /** Is this its address? */
  abstract match(hash: string): boolean;
  /** Shown, or shown with another address. */
  abstract enter(): void;
  /** Something has changed elsewhere: the account, the language. */
  abstract refresh(): void;

  protected fill(title: string, ...content: (Node | null | false)[]) {
    const held = this.el.contains(document.activeElement) ? document.activeElement : null;
    const key = held?.getAttribute('data-key');
    this.el.replaceChildren(
      h('div', { class: 'top' }, h('h2', { tabindex: '-1' }, title), h('button', { type: 'button', class: 'key quiet', onclick: toCity }, t(S.toCity))),
      ...content.filter((c): c is Node => !!c),
    );
    if (held) (key ? this.el.querySelector<HTMLElement>(`[data-key="${key}"]`) : this.el.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
  }
}

/** A key that asks once more before it does something that cannot be undone. */
export function sureKey(label: string, sure: string, run: () => void, cls = 'mini') {
  const b = h('button', { type: 'button', class: cls }, label);
  let timer = 0;
  b.addEventListener('click', () => {
    if (b.dataset.sure) return run();
    b.dataset.sure = '1';
    b.textContent = sure;
    timer = window.setTimeout(() => {
      delete b.dataset.sure;
      b.textContent = label;
    }, 4000);
  });
  b.addEventListener('blur', () => {
    clearTimeout(timer);
    delete b.dataset.sure;
    b.textContent = label;
  });
  return b;
}

/** To be sent to others. Behind the server a mission or a player has an address with a card of its own. */
export function addressOf(hash: string) {
  const own = /^#([mp]\/[a-z0-9]{12}|go\/[a-z0-9-]+)$/.exec(hash);
  return own && !import.meta.env.VITE_STATIC ? `${location.origin}/${own[1]}` : `${location.origin}${location.pathname}${hash}`;
}
