import { isOwed } from '../marks';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/old-standard-tt/cyrillic-700.css';
import { cities, cityOf, missions, siteOf } from '../cities';
import type { Mission } from '../missions/types';
import { newsOf, numberOfIssue, paperOf } from '../press';
import type { Progress } from '../progress';
import { chapterOf, storyOf } from '../story';
import { PAPER, paperHash } from './addresses';
import { h } from './dom';
import { getLang, t } from './i18n';
import { Page } from './page';
import './paper.css';
import { paintPhoto, SIZE } from './photo';
import { numberOf } from './region';
import { fill, S } from './strings';

/** The picture of an issue. The same every time it is opened. */
function photo(m: Mission): HTMLCanvasElement {
  const { photo: subject } = storyOf(m)!;
  const { caption } = newsOf(m)!;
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

/** The day on the folio line: a paper of this world has no year. */
function dayOf(m: Mission): string {
  const text = new Intl.DateTimeFormat(getLang() === 'ru' ? 'ru' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(newsOf(m)!.date));
  return text[0].toUpperCase() + text.slice(1);
}

function nameplate(m: Mission) {
  const name = t(chapterOf(m)!.paper);
  const el = h('p', { class: 'nameplate' }, name);
  el.style.setProperty('--long', String(name.length));
  return el;
}

const VOWEL = '[аеёиоуыэюя]';
const SOUND = '[бвгджзклмнпрстфхцчшщ]';
const BREAKS = [`([йьъ])([а-я]{2})`, `(${VOWEL})(${VOWEL}[а-я])`, `(${VOWEL}${SOUND})(${SOUND}${VOWEL})`, `(${SOUND}${VOWEL})(${SOUND}${VOWEL})`, `(${VOWEL}${SOUND})(${SOUND}{2}${VOWEL})`, `(${VOWEL}${SOUND}{2})(${SOUND}{2}${VOWEL})`].map((x) => new RegExp(x, 'gi'));
/** Places where a Russian word may be parted. Browsers know how to part English, but seldom Russian. */
const parted = (text: string) => (getLang() !== 'ru' ? text : text.replace(/[а-яё]{6,}/gi, (w) => w.slice(0, 1) + BREAKS.reduce((x, re) => x.replace(re, '$1\u00ad$2').replace(re, '$1\u00ad$2'), w.slice(1, -1)).replace(/^\u00ad|\u00ad(?=.?$)/g, '') + w.slice(-1)));

/** The papers of all towns. An issue comes out when its mission is done. */
export class PaperPage extends Page {
  constructor(
    private progress: Progress,
    private onPick: (m: Mission) => void,
    private onFix: (m: Mission) => void,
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
    return missions.filter((m) => this.progress.solved(m.id) && newsOf(m));
  }

  /** The file of back issues, paper by paper. */
  private archive(out: Mission[]) {
    this.fill(
      t(S.paperTitle),
      h('p', { class: 'note' }, out.length ? fill(t(S.paperHow), { n: out.length, all: missions.length }) : t(S.paperNone)),
      ...cities.map((c) => {
        const own = c.missions.filter((m) => out.includes(m));
        if (!own.length) return null;
        return h(
          'section',
          { class: `issues face-${paperOf(own[0]).face}`, 'data-town': c.id },
          h('h3', {}, t(chapterOf(own[0])!.paper)),
          h('ol', {}, ...own.map((m) => h('li', {}, h('span', {}, dayOf(m)), h('a', { href: paperHash(m) }, t(newsOf(m)!.head)), h('small', {}, t(m.title))))),
        );
      }),
    );
  }

  private issue(m: Mission, out: Mission[]) {
    const city = cityOf(m);
    const paper = paperOf(m);
    const { head, deck, text, caption } = newsOf(m)!;
    const { idle } = chapterOf(m)!;
    const at = out.indexOf(m);
    const nth = city.missions.indexOf(m);
    const beside = (other: Mission | undefined, name: (typeof S)['paperPrev']) => other && h('a', { class: 'mini', href: paperHash(other) }, t(name));
    // What else is in the paper: what came out before it, the newest first.
    const near = missions.slice(0, missions.indexOf(m)).filter((x) => out.includes(x)).slice(-3).reverse();
    const [lead, ...rest] = t(text).split('¶');
    const ads = h('section', { class: 'ads' }, h('h4', { class: 'rubric' }, t(S.paperAds)), h('div', {}, ...paper.ads.map((_, i) => h('p', {}, t(paper.ads[(i + nth) % paper.ads.length])))));
    this.fill(
      t(S.paper),
      h(
        'article',
        { class: `sheet face-${paper.face}`, 'data-town': city.id, lang: getLang() },
        h(
          'header',
          {},
          h('div', { class: 'ear' }, h('h4', {}, t(S.paperWeather)), h('p', {}, t(paper.weather[nth % paper.weather.length]))),
          h('div', { class: 'plate' }, nameplate(m), h('p', { class: 'motto' }, t(paper.motto))),
          h('p', { class: 'ear right' }, fill(t(S.paperSince), { year: paper.since })),
        ),
        h('p', { class: 'folio' }, h('span', {}, dayOf(m)), h('span', {}, fill(t(S.paperIssue), { n: numberOfIssue(m).toLocaleString(getLang() === 'ru' ? 'ru' : 'en') })), h('span', {}, fill(t(S.paperPrice), { price: t(paper.price) }))),
        h(
          'div',
          { class: 'front' },
          h(
            'section',
            { class: 'lead' },
            h('h3', {}, t(head)),
            h('p', { class: 'deck' }, t(deck)),
            h('figure', {}, photo(m), h('figcaption', {}, `${t(caption)}. `, storyOf(m)!.photo !== 'screen' && h('span', {}, t(S.paperPhoto)))),
            h('div', { class: 'text' }, h('p', { class: 'by' }, t(paper.by[nth % paper.by.length])), h('p', { class: 'first' }, parted(lead)), ...rest.map((p) => h('p', {}, parted(p)))),
          ),
          h(
            'div',
            { class: 'side' },
            near.length > 0 &&
              h(
                'section',
                {},
                h('h4', { class: 'rubric' }, t(S.paperBrief)),
                ...near.map((x) => h('div', { class: 'brief' }, h('h5', {}, h('a', { href: paperHash(x) }, t(newsOf(x)!.head))), h('p', {}, `${t(newsOf(x)!.deck)}.`))),
              ),
            h('section', { class: 'letters' }, h('h4', { class: 'rubric' }, t(S.paperTalk)), h('p', {}, t(storyOf(m)!.talk)), near.length > 0 && h('p', {}, t(idle[nth % idle.length]))),
            // The first paper has no earlier news, so its column is filled with notices.
            !near.length && ads,
          ),
        ),
        near.length > 0 && ads,
        h('p', { class: 'imprint' }, `${t(paper.office)} ${t(S.paperFiction)}`),
      ),
      h(
        'nav',
        { class: 'turn', 'aria-label': t(S.paperAll) },
        beside(out[at - 1], S.paperPrev) ?? null,
        h('a', { class: 'mini', href: PAPER }, t(S.paperAll)),
        beside(out[at + 1], S.paperNext) ?? null,
        isOwed(m, this.progress.get(m.id)) && h('button', { type: 'button', class: 'key', onclick: () => this.onFix(m) }, t(S.paperFix)),
        h('button', { type: 'button', class: 'mini', onclick: () => this.onPick(m) }, `${t(S.paperAgain)}: ${numberOf(city, nth)}. ${t(m.title)}`),
      ),
    );
  }
}
