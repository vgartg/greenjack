import type { Axis } from '../city/map';
import { json, type Res } from '../net/http';
import type { Ctx } from './types';

export const isAxis = (v: unknown): v is Axis => v === 'NS' || v === 'EW';

/** The part every signal API shares: validate, switch, answer. */
export function setPhase(ctx: Ctx, id: string, axis: unknown): Res {
  if (!isAxis(axis)) return json(400, { error: 'phase must be "NS" or "EW"' });
  if (!ctx.force(id, axis)) return json(404, { error: `no signal ${id}` });
  return json(200, { signal: id, phase: axis, hold: 12 });
}

export const badJson = () => json(400, { error: 'body is not valid JSON' });

export const bearer = (header = '') => /^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? '';
