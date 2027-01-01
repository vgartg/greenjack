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

/** They have found the player: the console fills with errors, the computer goes off, and somebody has to begin again. */
export class Breach {
  private el = h('dialog', { class: 'raid', 'aria-label': t(S.raided) });
  private timers: number[] = [];

  constructor() {
    // There is nothing to go back to before the last key.
    this.el.addEventListener('cancel', (e) => e.preventDefault());
    // A browser lets the second Escape through whatever the page says.
    this.el.addEventListener('close', () => this.timers.length && this.el.showModal());
    document.body.append(this.el);
  }

  /** `print` writes one line to the console, `dark` is called when the screen begins to go. */
  play({ lines, why, print, dark, again }: { lines: string[]; why: string; print: (line: string) => void; dark: () => void; again: () => void }) {
    this.stop();
    this.el.className = 'raid';
    this.el.setAttribute('aria-label', t(S.raided));
    this.el.replaceChildren();
    this.el.showModal();
    lines.forEach((line, i) => this.later(i * LINE, () => print(line)));
    const end = lines.length * LINE + LAST;
    this.later(end, () => {
      this.el.classList.add('off');
      dark();
    });
    this.later(end + OFF, () => {
      const key = h('button', { type: 'button', class: 'anew', onclick: () => (this.stop(), again()) }, t(S.raidedGo));
      this.el.classList.add('told');
      this.el.replaceChildren(h('div', { class: 'raid-card' }, face(cast.rook.look), h('div', {}, h('h2', {}, t(S.raided)), h('p', {}, t(S.raidedText)), h('p', { class: 'raid-why' }, why), key)));
      key.focus();
    });
  }

  stop() {
    for (const id of this.timers.splice(0)) clearTimeout(id);
    if (this.el.open) this.el.close();
  }

  private later(ms: number, what: () => void) {
    this.timers.push(window.setTimeout(what, ms));
  }
}
