import { h } from './dom';
import { t } from './i18n';
import type { Sound } from './sound';
import { S } from './strings';

/** The loudspeaker in the header. It opens a slider, and the far left end of the slider is silence. */
export class Volume {
  readonly el = h('div', { class: 'volume' });
  private key = h('button', { type: 'button', class: 'sound', 'aria-haspopup': 'true', onclick: (e: MouseEvent) => this.press(!e.detail) }, h('i', {}));
  private slider = h('input', { type: 'range', min: '0', max: '100', step: '5' });
  private number = h('output', {});
  private mute = h('button', { type: 'button', class: 'mini' });
  private panel = h('div', { class: 'volume-panel', role: 'group' }, this.slider, this.number, this.mute);

  constructor(private sound: Sound) {
    this.panel.hidden = true;
    this.el.append(this.key, this.panel);
    this.slider.addEventListener('input', () => {
      this.sound.setLevel(Number(this.slider.value) / 100);
      this.render();
    });
    // Something to judge it by.
    this.slider.addEventListener('change', () => this.sound.sample());
    this.mute.addEventListener('click', () => {
      this.sound.toggle();
      this.render();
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

  private press(byKeyboard: boolean) {
    const open = !!this.panel.hidden;
    // Whoever reaches for a silent loudspeaker wants to hear something.
    if (open && !this.sound.on) this.sound.toggle();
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
    this.number.textContent = `${now}%`;
    this.mute.textContent = t(on ? S.soundOff : S.soundOn);
  }
}
