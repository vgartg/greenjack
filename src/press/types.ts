import type { Text } from '../ui/i18n';

/** One front page: the news about a mission. */
export interface News {
  /** The day on the folio line. The year is never printed. */
  date: string;
  head: Text;
  /** The line under the headline. */
  deck: Text;
  /** Paragraphs, parted by ¶. */
  text: Text;
  caption: Text;
}

/** What stays the same in a paper from day to day. */
export interface Paper {
  /** How the name is set. */
  face: 'broadsheet' | 'gothic' | 'italic' | 'poster' | 'tabloid' | 'sheet';
  /** Under the name. */
  motto: Text;
  since: number;
  price: Text;
  /** The number of the first issue that is told about. */
  first: number;
  by: Text[];
  weather: Text[];
  ads: Text[];
  /** Where it is made. */
  office: Text;
}

type Pair = [en: string, ru: string];
export const both = ([en, ru]: Pair): Text => ({ en, ru });
export const news = (date: string, head: Pair, deck: Pair, text: Pair, caption: Pair): News => ({ date, head: both(head), deck: both(deck), text: both(text), caption: both(caption) });
