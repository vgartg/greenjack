/** What a player may write about. The order is the order of the form. */
export const KINDS = ['stuck', 'task', 'look', 'idea', 'other'] as const;
export type Kind = (typeof KINDS)[number];

export const LETTER = { text: [10, 1500], contact: 100, about: 40, device: 120, commands: 10, command: 300 } as const;

/** A message to the author of the game. */
export interface Letter {
  kind: Kind;
  text: string;
  /** Where to answer, if an answer is wanted. */
  contact: string;
  /** The mission it was written from, or empty. */
  about: string;
  /** Language, browser and size of the window, as shown in the form. */
  device: string;
  /** The last lines of the console, if the player has ticked that. */
  commands: string[];
}

/** Steps through a mission that are counted, without saying whose they were. */
export const STEPS = ['open', 'try', 'hint', 'break', 'won'] as const;
export type Step = (typeof STEPS)[number];
