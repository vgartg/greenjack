import type { Axis } from '../city/map';
import type { Req, Res } from '../net/http';
import type { Text } from '../ui/i18n';

/** What a simulated server may do to the city. */
export interface Ctx {
  /** Returns false if there is no such junction. */
  force(id: string, axis: Axis): boolean;
}

export type Host = (req: Req, ctx: Ctx) => Res;

export interface Bus {
  sniff(): string;
  send(frame: number[], ctx: Ctx): string;
  /** Rewrites a frame that worked so that it addresses another junction. */
  aim(frame: number[], id: string, axis: Axis): number[];
}

export interface Backend {
  hosts: Record<string, Host>;
  bus?: Bus;
}

export interface Option {
  code: string;
  ok?: boolean;
  why: Text;
}

export interface Mission {
  id: string;
  title: Text;
  /** Name of the weakness. The UI keeps it hidden until the mission is solved. */
  weakness?: { name: Text; cwe: number };
  brief: Text;
  /** Facts the player starts with. */
  known: Text[];
  hints: Text[];
  /** Junctions the player controls legitimately. */
  own?: string[];
  route: string[];
  seed: number;
  lesson: Text;
  fix?: { ask: Text; options: Option[] };
  create(): Backend;
}
