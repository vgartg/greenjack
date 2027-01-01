import { h } from './dom';
import { t } from './i18n';
import type { Sound } from './sound';
import { S } from './strings';

/** The loudspeaker in the header. A click switches it off and on again, pointing at it opens a fader. */
export class Volume {
  readonly el = h('div', { class: 'volume' });
  private key = h('button', { type: 'button', class: 'sound', 'aria-haspopup': 'true', onclick: (e: MouseEvent) => this.press(!e.detail) }, h('i', {}));
  private slider = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-orientation': 'vertical' });
  private leaving = 0;
  private panel = h('div', { class: 'volume-panel', role: 'group' }, this.slider);

  /** Where the handle stood before it was pulled. */
  private before = 0;

  constructor(private sound: Sound) {
    this.before = sound.level;
    this.panel.hidden = true;
    this.el.append(this.key, this.panel);
    this.slider.addEventListener('input', () => {
      this.sound.setLevel(Number(this.slider.value) / 100);
      this.render();
    });
    // Something to judge it by.
    this.slider.addEventListener('change', () => {
      // Pulled down to silence, it went past every quiet level on the way. None of them was meant.
      if (!this.sound.on) this.sound.keep(this.before);
      this.before = this.sound.level;
      this.sound.sample();
    });
    // Tab leads from the loudspeaker to the fader.
    this.key.addEventListener('focus', () => this.key.matches(':focus-visible') && this.show(true));
    // A mouse only has to come near. A finger has nothing to hover with and taps.
    this.el.addEventListener('pointerenter', (e) => {
      clearTimeout(this.leaving);
      if (e.pointerType === 'mouse') this.show(true);
    });
    this.el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.leave();
    });
    // Whoever lets go of the handle somewhere else has left as well.
    addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && !this.panel.hidden && !this.el.matches(':hover')) this.leave();
    });
    addEventListener('pointerdown', (e) => {
      if (!this.el.contains(e.target as Node)) this.show(false);
    });
    this.el.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !this.el.contains(e.relatedTarget as Node)) this.show(false);
    });
    this.el.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.panel.hidden) return;
      e.stopPropagation();
      this.show(false);
      this.key.focus();
    });
    this.render();
  }

  private leave() {
    clearTimeout(this.leaving);
    this.leaving = window.setTimeout(() => !this.el.matches(':hover, :active') && this.show(false), 250);
  }

  /** Off, and the next time back to where it was. Only a finger has to open the fader first, for a mouse it is open already. */
  private press(byKeyboard: boolean) {
    if (this.panel.hidden && !byKeyboard) return this.show(true);
    this.sound.toggle();
    this.render();
  }

  private show(open: boolean) {
    this.panel.hidden = !open;
    this.key.setAttribute('aria-expanded', String(open));
  }

  render() {
    const { on, level } = this.sound;
    const now = on ? Math.round(level * 100) : 0;
    this.key.classList.toggle('on', on);
    this.key.classList.toggle('low', !!on && level < 0.45);
    this.key.setAttribute('aria-label', `${t(S.volume)}: ${on ? `${now}%` : t(S.silent)}`);
    this.key.title = t(S.volume);
    this.panel.setAttribute('aria-label', t(S.volume));
    this.slider.setAttribute('aria-label', t(S.volume));
    this.slider.value = String(now);
    this.slider.style.setProperty('--at', `${now}%`);
    this.slider.setAttribute('aria-valuetext', on ? `${now}%` : t(S.silent));
  }
}
