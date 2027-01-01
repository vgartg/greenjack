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
  const date = new Date(TERMS.slice(0, 10)).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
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

/** Two ticks, neither made in advance: that is what the law asks for. */
export function consentBoxes(): Boxes {
  const error = h('p', { class: 'error', role: 'alert' });
  const box = (...text: (Node | string)[]) => {
    const input = h('input', { type: 'checkbox', required: true });
    input.addEventListener('change', () => {
      if (input.checked) el.classList.remove('bad');
      if (both.every((b) => b.input.checked)) error.textContent = '';
    });
    const el = h('label', { class: 'tick' }, input, h('span', {}, ...text));
    return { input, el };
  };
  const both = [
    box(`${t(S.tickTerms)} `, docLink('terms', t(S.tickTermsDoc)), ` ${t(S.and)} `, docLink('privacy', t(S.tickPolicyDoc))),
    box(`${t(S.tickData)} `, docLink('consent', t(S.tickDataDoc))),
  ];
  return {
    el: h('fieldset', { class: 'ticks' }, h('legend', { class: 'spoken' }, t(S.docs)), ...both.map((b) => b.el), h('small', {}, t(S.nameSeen)), error),
    read() {
      const missing = both.filter((b) => !b.input.checked);
      for (const b of missing) b.el.classList.add('bad');
      error.textContent = missing.length ? t(S.errConsent) : '';
      missing[0]?.input.focus();
      return missing.length ? null : { terms: true, data: true };
    },
  };
}
