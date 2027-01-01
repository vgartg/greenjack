import { docLink } from './legal';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** The last line of every page: what this is, and the papers about it. */
export const footView = () =>
  h(
    'footer',
    { class: 'foot' },
    h('p', {}, t(S.footFiction), ' ', docLink('fiction', t(S.footMore))),
    h('nav', { 'aria-label': t(S.docs) }, docLink('terms', t(S.footTerms)), docLink('privacy', t(S.footData)), h('a', { href: 'https://github.com/vgartg/greenjack', target: '_blank', rel: 'noopener' }, 'GitHub')),
  );
