export interface Mark {
  solved: boolean;
  /** Lowest attention peak of a finished run, in percent. */
  quiet: number;
  hints: number;
  fixed: boolean;
}

const KEY = 'green-wave.progress';

const empty = (): Mark => ({ solved: false, quiet: 100, hints: 0, fixed: false });

export class Progress {
  private marks: Record<string, Mark> = {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (saved && typeof saved === 'object') this.marks = saved;
    } catch {
      /* damaged or missing: start over */
    }
  }

  get(id: string): Mark {
    return { ...empty(), ...this.marks[id] };
  }

  update(id: string, change: Partial<Mark>) {
    this.marks[id] = { ...this.get(id), ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.marks));
    } catch {
      /* private mode: progress lives until reload */
    }
  }
}
