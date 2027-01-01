import type { Text } from '../ui/i18n';

/** A page about one kind of hole, for somebody who has come from a search. The code and the reading stand in `debrief.ts`. */
export interface Vuln {
  cwe: number;
  slug: string;
  name: Text;
  what: Text;
  /** What an attack looks like on the wire. */
  request: string;
  how: Text;
  fix: Text;
}

export const v = (cwe: number, slug: string, name: [string, string], request: string, what: [string, string], how: [string, string], fix: [string, string]): Vuln => {
  const text = ([en, ru]: [string, string]): Text => ({ en, ru });
  return { cwe, slug, name: text(name), what: text(what), request, how: text(how), fix: text(fix) };
};
