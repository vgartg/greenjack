import type { Axis } from '../city/map';
import type { Req, Res } from '../net/http';
import type { Ctx } from '../missions/types';
import type { Text } from '../ui/i18n';
import type { Check } from './check';
import type { Stage } from './stage';

/** One line of a log. */
export interface Row {
  log: string;
  /** As the line itself says: clocks differ, and a line may lie. */
  time: string;
  text: string;
  /** What opens under the line: the address decoded, the browser. */
  more: string;
  /** Who has caused it. The player never sees this. */
  tag: string;
}

export interface LogInfo {
  id: string;
  name: Text;
}

/** Answered by pointing at a line. */
export interface Question {
  ask: Text;
  log: string;
  /** Tags of the lines that are right. */
  right: string[];
  /** What to say about a wrong line, by its tag. `*` stands for the rest. */
  wrong: Record<string, Text>;
  /** What has been proved. */
  told: Text;
}

/** A place in the code that can be changed. The first variant is what runs today. */
export interface Spot {
  id: string;
  variants: { code: string; why: Text }[];
}

/** Which variant is in place, by spot. */
export type Patch = Record<string, number>;

export interface Visitor {
  ip: string;
  ua: string;
  tag: string;
}

export type CaseReq = Req & { ip: string; ua: string };
export type CaseHost = (req: CaseReq, ctx: Ctx) => Res;

/** Turns any light, if the break-in has worked. */
export type Switch = (id: string, axis: Axis) => void;

export interface Wave {
  name: Text;
  /** Breaks in again. True or false where the prize is not a light. */
  run(s: Stage): Switch | boolean;
}

/** People who have to be able to work the morning after. */
export interface Guest {
  name: Text;
  works(s: Stage): boolean;
  broken: Text;
}

/**
 * 1 is easy. From 2 on the game does not say which log to read, from 3 on it says why a patch is bad only after the hole
 * is closed, and at 4 the report of the night does not name the attacks that got through.
 */
export type Level = 1 | 2 | 3 | 4;

export interface Case {
  level: Level;
  logs: LogInfo[];
  questions: Question[];
  file: string;
  /** Code as it is, with spots in between. */
  code: (string | Spot)[];
  /** Who tries the patch. */
  check: Check;
  waves: Wave[];
  guests: Guest[];
  /** The servers, which write the logs themselves. */
  hosts(patch: Patch, s: Stage): Record<string, CaseHost>;
  /** What happened that night, in any order. */
  evening(s: Stage): void;
}

export const spotsOf = (c: Case) => c.code.filter((x): x is Spot => typeof x !== 'string');
