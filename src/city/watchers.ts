import { inside, offer, type Node } from './nodes';

/** Above this the operators begin to look at single junctions, and say so to each other. */
const LOOKING = 30;
/** They talk about it first, then look, then drink their tea. */
export const LOOK = { soon: 5, lasts: 9, rest: 13, costs: 2, elsewhere: 0.7 };
/** Above `from` they look for the player. Below `drop` they give it up. */
export const TRACE = { from: 50, drop: 30, lasts: 30, rest: 14, cut: 3, wrong: 8 };
/** Above `from` they decide to change the keys, below `drop` they think better of it. Once per run. */
export const KEYS = { from: 80, drop: 60, lasts: 12, after: 45 };

export interface Look {
  id: string;
  soon: number;
  left: number;
}

/** What the operators do once they worry. Every bit of it is announced, and every bit can be answered. */
export class Watchers {
  look: Look | null = null;
  /** Seconds until they know where the player sits. */
  trace: number | null = null;
  /** Seconds without a line, after the player has gone over to another relay. */
  cut = 0;
  /** Seconds until the keys are new. */
  changing: number | null = null;
  /** The keys are new, and the hole is still there. */
  locked = false;
  /** How many times the line has been moved in this run. */
  relays = 0;
  /** Where the line goes through, the far end first. Then comes the player. */
  line = ['laundry', 'library'];
  /** Where it could go instead, and the networks they are searching. Only while they are. */
  nodes: Node[] = [];
  nets: string[] = [];
  /** Networks that differ only in the third number: for those who have seen some towns. */
  sharp = false;
  /** How it stood when they came to the end of the line. */
  last: Pick<Watchers, 'line' | 'nets' | 'nodes'> = { line: [], nets: [], nodes: [] };
  private changed = false;
  private lookRest = 2;
  private traceRest = 0;

  constructor(private random: () => number) {}

  /** What a light at this junction costs while they look somewhere. */
  price(id: string): number {
    if (!this.look || this.look.soon > 0) return 1;
    return this.look.id === id ? LOOK.costs : LOOK.elsewhere;
  }

  /** Another way in. If it is free, they have to begin anew, and nothing obeys for some seconds. If they are there already, they come closer. */
  relay(id: string): 'quiet' | 'unknown' | 'watched' | 'done' {
    if (this.trace === null) return 'quiet';
    const node = this.nodes.find((n) => n.id === id);
    if (!node) return 'unknown';
    if (inside(node.ip, this.nets)) {
      node.burnt = true;
      this.trace -= TRACE.wrong;
      return 'watched';
    }
    this.calm();
    this.traceRest = TRACE.rest;
    this.cut = TRACE.cut;
    this.relays++;
    this.line = [id, this.line[0]];
    return 'done';
  }

  private calm() {
    this.trace = null;
    this.nodes = [];
    this.nets = [];
  }

  /** The same request again: whoever changes the lock and leaves the window open. */
  again(): boolean {
    const was = this.locked;
    this.locked = false;
    return was;
  }

  /** A run is over or begins: they start from nothing. */
  reset() {
    this.calm();
    Object.assign(this, { look: null, relays: 0, cut: 0, changing: null, locked: false, changed: false, lookRest: 2, traceRest: 0 });
  }

  /** `ahead`: junctions the car will come to. Returns what has just happened, if the world has to do something about it. */
  step(dt: number, heat: number, ahead: string[]): 'found' | 'keys' | null {
    this.cut = Math.max(0, this.cut - dt);
    this.stepLook(dt, heat, ahead);
    if (this.changing !== null) {
      if (heat < KEYS.drop) this.changing = null;
      else if ((this.changing -= dt) <= 0) {
        this.changing = null;
        this.changed = this.locked = true;
        this.calm();
        this.traceRest = TRACE.rest;
        return 'keys';
      }
      // One clock at a time.
      return null;
    }
    if (heat >= KEYS.from && !this.changed) {
      this.changing = KEYS.lasts;
      return null;
    }
    this.traceRest = Math.max(0, this.traceRest - dt);
    if (this.trace === null) {
      if (heat >= TRACE.from && !this.traceRest && !this.locked) {
        this.trace = TRACE.lasts;
        Object.assign(this, offer(this.random, this.line, this.relays > 0, this.sharp));
      }
    } else if (heat < TRACE.drop) this.calm();
    else if ((this.trace -= dt) <= 0) {
      this.last = { line: this.line, nets: this.nets, nodes: this.nodes };
      return 'found';
    }
    return null;
  }

  private stepLook(dt: number, heat: number, ahead: string[]) {
    const { look } = this;
    if (look) {
      if (look.soon > 0) look.soon -= dt;
      else if ((look.left -= dt) <= 0) {
        this.look = null;
        this.lookRest = LOOK.rest;
      }
      return;
    }
    this.lookRest = Math.max(0, this.lookRest - dt);
    if (this.lookRest || heat < LOOKING) return;
    // Somewhere the car has yet to come to, and not the very next one.
    const some = ahead.slice(1, 4);
    if (some.length) this.look = { id: some[Math.floor(this.random() * some.length)], soon: LOOK.soon, left: LOOK.lasts };
  }
}
