import type { Mission } from '../missions/types';
import { logsOf, type Night } from './night';
import { spotsOf, type Patch, type Question, type Row } from './types';

/** What the player has on the desk in one case: lines found, the filter, the patch. */
export class Desk {
  readonly logs: Record<string, Row[]>;
  log: string;
  filter = '';
  /** Lines already pointed at, one for each question answered. */
  found: Row[] = [];
  /** The line that is unfolded. */
  open: Row | null = null;
  /** The last wrong answer. */
  missed: Row | null = null;
  patch: Patch;
  /** How the last night went with this very patch. */
  night: Night | null = null;
  /** Nights with a patch so far. */
  nights = 0;

  constructor(
    readonly mission: Mission,
    ids: string[],
    /** Solved on an earlier visit: the answers are there already. */
    solved = false,
  ) {
    const { questions, logs } = mission.case!;
    this.logs = logsOf(mission, ids);
    this.log = logs[0].id;
    this.patch = Object.fromEntries(spotsOf(mission.case!).map((s) => [s.id, 0]));
    if (solved) this.found = questions.map((q) => this.logs[q.log].find((r) => q.right.includes(r.tag))!);
  }

  keep() {
    const { log, filter, patch, nights } = this;
    return { log, filter, patch, nights, found: this.found.map((row) => [row.log, this.logs[row.log].indexOf(row)] as const) };
  }

  resume(kept: ReturnType<Desk['keep']>) {
    const found = kept.found.map(([log, i]) => this.logs[log]?.[i]);
    if (!this.logs[kept.log] || !found.every(Boolean)) return;
    Object.assign(this, { log: kept.log, filter: kept.filter, patch: { ...this.patch, ...kept.patch }, nights: kept.nights, found });
  }

  /** Nobody says which log to read. */
  get hard() {
    return this.mission.case!.level > 1;
  }

  get question(): Question | null {
    return this.mission.case!.questions[this.found.length] ?? null;
  }

  /** Points at a line. True if that answers the question. */
  answer(row: Row): boolean {
    const q = this.question;
    if (!q || (row.log !== q.log && !this.hard)) return false;
    const right = row.log === q.log && q.right.includes(row.tag);
    this.missed = right ? null : row;
    if (right) this.found.push(row);
    return right;
  }

  /** Why the last line was wrong. */
  get excuse() {
    const { missed, question } = this;
    return missed && question && missed.log === question.log ? (question.wrong[missed.tag] ?? question.wrong['*']) : null;
  }

  choose(spot: string, variant: number) {
    if (this.patch[spot] === variant) return;
    this.patch = { ...this.patch, [spot]: variant };
    this.night = null;
  }
}
