import type { Mission } from '../missions/types';
import type { Text } from '../ui/i18n';
import { Stage } from './stage';
import type { Patch, Row, Switch } from './types';

export interface Night {
  waves: { name: Text; through: boolean }[];
  guests: { name: Text; ok: boolean; broken: Text }[];
  /** The attack with lights that gets through, if any, ready to drive a car. */
  raid: { stage: Stage; turn: Switch } | null;
  /** Nobody gets in and everybody can work. */
  quiet: boolean;
}

const stageFor = (m: Mission, ids: string[], patch: Patch) => new Stage(m.case!, patch, ids, m.seed);

/** The logs of the night it happened, one list for each. */
export function logsOf(m: Mission, ids: string[]): Record<string, Row[]> {
  const s = stageFor(m, ids, {});
  m.case!.evening(s);
  s.play();
  return Object.fromEntries(m.case!.logs.map(({ id }) => [id, s.rows.filter((r) => r.log === id)]));
}

/** Attacks the patched servers for real, each time from scratch. */
export function spend(m: Mission, ids: string[], patch: Patch): Night {
  let raid: Night['raid'] = null;
  const waves = m.case!.waves.map(({ name, run }) => {
    const stage = stageFor(m, ids, patch);
    const won = run(stage);
    const through = typeof won === 'function' ? stage.works(won, m.route[1]) : won;
    if (through && typeof won === 'function') raid ??= { stage, turn: won };
    return { name, through };
  });
  const guests = m.case!.guests.map(({ name, broken, works }) => ({ name, broken, ok: works(stageFor(m, ids, patch)) }));
  return { waves, guests, raid, quiet: waves.every((w) => !w.through) && guests.every((g) => g.ok) };
}
