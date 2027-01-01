import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** A sheet over the board. Closes with the button, Escape or a click outside. */
export class Dialog {
  readonly el = h('dialog', {});

  constructor(cls: string) {
    this.el.className = cls;
    this.el.addEventListener('click', (e) => e.target === this.el && this.close());
    document.body.append(this.el);
  }

  show(title: string, ...content: (Node | null | false)[]) {
    const close = h('button', { type: 'button', class: 'close', 'aria-label': t(S.close), onclick: () => this.close() }, '×');
    const scroll = this.el.querySelector('.sheet')?.scrollTop ?? 0;
    this.el.setAttribute('aria-label', title);
    const sheet = h('div', { class: 'sheet' }, h('div', { class: 'top' }, h('h2', {}, title), close), ...content);
    this.el.replaceChildren(sheet);
    if (!this.el.open) this.el.showModal();
    else sheet.scrollTop = scroll;
  }

  get open() {
    return this.el.open;
  }

  close() {
    this.el.close();
  }
}
