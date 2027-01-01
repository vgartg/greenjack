import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** One's own page, for a guest too. */
export const ME = '#me';
export const playerHash = (handle: string) => `#p/${handle}`;
/** A name in a table, and the way to the page if there is one. */
export const nameOf = (name: string | null, handle: string | null, me: boolean) => {
  const text = (name ?? t(S.nameless)) + (me ? ` (${t(S.you)})` : '');
  return handle ? h('a', { href: playerHash(handle) }, text) : text;
};
export const isPlayer = (hash: string) => hash === ME || /^#p\/[a-z0-9]{12}$/.test(hash);
