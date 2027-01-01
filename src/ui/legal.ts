import type { Ticks } from '../account';
import { titles, type DocId } from '../legal/titles';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** Opens beside the game: nobody should lose what they have typed to read a document. */
export const docLink = (id: DocId, text = t(titles[id])) => h('a', { href: `#${id}`, target: '_blank', rel: 'noopener' }, text);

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
