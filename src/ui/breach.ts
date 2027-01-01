import { cast } from '../story/cast';
import { h } from './dom';
import { face } from './face';
import { t } from './i18n';
import { S } from './strings';

const LINE = 170;
/** Time to read the last of it before the screen goes. */
const LAST = 900;
/** The screen goes out: see .raid in the style sheet. */
const OFF = 1300;

/** They have found the player: the console fills with errors, the computer goes off, and the car is back at its gate. */
export class Breach {
  private el = h('dialog', { class: 'raid', 'aria-label': t(S.raided) });
  private timers: number[] = [];
  /** What Escape does once the words are there. */
  private leave: (() => void) | null = null;

  constructor() {
    // While the screen goes there is nothing to close.
    this.el.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.leave?.();
    });
    // A browser lets the second Escape through whatever the page says.
    this.el.addEventListener('close', () => this.timers.length && this.el.showModal());
    document.body.append(this.el);
  }

  /** `print` writes one line to the console, `dark` is called when the screen begins to go. */
  play({ title, text, lines, why, print, dark, close }: { title: string; text: string; lines: string[]; why: string; print: (line: string) => void; dark: () => void; close: () => void }) {
    this.stop();
    this.el.className = 'raid';
    this.el.setAttribute('aria-label', title);
    this.el.replaceChildren();
    this.el.showModal();
    lines.forEach((line, i) => this.later(i * LINE, () => print(line)));
    const end = lines.length * LINE + LAST;
    this.later(end, () => {
      this.el.classList.add('off');
      dark();
    });
    this.later(end + OFF, () => {
      const go = () => (this.stop(), close());
      const key = h('button', { type: 'button', class: 'close', 'aria-label': t(S.close), onclick: go }, '×');
      this.leave = go;
      this.el.classList.add('told');
      this.el.replaceChildren(h('div', { class: 'raid-card' }, face(cast.rook.look), h('div', {}, h('h2', {}, title), h('p', {}, text), h('p', { class: 'raid-why' }, why)), key));
      key.focus();
    });
  }

  stop() {
    this.leave = null;
    for (const id of this.timers.splice(0)) clearTimeout(id);
    if (this.el.open) this.el.close();
  }

  private later(ms: number, what: () => void) {
    this.timers.push(window.setTimeout(what, ms));
  }
}
