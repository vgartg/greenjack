import { load, store } from '../storage';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

const MIN = 24;
const MAX = 70;
const START = 34;

/** The bar between the board and the desk. The width is kept in percent of the window. */
export function splitter(): HTMLElement {
  const bar = h('div', {
    class: 'splitter',
    role: 'separator',
    tabindex: '0',
    'aria-orientation': 'vertical',
    'aria-label': t(S.resize),
    'aria-valuemin': String(MIN),
    'aria-valuemax': String(MAX),
  });
  let width = START;
  const set = (next: number, keep = true) => {
    width = Math.round(Math.min(MAX, Math.max(MIN, next)) * 10) / 10;
    document.documentElement.style.setProperty('--desk-width', `${width}vw`);
    bar.setAttribute('aria-valuenow', String(Math.round(width)));
    if (!keep) return;
    store('desk', String(width));
  };
  set(Number(load('desk')) || START, false);
  bar.addEventListener('pointerdown', (e) => {
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('held');
  });
  bar.addEventListener('pointermove', (e) => {
    if (bar.hasPointerCapture(e.pointerId)) set(((innerWidth - e.clientX) / innerWidth) * 100);
  });
  bar.addEventListener('lostpointercapture', () => bar.classList.remove('held'));
  bar.addEventListener('dblclick', () => set(START));
  bar.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowLeft' ? 2 : e.key === 'ArrowRight' ? -2 : 0;
    if (!step) return;
    e.preventDefault();
    set(width + step);
  });
  return bar;
}
