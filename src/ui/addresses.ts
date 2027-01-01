import type { DocId } from '../legal/titles';
import { DOCS } from '../legal/titles';
import type { Mission } from '../missions/types';

/** Addresses of pages, apart from the pages: their code comes later. */
export const PAPER = '#paper';
export const paperHash = (m: Mission) => `${PAPER}/${m.id}`;
export const SHELF = '#players';
export const EDITOR = '#new';
export const levelHash = (slug: string) => `#m/${slug}`;
export const slugIn = (hash: string) => /^#m\/([a-z0-9]{12})$/.exec(hash)?.[1] ?? null;
export const isDoc = (hash: string): DocId | null => DOCS.find((d) => hash === `#${d}`) ?? null;
