import { version } from '../package.json';

/** One place for it: the number in package.json. CI puts the tag of the same name on the commit. */
export const VERSION = `v${version}`;
