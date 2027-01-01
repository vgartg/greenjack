import { h } from './dom';
import { t } from './i18n';
import type { Sound } from './sound';
import { S } from './strings';

/** The loudspeaker in the header. Pointing at it opens a fader, and the bottom of the fader is silence. */
export class Volume {
  readonly el = h('div', { class: 'volume' });
  private key = h('button', { type: 'button', class: 'sound', 'aria-haspopup': 'true', onclick: (e: MouseEvent) => this.press(!e.detail) }, h('i', {}));
  private slider = h('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-orientation': 'vertical' });
  private leaving = 0;
  private panel = h('div', { class: 'volume-panel', role: 'group' }, this.slider);

  constructor(private sound: Sound) {
    this.panel.hidden = true;
    this.el.append(this.key, this.panel);
    this.slider.addEventListener('input', () => {
      this.sound.setLevel(Number(this.slider.value) / 100);
      this.render();
    });
    // Something to judge it by.
    this.slider.addEventListener('change', () => this.sound.sample());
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

  private press(byKeyboard: boolean) {
    // Under a mouse it is open already and stays so.
    const open = !!this.panel.hidden || (!byKeyboard && matchMedia('(hover: hover)').matches);
    this.show(open);
    this.render();
    if (open && byKeyboard) this.slider.focus({ preventScroll: true });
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
