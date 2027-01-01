import { makeReq, type Req, type Res } from '../net/http';
import type { Ctx, Mission } from '../missions/types';

export interface Step {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

const STEPS = 40;
const LONG = { url: 600, body: 800, header: 1200, headers: 12 };

/** The requests that have changed something, up to the one that turned a light. */
export class Trace {
  steps: Step[] = [];
  private done = false;

  add(req: Req, res: Res, forced: boolean) {
    const counts = forced || res.headers['set-cookie'] || (req.method !== 'GET' && res.status < 400);
    if (this.done || !counts) return;
    this.done = forced;
    const step = { method: req.method, url: `http://${req.host}${req.target}`, headers: req.headers, body: req.body };
    const same = JSON.stringify(step);
    this.steps = [...this.steps.filter((s) => JSON.stringify(s) !== same), step].slice(-STEPS);
  }
}

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Plays the requests against fresh servers of the mission. Anything may come in here. */
export function opens(mission: Mission, raw: unknown): boolean {
  if (!Array.isArray(raw) || !raw.length || raw.length > STEPS) return false;
  const { hosts } = mission.create();
  const ids = new Set(mission.site!.map.junctions.map((j) => j.id));
  let forced = false;
  const ctx: Ctx = {
    has: (id) => ids.has(id),
    force: (id) => ids.has(id) && (forced = true),
    act: () => 'none',
  };
  try {
    for (const step of raw) {
      const { method, url, headers, body } = (step ?? {}) as Record<string, unknown>;
      if (!isText(method, 10) || !isText(url, LONG.url) || !isText(body, LONG.body) || !headers || typeof headers !== 'object') return false;
      const list = Object.entries(headers);
      if (list.length > LONG.headers || !list.every(([k, v]) => isText(k, 60) && isText(v, LONG.header))) return false;
      const req = makeReq(method, url, headers as Record<string, string>, body);
      const host = Object.hasOwn(hosts, req.host) ? hosts[req.host] : null;
      host?.(req, ctx);
      if (forced) return true;
    }
  } catch {
    /* not a request that the game could have sent */
  }
  return false;
}

/** Nobody gets here faster than the car. */
export function leastSeconds(mission: Mission): number {
  const tiles = mission.site!.map.routeLanes(mission.route).slice(1, -1).reduce((n, l) => n + l.len + 2, 0);
  return Math.floor(tiles / 2.6);
}
