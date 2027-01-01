import { missions } from './cities';
import { isRecent } from './daily/days';
import { load, store } from './storage';
import { clean, empty, merge, type Mark, type Marks } from './marks';

const ids = new Set(missions.map((m) => m.id));
export const cleanMarks = (raw: unknown) => clean(raw, (id) => ids.has(id) || isRecent(id));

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

  update(id: string, change: Partial<Mark>) {
    this.marks = { ...this.marks, [id]: { ...this.get(id), ...change } };
    this.save();
    this.onEarn();
  }

  /** Takes over what the server knows. Marks of somebody else are not mixed in. */
  adopt(owner: string, marks: Marks) {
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
    this.owner = '';
    if (!keep) this.marks = {};
    this.save();
  }

  private save() {
    store('progress', JSON.stringify(this.marks));
    store('owner', this.owner);
  }
}
