import { cities, cityOf, missions, siteOf } from '../cities';
import type { Mission } from '../missions/types';
import type { Progress } from '../progress';
import { chapterOf, storyOf } from '../story';
import { h } from './dom';
import { getLang, t } from './i18n';
import { numberOf } from './region';
import { Page } from './page';
import { paintPhoto, SIZE } from './photo';
import { fill, S } from './strings';

export const PAPER = '#paper';
export const paperHash = (m: Mission) => `${PAPER}/${m.id}`;

/** The picture of an issue. The same every time it is opened. */
function photo(m: Mission): HTMLCanvasElement {
  const { photo: subject, caption } = storyOf(m)!;
  const { look } = siteOf(m);
  const canvas = h('canvas', { width: SIZE[0], height: SIZE[1], role: 'img', 'aria-label': t(caption) });
  // A time in the caption is the time on the picture.
  const time = /\d?\d:\d\d/.exec(caption.ru)?.[0];
  const seed = [...m.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  const hour = time ? Number(time.split(':')[0]) : null;
  const light = hour === null ? look.light : hour < 6 || hour >= 22 ? 'night' : hour >= 18 ? 'dusk' : 'day';
  const paint = () => paintPhoto(canvas, { subject, light, snow: !!look.snow, seed, time });
  paint();
  // Words on a tram or a board need the fonts of the page.
  if (document.fonts.status !== 'loaded') void document.fonts.ready.then(paint);
  return canvas;
}

/** The papers of all towns. An issue comes out when its mission is done. */
export class PaperPage extends Page {
  constructor(
    private progress: Progress,
    private onPick: (m: Mission) => void,
  ) {
    super();
  }

  match = (hash: string) => hash === PAPER || hash.startsWith(`${PAPER}/`);

  enter() {
    this.refresh();
  }

  refresh() {
    const out = this.issues;
    const open = out.find((m) => paperHash(m) === location.hash);
    if (open) this.issue(open, out);
    else this.archive(out);
  }

  private get issues() {
    return missions.filter((m) => this.progress.solved(m.id) && storyOf(m));
  }

  private archive(out: Mission[]) {
    this.fill(
      t(S.paperTitle),
      h('p', { class: 'note' }, out.length ? fill(t(S.paperHow), { n: out.length, all: missions.length }) : t(S.paperNone)),
      ...cities
        .filter((c) => c.missions.some((m) => out.includes(m)))
        .map((c) =>
          h(
            'section',
            { class: 'issues' },
            h('h3', {}, t(chapterOf(c.missions[0])!.paper), h('small', {}, t(c.name))),
            h('ul', {}, ...c.missions.filter((m) => out.includes(m)).map((m) => h('li', {}, h('a', { href: paperHash(m) }, h('b', {}, t(storyOf(m)!.head)), h('small', {}, t(m.title)))))),
          ),
        ),
    );
  }

  private issue(m: Mission, out: Mission[]) {
    const story = storyOf(m)!;
    const city = cityOf(m);
    const at = out.indexOf(m);
    const beside = (other: Mission | undefined, name: (typeof S)['paperPrev']) => other && h('a', { class: 'mini', href: paperHash(other) }, t(name));
    const number = missions.indexOf(m) + 101;
    this.fill(
      t(S.paper),
      h(
        'article',
        { class: 'sheet', lang: getLang() },
        h('div', { class: 'masthead' }, h('p', {}, fill(t(S.paperIssue), { n: number })), h('p', { class: 'paper-name' }, t(chapterOf(m)!.paper)), h('p', {}, t(S.paperPrice))),
        h('h3', {}, t(story.head)),
        h('figure', {}, photo(m), h('figcaption', {}, `${t(story.caption)}. `, story.photo !== 'screen' && h('span', {}, t(S.paperPhoto)))),
        h('p', { class: 'news' }, t(story.news)),
        h('aside', {}, h('h4', {}, t(S.paperTalk)), h('p', {}, t(story.talk))),
      ),
      h(
        'nav',
        { class: 'turn', 'aria-label': t(S.paperAll) },
        beside(out[at - 1], S.paperPrev) ?? null,
        h('a', { class: 'mini', href: PAPER }, t(S.paperAll)),
        beside(out[at + 1], S.paperNext) ?? null,
        h('button', { type: 'button', class: 'mini', onclick: () => this.onPick(m) }, `${t(S.paperAgain)}: ${numberOf(city, city.missions.indexOf(m))}. ${t(m.title)}`),
      ),
    );
  }
}
