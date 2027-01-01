import type { Deed } from './deeds';
import { missions } from './cities';
import { isRecent } from './daily/days';
import { load, store } from './storage';
import { clean, empty, merge, type Mark, type Marks } from './marks';

const ids = new Set(missions.map((m) => m.id));
export const cleanMarks = (raw: unknown) => clean(raw, (id) => ids.has(id) || isRecent(id));

const MOST_DEEDS = 300;

/** The server looks at each of them again, so here it is enough that they are a list. */
function readDeeds(): Deed[] {
  try {
    const list: unknown = JSON.parse(load('deeds') ?? '[]');
    return Array.isArray(list) ? list.slice(0, MOST_DEEDS) : [];
  } catch {
    return [];
  }
}

export class Progress {
  marks: Marks = {};
  /** Whose progress is stored in this browser. Empty means a guest's. */
  owner = '';
  /** Called after the player has earned something here, not after a sync. */
  onEarn: () => void = () => {};

  constructor() {
    this.owner = load('owner') ?? '';
    try {
      this.marks = cleanMarks(JSON.parse(load('progress') ?? '{}'));
    } catch {
      /* damaged: start over */
    }
  }

  get(id: string): Mark {
    return this.marks[id] ?? empty();
  }

  solved = (id: string) => this.get(id).solved;

  /** What has been done and not yet seen by the server, the oldest first. */
  deeds: Deed[] = readDeeds();

  /** Waits in the browser until somebody is signed in and the server answers. */
  report(deed: Deed) {
    this.deeds.push(deed);
    while (this.deeds.length > MOST_DEEDS) this.deeds.shift();
    this.saveDeeds();
  }

  /** The server has dealt with the first one. */
  reported() {
    this.deeds.shift();
    this.saveDeeds();
  }

  private saveDeeds() {
    // A browser gives a page some megabytes: the oldest runs make room.
    let text = JSON.stringify(this.deeds);
    while (text.length > 2e6) {
      this.deeds.shift();
      text = JSON.stringify(this.deeds);
    }
    store('deeds', this.deeds.length ? text : '');
  }

  update(id: string, change: Partial<Mark>) {
    this.marks = { ...this.marks, [id]: { ...this.get(id), ...change } };
    this.save();
    this.onEarn();
  }

  /** Takes over what the server knows. Marks of somebody else are not mixed in. */
  adopt(owner: string, marks: Marks) {
    if (!this.canShare(owner)) this.forgetDeeds();
    this.marks = this.canShare(owner) ? merge(this.marks, marks) : marks;
    this.owner = owner;
    this.save();
  }

  /** May the marks in this browser go into this account? */
  canShare(owner: string) {
    return !this.owner || this.owner.toLowerCase() === owner.trim().toLowerCase();
  }

  renameOwner(name: string) {
    this.owner = name;
    this.save();
  }

  /** The browser forgets the account; `keep` leaves the progress to the guest. */
  release(keep: boolean) {
    if (!keep) this.forgetDeeds();
    this.owner = '';
    if (!keep) this.marks = {};
    this.save();
  }

  private forgetDeeds() {
    this.deeds = [];
    this.saveDeeds();
  }

  private save() {
    store('progress', JSON.stringify(this.marks));
    store('owner', this.owner);
  }
}
