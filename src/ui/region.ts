import { cities, cityBefore, cityOf, isOpen, toOpen } from '../cities';
import type { City } from '../cities/types';
import { HEIGHT, WIDTH } from '../city/map';
import { lamps, rankOf, RANKS } from '../marks';
import type { Mission } from '../missions/types';
import type { Progress } from '../progress';
import { paintAerial } from './aerial';
import { Dialog } from './dialog';
import { h } from './dom';
import { t } from './i18n';
import { lampHelp, lampRow } from './lamps';
import { fill, S } from './strings';

export const lampsOf = (progress: Progress, m: Mission) => lamps(progress.get(m.id), !!m.fix);
export const countLamps = (progress: Progress, list: Mission[]) =>
  list.reduce((n, m) => n + lampsOf(progress, m).filter(Boolean).length, 0);

/** Day shift is the training run, so the first city counts from zero. */
export const numberOf = (city: City, index: number) => (city === cities[0] ? index : index + 1);

export const lampWords = (on: boolean[]) =>
  [S.lampDriven, S.lampFixed, S.lampAlone]
    .filter((_, i) => on[i])
    .map((x) => t(x))
    .join(', ') || t(S.lampNone);

const pictures = new Map<string, HTMLCanvasElement>();

/** A small board without labels. Painted once: the city does not change. */
function picture(city: City): HTMLCanvasElement {
  let c = pictures.get(city.id);
  if (!c) {
    const unit = 16;
    c = h('canvas', { width: WIDTH * unit, height: HEIGHT * unit, 'aria-hidden': 'true' });
    const g = c.getContext('2d')!;
    g.scale(unit, unit);
    paintAerial(g, city);
    pictures.set(city.id, c);
  }
  return c;
}

/** All cities in a row, and the missions of the chosen one below. */
export class Region {
  private dialog = new Dialog('region');
  private chosen: City = cities[0];
  private current!: Mission;

  constructor(
    private progress: Progress,
    private onPick: (m: Mission) => void,
  ) {}

  get open() {
    return this.dialog.open;
  }

  show(current: Mission) {
    this.current = current;
    if (!this.open) this.chosen = cityOf(current);
    this.render();
    this.dialog.el.querySelector<HTMLElement>('li [aria-current], .stop[aria-pressed=true]')?.focus({ preventScroll: true });
  }

  private render() {
    const all = cities.flatMap((c) => c.missions);
    const count = countLamps(this.progress, all);
    const rank = rankOf(count);
    const next = RANKS[RANKS.indexOf(rank) + 1];
    this.dialog.show(
      t(S.region),
      h(
        'div',
        { class: 'rank' },
        h('p', {}, h('b', {}, t(rank.name)), ` ${fill(t(S.lampsOf), { n: count, all: all.length * 3 })} `, lampHelp()),
        h('progress', { max: String(next ? next.from - rank.from : 1), value: String(next ? count - rank.from : 1) }),
        h('p', {}, next ? fill(t(S.nextRank), { name: t(next.name), n: next.from - count }) : t(S.topRank)),
      ),
      h('div', { class: 'cities', role: 'group', 'aria-label': t(S.cities) }, ...cities.map((c) => this.stop(c))),
      this.details(this.chosen),
    );
  }

  private stop(city: City): HTMLElement {
    const open = isOpen(city, this.progress.solved);
    return h(
      'button',
      {
        type: 'button',
        class: `stop${open ? '' : ' shut'}`,
        'aria-pressed': String(city === this.chosen),
        onclick: () => {
          this.chosen = city;
          this.render();
          this.dialog.el.querySelector<HTMLElement>('.stop[aria-pressed=true]')?.focus({ preventScroll: true });
        },
      },
      picture(city),
      h('b', {}, t(city.name)),
      h('span', {}, open ? `${countLamps(this.progress, city.missions)}/${city.missions.length * 3}` : t(S.shutShort)),
    );
  }

  private details(city: City): HTMLElement {
    const { progress } = this;
    const before = cityBefore(city);
    const open = isOpen(city, progress.solved);
    const done = before?.missions.filter((m) => progress.solved(m.id)).length ?? 0;
    return h(
      'section',
      { class: 'city' },
      h(
        'div',
        { class: 'about' },
        h('h3', {}, t(city.name)),
        h('p', {}, t(city.about)),
        open || !before ? null : h('p', { class: 'gate' }, fill(t(S.shut), { city: t(before.name), n: done, all: toOpen(before) })),
      ),
      h(
        'ol',
        {},
        ...city.missions.map((m, i) => {
          const on = lampsOf(progress, m);
          const weakness = m.weakness && on[0] ? t(m.weakness.name) : '';
          return h(
            'li',
            {},
            h(
              'button',
              {
                type: 'button',
                disabled: !open,
                'aria-current': m === this.current ? 'true' : undefined,
                onclick: () => {
                  this.dialog.close();
                  this.onPick(m);
                },
              },
              h('b', {}, String(numberOf(city, i))),
              h('span', {}, t(m.title), weakness ? h('small', {}, weakness) : null),
              lampRow(on),
              h('span', { class: 'spoken' }, lampWords(on)),
            ),
          );
        }),
      ),
    );
  }
}
