import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

interface Shown {
  readonly el: HTMLElement;
  enter(): void;
  refresh(): void;
}

const AGAIN = 'greenjack.again';

/**
 * Code that is fetched when it is needed for the first time. After a new version has been put out, its old name is gone
 * from the server: then the page is loaded again, once.
 */
export async function later<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    const got = await load();
    sessionStorage.removeItem(AGAIN);
    return got;
  } catch {
    try {
      if (navigator.onLine && !sessionStorage.getItem(AGAIN)) {
        sessionStorage.setItem(AGAIN, '1');
        location.reload();
      }
    } catch {
      /* private mode: the player can reload it */
    }
    return null;
  }
}

/** A page most visits never open. */
export class LazyPage<T extends Shown = Shown> {
  readonly el = h('div', { class: 'lazy', hidden: true });
  private page: T | null = null;
  private coming: Promise<T | null> | null = null;

  constructor(
    readonly match: (hash: string) => boolean,
    private load: () => Promise<T>,
  ) {}

  /** Null if the network has let us down. The next try starts anew. */
  fetch(): Promise<T | null> {
    return (this.coming ??= later(this.load).then((page) => {
      if (page) this.el.replaceChildren(page.el);
      else this.coming = null;
      return (this.page = page);
    }));
  }

  /** Resolves when it is there. */
  async enter() {
    const page = this.page ?? (await this.fetch());
    if (page && !this.el.hidden) page.enter();
  }

  refresh() {
    this.page?.refresh();
  }
}

/** A part of a page that comes a moment after the rest. The player may be in the middle of a run, so the page is never loaded again for it: there is a key instead. */
export function partLater(load: () => Promise<HTMLElement | null>): HTMLElement {
  const box = h('div', { class: 'later' });
  load().then(
    (el) => el && box.replaceWith(el),
    () => box.replaceChildren(h('p', { class: 'note' }, `${t(S.partGone)} `, h('button', { type: 'button', class: 'mini', onclick: () => location.reload() }, t(S.partReload)))),
  );
  return box;
}
