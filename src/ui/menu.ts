import { Dialog } from './dialog';
import { h } from './dom';
import { t, type Text } from './i18n';
import { S } from './strings';

/** Somewhere else to go: a page of its own or a sheet. */
export interface Place {
  name: Text;
  about: Text;
  /** How things stand there, in a word or two. */
  state?: string;
  to: string | (() => void);
}

export interface Shelf {
  name: Text;
  places: Place[];
}

function placeKey({ name, about, state, to }: Place, leave: () => void): HTMLElement {
  const inside = [h('b', {}, t(name)), state ? h('i', {}, state) : null, h('small', {}, t(about))];
  return typeof to === 'string'
    ? h('a', { href: to, onclick: leave }, ...inside)
    : h(
        'button',
        {
          type: 'button',
          onclick: () => {
            leave();
            to();
          },
        },
        ...inside,
      );
}

/** Everything there is besides the missions of the towns, one key away from any place. */
export class Menu {
  private dialog = new Dialog('menu');

  constructor(private shelves: () => Shelf[]) {}

  get open() {
    return this.dialog.open;
  }

  show() {
    this.dialog.show(
      t(S.menu),
      ...this.shelves().map((shelf) => h('section', {}, h('h3', {}, t(shelf.name)), h('div', { class: 'places' }, ...shelf.places.map((p) => placeKey(p, () => this.dialog.close()))))),
    );
  }
}

/** The same places in one line, above the towns. */
export const placeRow = (shelves: Shelf[], leave: () => void) =>
  h(
    'nav',
    { class: 'place-row', 'aria-label': t(S.menu) },
    ...shelves.flatMap((s) => s.places).map((p) =>
      typeof p.to === 'string'
        ? h('a', { href: p.to, title: t(p.about), onclick: leave }, t(p.name))
        : h('button', { type: 'button', title: t(p.about), onclick: () => (leave(), (p.to as () => void)()) }, t(p.name)),
    ),
  );
