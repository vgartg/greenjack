import type { Channel, Line } from '../radio';
import { h, refs } from './dom';
import { t } from './i18n';
import { S } from './strings';

const NAMES: Record<Channel, (typeof S)[keyof typeof S]> = { police: S.airPolice, control: S.airControl, town: S.airTown, driver: S.airDriver, crew: S.airCrew };

/** The last thing said on the radio, in one line under the map. A click opens what was said before. */
export class Air {
  readonly el = h('div', { class: 'air' });
  private last = h('button', { type: 'button', class: 'air-line', 'aria-expanded': 'false', onclick: () => this.toggle() });
  private list = h('ol', { class: 'air-log', tabindex: '0', hidden: true });
  private log: readonly Line[] = [];

  constructor() {
    this.el.append(this.list, this.last);
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.list.hidden) this.toggle();
    });
  }

  start(log: readonly Line[]) {
    this.log = log;
    if (!this.list.hidden) this.toggle();
    this.render();
  }

  /** Something new has been said. */
  render() {
    const line = this.log[this.log.length - 1];
    this.last.title = t(S.airOpen);
    this.last.replaceChildren(...(line ? row(line) : [h('b', {}, t(S.air)), h('span', {}, t(S.airQuiet))]));
    this.last.dataset.channel = line?.channel ?? '';
    if (line) {
      this.last.classList.remove('new');
      // Started afresh for every line.
      void this.last.offsetWidth;
      this.last.classList.add('new');
    }
    if (this.list.hidden) return;
    const down = this.list.scrollTop + this.list.clientHeight > this.list.scrollHeight - 30;
    this.fill();
    if (down) this.list.scrollTop = this.list.scrollHeight;
  }

  private fill() {
    this.list.setAttribute('aria-label', t(S.air));
    this.list.replaceChildren(...this.log.map((l) => h('li', { 'data-channel': l.channel }, ...row(l))));
  }

  private toggle() {
    this.list.hidden = !this.list.hidden;
    this.last.setAttribute('aria-expanded', String(!this.list.hidden));
    if (this.list.hidden) return;
    this.fill();
    this.list.scrollTop = this.list.scrollHeight;
  }
}

const row = ({ channel, text, name }: Line) => [h('b', {}, t(name ?? NAMES[channel])), h('span', {}, ...refs(t(text)))];
