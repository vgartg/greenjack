/** The lowest board that can still be read. */
const LEAST = 215;

/**
 * The board takes whatever height the window has left, so that the page beside the desk never scrolls.
 * Everything else in the column is measured, because its height depends on the language, the width and the devices of a mission.
 */
export class Fit {
  private rest = 0;
  private panel: HTMLElement;
  private keys: HTMLElement;

  constructor(
    private main: HTMLElement,
    private around: HTMLElement[],
  ) {
    this.panel = main.querySelector('.panel')!;
    this.keys = main.querySelector('.keys')!;
    const seen = new ResizeObserver(() => this.measure());
    for (const el of [...around, this.keys, main.querySelector('.sill')!]) seen.observe(el);
    addEventListener('resize', () => this.afresh());
  }

  /** Another mission or another window. In between the board only gives way: a shorter line of text must not make it jump. */
  afresh() {
    this.rest = 0;
    this.measure();
  }

  private measure() {
    if (this.main.hidden) return;
    const high = (s: string) => this.panel.querySelector<HTMLElement>(s)!.offsetHeight;
    const { paddingTop, paddingBottom, rowGap } = getComputedStyle(this.panel);
    const need = [paddingTop, paddingBottom, rowGap].reduce((n, x) => n + (parseFloat(x) || 0), 0) + high('.frame') - high('.scroll') - high('.wall') + this.keys.offsetHeight + this.around.reduce((n, el) => n + el.offsetHeight, 0);
    if (need <= this.rest) return;
    this.rest = need;
    // A board nobody can read is worse than a page that scrolls.
    const most = Math.max(600, innerHeight) - LEAST;
    // One more for the fractions that every height is rounded by.
    this.panel.style.setProperty('--rest', `${Math.min(most, Math.ceil(need) + 1)}px`);
  }
}
