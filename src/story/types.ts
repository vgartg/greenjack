import type { Cast } from './cast';
import type { Text } from '../ui/i18n';

/** What somebody in the street had in front of the phone. */
export type Subject = 'green' | 'queue' | 'orange' | 'cabinet' | 'police' | 'dark' | 'bridge' | 'truck' | 'tram' | 'posts' | 'board' | 'garage' | 'screen' | 'crowd' | 'door' | 'empty';
/** What stands in the street since then. */
export type Left = 'van' | 'cones' | 'poster' | 'guard';

/** Everything around one mission that is not about the hole. */
export interface Story {
  /** Who sits in the orange car, or has asked for help. */
  who: Cast;
  photo: Subject;
  left: Left;
  /** What they say before the start and when it is done. */
  say: Text;
  home: Text;
  /** The paper on the next morning. */
  head: Text;
  news: Text;
  caption: Text;
  /** What people in the street say about it later. */
  talk: Text;
}

export interface Chapter {
  paper: Text;
  /** How the story goes on in this town. */
  intro: Text;
  /** People on the radio who talk about nothing in particular. */
  idle: Text[];
  missions: Record<string, Story>;
}

type Pair = [en: string, ru: string];
export const both = ([en, ru]: Pair): Text => ({ en, ru });
export const tell = (who: Cast, photo: Subject, left: Left, say: Pair, home: Pair, head: Pair, news: Pair, caption: Pair, talk: Pair): Story => ({
  who,
  photo,
  left,
  say: both(say),
  home: both(home),
  head: both(head),
  news: both(news),
  caption: both(caption),
  talk: both(talk),
});
