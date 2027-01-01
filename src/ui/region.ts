import type { Account } from '../account';
import { LEVELS } from '../cases/levels';
import { cities, cityBefore, cityOf, gradeOf, grades, isOpen, toOpen, watch } from '../cities';
import type { City } from '../cities/types';
import { daily } from '../daily';
import { dayOfMonth } from '../daily/days';
import { weekly } from '../daily/weekly';
import { HEIGHT, WIDTH } from '../city/map';
import { lamps, rankOf, RANKS } from '../marks';
import type { Mission } from '../missions/types';
import type { Progress } from '../progress';
import { paintAerial } from './aerial';
import { Dialog } from './dialog';
import { h } from './dom';
import { t } from './i18n';
import { lampHelp, lampRow } from './lamps';
import { freeHash, towns } from '../sandbox';
import { chapterOf } from '../story';
import { PAPER, SHELF, SKILLS } from './addresses';
import { fill, S } from './strings';
import { tableView, untilMonday, untilNext, weekView } from './table';

export const lampsOf = (progress: Progress, m: Mission) => lamps(progress.get(m.id), m);
export const countLamps = (progress: Progress, list: Mission[]) =>
  list.reduce((n, m) => n + lampsOf(progress, m).filter(Boolean).length, 0);

/** Day shift is the training run, so the first city counts from zero. */
export const numberOf = (city: City, index: number) => (city.id === 'weekly' ? '★' : city.id === 'daily' ? dayOfMonth(city.missions[index].day!) : city === cities[0] ? index : index + 1);

/** The city on the plate: the days have one of their own. */
export const townOf = (m: Mission): City => (m.day ? daily() : m.week ? weekly() : m.level ? guestTown(m) : cityOf(m));

let guest: City | null = null;
/** A mission of a player stands alone in a city of its own. */
function guestTown(m: Mission): City {
  if (guest?.missions[0] !== m) guest = { ...m.site!, id: 'players', name: m.free ? m.title : S.levelsShort, about: S.levelsAbout, missions: [m] };
  return guest!;
}

export const lampWords = (on: boolean[], m: Mission) =>
  [m.case ? S.lampFound : S.lampDriven, m.case ? S.lampFixed : S.lampQuiet, S.lampAlone]
    .filter((_, i) => on[i])
    .map((x) => t(x))
    .join(', ') || t(S.lampNone);

const pictures = new Map<string, HTMLCanvasElement>();

/** A small board without labels. Painted once: the city does not change. */
function picture(city: City): HTMLCanvasElement {
  // Tomorrow's shift has another map.
  const key = city.id === 'daily' || city.id === 'weekly' ? city.missions.at(-1)!.id : city.id;
  let c = pictures.get(key);
  if (!c) {
    const unit = 16;
    c = h('canvas', { width: WIDTH * unit, height: HEIGHT * unit, 'aria-hidden': 'true' });
    const g = c.getContext('2d')!;
    g.scale(unit, unit);
    paintAerial(g, city);
    pictures.set(key, c);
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
    private account: Account,
    private onSignIn: () => void,
  ) {}

  get open() {
    return this.dialog.open;
  }

  /** `on` is the town to begin with: the shift of the day or the mission of the week, whatever is being played. */
  show(current: Mission, on?: City) {
    this.current = current;
    if (on) this.chosen = on;
    else if (!this.open) this.chosen = current.level ? cities[0] : townOf(current);
    else this.chosen = this.now(this.chosen);
    if (!this.open) this.load();
    this.render();
    this.dialog.el.querySelector<HTMLElement>('li [aria-current], .stop[aria-pressed=true]')?.focus({ preventScroll: true });
  }

  /** Something has changed behind the open sheet: the focus stays where it is. */
  refresh() {
    const at = document.activeElement;
    const keep = at?.closest('li') ? 'li [aria-current]' : at?.matches('.close') ? '.close' : '.stop[aria-pressed=true]';
    this.chosen = this.now(this.chosen);
    this.render();
    this.dialog.el.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true });
  }

  /** After midnight the sheet may still be open. */
  private now(city: City) {
    return city.id === 'daily' ? daily() : city.id === 'weekly' ? weekly() : city;
  }

  private load() {
    if (this.chosen.id === 'daily') this.account.loadTable();
    if (this.chosen.id === 'weekly') void this.account.loadWeek();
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
      h('div', { class: 'cities', role: 'group', 'aria-label': t(S.cities) }, ...grades.map((g, i) =>
          h('div', { class: 'grade', role: 'group', 'aria-label': t(g.name), 'data-size': String(g.cities.length) }, h('p', {}, h('b', {}, String(i + 1)), ` ${t(g.name)}`), h('div', {}, ...g.cities.map((c) => this.stop(c)))),
        ),
      ),
      h('div', { class: 'cities wide', role: 'group', 'aria-label': t(S.moreWork) }, this.stop(daily()), this.stop(weekly()), this.stop(watch)),
      this.details(this.chosen),
      h('nav', { class: 'more-pages' }, this.page(freeHash((towns.find((c) => c === this.chosen) ?? towns[0]).id), t(S.free), t(S.freeAbout)), this.page(PAPER, t(S.paperTitle), fill(t(S.paperHow), { n: all.filter((m) => this.progress.solved(m.id)).length, all: all.length })), this.page(SKILLS, t(S.skillMap), t(S.skillMapAbout)), this.account.state !== 'none' && this.page(SHELF, t(S.levels), t(S.levelsMake))),
    );
  }

  private page(hash: string, name: string, more: string) {
    return h('a', { href: hash, onclick: () => this.dialog.close() }, h('b', {}, name), h('small', {}, more));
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
          this.load();
          this.render();
          this.dialog.el.querySelector<HTMLElement>('.stop[aria-pressed=true]')?.focus({ preventScroll: true });
        },
      },
      picture(city),
      h('b', {}, t(city.name)),
      city.id === 'daily' && h('small', {}, untilNext()),
      city.id === 'weekly' && h('small', {}, untilMonday()),
      h('span', {}, open ? `${countLamps(this.progress, city.missions)}/${city.missions.length * 3}` : t(S.shutShort)),
    );
  }

  private todayKey(m: Mission) {
    return h(
      'button',
      {
        type: 'button',
        class: 'key',
        onclick: () => {
          this.dialog.close();
          this.onPick(m);
        },
      },
      t(this.progress.solved(m.id) ? S.openAgain : m.week ? S.openWeek : S.openShift),
    );
  }

  private details(city: City): HTMLElement {
    const { progress } = this;
    const before = cityBefore(city);
    const open = isOpen(city, progress.solved);
    const made = city.id === 'daily' || city.id === 'weekly';
    const done = before?.missions.filter((m) => progress.solved(m.id)).length ?? 0;
    return h(
      'section',
      { class: 'city' },
      h(
        'div',
        { class: 'about' },
        h('h3', {}, t(city.name)),
        h('p', {}, t(city.about)),
        made || city === watch ? null : h('p', { class: 'knows' }, h('b', {}, fill(t(S.gradeOf), { n: gradeOf(city) + 1, all: grades.length })), ` ${t(grades[gradeOf(city)].knows)}`),
        open && !made ? h('p', { class: 'intro' }, t(chapterOf(city.missions[0])!.intro)) : null,
        open || !before ? null : h('p', { class: 'gate' }, fill(t(S.shut), { city: t(before.name), n: done, all: toOpen(before) })),
        made && this.todayKey(city.missions.at(-1)!),
      ),
      city.id === 'daily' && tableView(this.account, this.onSignIn),
      city.id === 'weekly' && weekView(this.account, this.onSignIn),
      city.id !== 'weekly' && h(
        'ol',
        {},
        ...city.missions.flatMap((m, i) => {
          const on = lampsOf(progress, m);
          const weakness = m.weakness && on[0] ? t(m.weakness.name) : '';
          const level = m.case && m.case.level !== city.missions[i - 1]?.case?.level ? LEVELS[m.case.level] : null;
          const item = h(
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
              h('span', { class: 'spoken' }, lampWords(on, m)),
            ),
          );
          return level ? [h('li', { class: 'level' }, h('b', {}, t(level.name)), h('span', {}, t(level.how))), item] : [item];
        }),
      ),
    );
  }
}
