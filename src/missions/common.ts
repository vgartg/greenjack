import type { Axis } from '../city/map';
import { json, type Res } from '../net/http';
import type { Tool } from '../city/gear';
import { LASTS } from '../city/world';
import type { Ctx } from './types';

export const isAxis = (v: unknown): v is Axis => v === 'NS' || v === 'EW';

/** The part every signal API shares: validate, switch, answer. */
export function setPhase(ctx: Ctx, id: string, axis: unknown): Res {
  if (!isAxis(axis)) return json(400, { error: 'phase must be "NS" or "EW"' });
  if (!ctx.force(id, axis)) return json(404, { error: `no signal ${id}` });
  return json(200, { signal: id, phase: axis, hold: 12 });
}

const NOUN = { sign: 'board', radio: 'junction', bridge: 'bridge', power: 'feeder', truck: 'street', garage: 'door', post: 'posts', tram: 'points', camera: 'camera', crash: 'junction', taxi: 'junction' } as const;

/** The same for everything else that can be ordered. */
export function order(ctx: Ctx, tool: Exclude<Tool, 'light'>, id: string): Res {
  const outcome = ctx.act(tool, id);
  if (outcome === 'none') return json(404, { error: `no ${NOUN[tool]} ${id || '(empty)'}` });
  if (outcome === 'busy') return json(409, { error: `${NOUN[tool]} ${id}: not now, try again later` });
  return json(200, { [NOUN[tool]]: id, seconds: LASTS[tool] });
}

export const badJson = () => json(400, { error: 'body is not valid JSON' });

export const bearer = (header = '') => /^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? '';
