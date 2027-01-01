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
/** A mission of the game, for a link in an article or under a video. */
const GO = '#go/';
export const missionHash = (m: Mission) => GO + m.id;
export const missionIn = (hash: string) => (hash.startsWith(GO) ? hash.slice(GO.length) : null);
export const SKILLS = '#skills';
export const GARAGE = '#garage';
export const isDoc = (hash: string): DocId | null => DOCS.find((d) => hash === `#${d}`) ?? null;
