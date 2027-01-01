import type { Ticks } from '../account';
import { DOCS, docs, type DocId } from '../legal/docs';
import { TERMS } from '../legal/version';
import { h } from './dom';
import { getLang, t } from './i18n';
import { S } from './strings';

/** Opens beside the game: nobody should lose what they have typed to read a document. */
export const docLink = (id: DocId, text = t(docs[id].title)) => h('a', { href: `#${id}`, target: '_blank', rel: 'noopener' }, text);

export const isDoc = (hash: string): DocId | null => DOCS.find((d) => hash === `#${d}`) ?? null;

export function docView(id: DocId): HTMLElement {
  const date = new Date(TERMS).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return h(
    'article',
    { class: 'doc' },
    h('p', { class: 'note' }, `${t(S.docSince)} ${date}`),
    ...docs[id].parts.map(([head, ...rest]) => h('section', {}, h('h3', {}, t(head)), ...rest.map((p) => h('p', {}, t(p))))),
    h('nav', { class: 'doc-nav', 'aria-label': t(S.docs) }, ...DOCS.filter((d) => d !== id).map((d) => h('a', { href: `#${d}` }, t(docs[d].title)))),
  );
}

export interface Boxes {
  el: HTMLElement;
  /** Null while one that is needed is missing, and then it says so. */
  read(): Ticks | null;
}

/** Three ticks, none of them made in advance: that is what the law asks for. One key ticks them all. */
export function consentBoxes(): Boxes {
  const error = h('p', { class: 'error', role: 'alert' });
  const box = (need: boolean, ...text: (Node | string)[]) => {
    const input = h('input', { type: 'checkbox', required: need });
    input.addEventListener('change', () => {
      if (input.checked) el.classList.remove('bad');
    });
    const el = h('label', { class: 'tick' }, input, h('span', {}, ...text));
    return { input, el };
  };
  const terms = box(true, `${t(S.tickTerms)} `, docLink('terms', t(S.tickTermsDoc)), ` ${t(S.and)} `, docLink('privacy', t(S.tickPolicyDoc)));
  const data = box(true, `${t(S.tickData)} `, docLink('consent', t(S.tickDataDoc)));
  const show = box(false, `${t(S.tickShow)} `, docLink('publish', t(S.tickShowDoc)));
  const all = [terms, data, show];
  const every = h('button', { type: 'button', class: 'mini' }, t(S.tickAll));
  every.addEventListener('click', () => {
    for (const b of all) {
      b.input.checked = true;
      b.el.classList.remove('bad');
    }
    error.textContent = '';
  });
  return {
    el: h('fieldset', { class: 'ticks' }, h('legend', { class: 'spoken' }, t(S.docs)), terms.el, data.el, show.el, h('div', { class: 'tick-foot' }, every, h('small', {}, t(S.tickShowNote))), error),
    read() {
      const missing = [terms, data].filter((b) => !b.input.checked);
      for (const b of missing) b.el.classList.add('bad');
      error.textContent = missing.length ? t(S.errConsent) : '';
      missing[0]?.input.focus();
      return missing.length ? null : { terms: true, data: true, show: show.input.checked };
    },
  };
}
