import type { Tool } from '../city/gear';
import type { Text } from '../ui/i18n';

/** One thing the player has done, in the console or in the request form, and what came back. */
export interface Act {
  /** `POST host/path?query`, headers in lower case and the body, or a console command as typed. */
  sent: string;
  got: string;
  /** One of the many answers of a tool that only prints a summary. */
  unseen?: boolean;
}

export interface Hint extends Text {
  /** Recognises that the player has got past this step, so this hint and the ones before it say nothing new. */
  done?: (act: Act) => boolean;
  /** Where two tools are needed, each has steps of its own and they may be taken in any order. */
  part?: Tool;
}

export const got = (re: RegExp) => (a: Act) => re.test(a.got);
export const sent = (re: RegExp) => (a: Act) => re.test(a.sent);

/** Which hints of a list are no longer needed. */
export class Steps {
  /** Numbers of the hints that are behind the player. */
  readonly reached = new Set<number>();

  constructor(
    readonly hints: Hint[],
    private tools: Tool[],
  ) {}

  note(act: Act) {
    this.hints.forEach((x, i) => {
      if (!this.reached.has(i) && x.done?.(act)) this.reached.add(i);
    });
  }

  passed(owns: (tool: Tool) => boolean): boolean[] {
    const all = this.tools.every(owns);
    const some = this.tools.some(owns);
    return this.hints.map((x, i) => {
      if (all || (x.part ? owns(x.part) : some)) return true;
      return [...this.reached].some((j) => j >= i && (!x.part || x.part === this.hints[j].part));
    });
  }
}

/** The next hint worth showing, or -1: skips what the player knows and what is open already. */
export const nextHint = (passed: boolean[], seen: number) => passed.findIndex((p, i) => !p && !(seen & (1 << i)));
