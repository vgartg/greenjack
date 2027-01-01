import { Worker } from 'node:worker_threads';
import { missions, siteOf } from '../src/cities';
import { dayOf } from '../src/daily/days';
import { shiftOf } from '../src/daily/shift';
import { examine, type Deed, type Finding } from '../src/deeds';
import { missionOf, type Level } from '../src/levels';
import type { Mission } from '../src/missions/types';
import { Busy } from './secrets';

/** Something to be done over again: a mission of the game, a shift by its day, or a mission of a player. */
export interface Case {
  id: string;
  level?: Level;
  deed: Deed;
}

export type Referee = (job: Case) => Promise<Finding>;

export function missionFor({ id, level }: { id: string; level?: Level }): Mission | undefined {
  if (level) return missionOf(level, id);
  const day = dayOf(id);
  return day === null ? missions.find((m) => m.id === id) : shiftOf(day);
}

export function judge(job: Case): Finding {
  const m = missionFor(job);
  return m ? examine(m, m.site ?? siteOf(m), job.deed) : null;
}

/** In this very thread, for development and tests. */
export const atHand: Referee = async (job) => judge(job);

const WAITING = 30;
const PATIENCE = 60000;

/**
 * In a thread of its own, one job after another. The jobs replay what strangers have sent, with regular expressions
 * and little languages of the missions in it: if one of them never ends, the thread does, and the site goes on.
 */
export function inThread(file: URL, patience = PATIENCE): Referee {
  let worker: Worker | null = null;
  let waiting = 0;
  let last: Promise<unknown> = Promise.resolve();
  /** Whoever waits for the job at hand. */
  let answer: ((finding: Finding) => void) | null = null;

  const give = (finding: Finding) => {
    answer?.(finding);
    answer = null;
  };

  /** Listeners stay for as long as the thread lives: taking all of them off would take off those of Node too. */
  const hire = () => {
    const w = new Worker(file, { resourceLimits: { maxOldGenerationSizeMb: 96 } });
    const gone = () => {
      if (worker !== w) return;
      worker = null;
      give(null);
    };
    w.on('message', (finding: Finding) => worker === w && give(finding));
    w.on('error', gone);
    w.on('exit', gone);
    w.unref();
    return w;
  };

  const run = (job: Case) =>
    new Promise<Finding>((done) => {
      worker ??= hire();
      const w = worker;
      const timer = setTimeout(() => {
        if (worker === w) worker = null;
        void w.terminate();
        give(null);
      }, patience);
      answer = (finding) => {
        clearTimeout(timer);
        done(finding);
      };
      w.postMessage(job);
    });

  return (job) => {
    if (waiting >= WAITING) return Promise.reject(new Busy());
    waiting++;
    const result = last.then(() => run(job));
    last = result.finally(() => waiting--);
    return result;
  };
}
