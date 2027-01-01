import type { Axis } from './city/map';
import type { Tool } from './city/gear';
import type { Site } from './cities/types';
import { wayRound } from './city/way';
import { Game } from './game';
import type { Mission } from './missions/types';
import { makeReq, type Req, type Res } from './net/http';

/**
 * Everything the player has done to one mission, each with the step it was done at, counted from the moment the mission was opened.
 * The city has no chance in it, so whoever repeats this list gets the same run: that is how the server checks a result.
 */
export type Entry =
  | [at: number, what: 'http', method: string, url: string, headers: Record<string, string>, body: string, times?: number]
  | [at: number, what: 'bus', frame: number[]]
  | [at: number, what: 'use', tool: Tool, id: string, axis: Axis]
  | [at: number, what: 'go']
  /** Requests that were refused: nothing has changed, but the operators have seen them. */
  | [at: number, what: 'noise', amount: number]
  /** Another way through the town, from junction to junction. */
  | [at: number, what: 'way', route: string[]]
  /** The quiet city has started again from its first second. What came before only matters to the servers. */
  | [at: number, what: 'anew']
  /** The line goes out through another machine. */
  | [at: number, what: 'relay', node: string]
  /** The old request once more, after the keys have been changed. */
  | [at: number, what: 'again'];

export const MOST = { entries: 1500, steps: 30 * 60 * 40, runs: 60, looked: 150000, age: 1e8, times: 20, url: 2000, body: 40000, headers: 20, header: 2000, frame: 64 };

export class Trace {
  list: Entry[] = [];

  /** Requests that have only looked at something without success change nothing and are left out. */
  request(at: number, req: Req, res: Res | null, forced: boolean, quiet: boolean, times = 1) {
    if (!res) return;
    const changes = forced || !!res.headers['set-cookie'] || (req.method !== 'GET' && res.status < 400);
    if (!changes && (quiet || res.status >= 400)) return;
    const entry: Entry = [at, 'http', req.method, `http://${req.host}${req.target}`, req.headers, req.body];
    if (times > 1) entry.push(times);
    this.add(entry);
  }

  /** Thousands of guesses in one moment are one entry. */
  noise(at: number, amount: number) {
    const last = this.list[this.list.length - 1];
    if (last?.[1] === 'noise' && last[0] === at) last[2] += amount;
    else this.add([at, 'noise', amount]);
  }

  add(entry: Entry) {
    this.list.push(entry);
    if (this.list.length <= MOST.entries) return;
    // Somebody reads and reads. What was only read can go.
    const i = this.list.findIndex((e) => e[1] === 'noise' || (e[1] === 'http' && e[2] === 'GET'));
    this.list.splice(Math.max(0, i), 1);
  }

  /** Turns and runs of the old city are over. */
  anew(at: number) {
    this.list = [...this.list.filter((e) => e[1] === 'http' || e[1] === 'bus'), [at, 'anew']];
  }
}

export interface Verdict {
  /** The car has arrived and it was the player's work. */
  won: boolean;
  used: Tool[];
  peak: number;
  /** Seconds on the road. */
  t: number;
}

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const TOOLS: Tool[] = ['light', 'sign', 'radio', 'bridge', 'power', 'truck', 'garage', 'post', 'tram', 'camera', 'crash', 'taxi'];

/** Plays the list against a fresh city and fresh servers. Null if it is not a list a game could have written. Anything may come in here. */
export function replay(mission: Mission, site: Site, raw: unknown): Verdict | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MOST.entries) return null;
  const game = new Game(mission, site);
  let runs = 0;
  let steps = 0;
  // Of a city that has started again only the servers remember something: no need to watch it.
  let old = raw.findLastIndex((e) => Array.isArray(e) && e[1] === 'anew');
  const until = (at: number) => {
    if (old >= 0) {
      game.past = at;
      return true;
    }
    while (game.now < at) {
      if (++steps > MOST.steps) return false;
      game.world.step(1 / 30);
    }
    return true;
  };
  for (const entry of raw) {
    if (!Array.isArray(entry)) return null;
    const [at, what, a, b, c, d, n = 1] = entry as unknown[];
    if (!Number.isInteger(at) || (at as number) < game.now || (at as number) > MOST.age) return null;
    if (!until(at as number)) return null;
    if (what === 'http') {
      if (!isText(a, 10) || !isText(b, MOST.url) || !c || typeof c !== 'object' || !isText(d, MOST.body) || !Number.isInteger(n) || (n as number) < 1 || (n as number) > MOST.times) return null;
      const list = Object.entries(c);
      if (list.length > MOST.headers || !list.every(([k, v]) => isText(k, 100) && isText(v, MOST.header))) return null;
      try {
        game.together(makeReq(a, b, c as Record<string, string>, d), n as number);
      } catch {
        return null;
      }
    } else if (what === 'bus') {
      if (!Array.isArray(a) || a.length > MOST.frame || !a.every((x) => Number.isInteger(x) && x >= 0 && x < 256)) return null;
      game.sendFrame(a);
    } else if (what === 'use') {
      if (!TOOLS.includes(a as Tool) || !isText(b, 20) || (c !== 'NS' && c !== 'EW')) return null;
      game.fire(a as Tool, b, c);
    } else if (what === 'go') {
      if (old >= 0 || game.world.running || ++runs > MOST.runs) return null;
      game.launch();
      if (game.world.looked > MOST.looked) return null;
    } else if (what === 'noise') {
      if (typeof a !== 'number' || !(a > 0) || a > 1e6) return null;
      if (old < 0) game.world.suspect(a);
    } else if (what === 'way') {
      if (!Array.isArray(a) || a.length > 40 || !a.every((x) => isText(x, 5)) || !game.reroute(a)) return null;
    } else if (what === 'relay') {
      if (!isText(a, 20)) return null;
      game.relay(a);
    }
    else if (what === 'again') game.again();
    else if (what === 'anew') {
      if (game.world.running) return null;
      game.anew();
    } else return null;
    old--;
  }
  while (game.world.running) if (!until(game.now + 1)) return null;
  const { run, used } = game.world;
  return { won: run.state === 'arrived' && game.earned, used: [...used], peak: Math.round(run.peak), t: run.t };
}

/** Nobody gets here faster than the car, even with the city at double speed. */
export function leastSeconds(mission: Mission, site: Site): number {
  // Where the car may be sent another way, the shortest one counts.
  const route = (mission.gear?.detour && wayRound(site.map, mission.route, new Set())) || mission.route;
  const tiles = site.map.routeLanes(route).slice(1, -1).reduce((n, l) => n + l.len + 2, 0);
  return Math.floor(tiles / 2.6 / 2);
}
