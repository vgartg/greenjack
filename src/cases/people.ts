import type { City, Site } from '../cities/types';
import { json, readBody, type Req } from '../net/http';
import { bearer, setPhase } from '../missions/common';
import { sent } from '../missions/steps';
import type { Ctx } from '../missions/types';
import type { Stage } from './stage';
import type { Visitor } from './types';

export const UA = {
  desk: 'Mozilla/5.0 (Windows NT 10.0) Firefox/133.0',
  phone: 'Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile',
  board: 'tram-board/2.1',
  curl: 'curl/8.9.1',
  scan: 'Mozilla/5.0 zgrab/0.x',
  script: 'python-requests/2.32',
};

export const visitor = (ip: string, ua: string, tag: string): Visitor => ({ ip, ua, tag });

/** The same streets, after dark. */
export const nightOf = (city: City): Site => ({ id: city.id, name: city.name, map: city.map, look: { ...city.look, light: 'night' } });

/** The hint for a question is used up once the question is answered. */
export const found = (n: number) => sent(new RegExp(`^found ${n}$`));

/** The last step is over when a night has passed in peace. */
export const shut = sent(/^quiet$/);

export const axisOf = (i: number) => (i % 2 ? 'EW' : 'NS');
export const auth = (token: string) => ({ authorization: `Bearer ${token}` });
export const tokenOf = (req: Req) => bearer(req.headers.authorization);

/** Switches a light and leaves a line about who has done it. */
export function turnLight(s: Stage, ctx: Ctx, by: string, id: unknown, axis: unknown) {
  const res = setPhase(ctx, String(id ?? ''), axis);
  if (res.status === 200) s.log('signals', `${id} ${axis} by ${by}`);
  return res;
}

export const form = (req: Req) => readBody(req) ?? {};
export const need = (what: string) => json(401, { error: `need ${what}` });
export const denied = (error: string) => json(403, { error });
