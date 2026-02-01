import { routeNeeds, type Axis } from './city/map';
import { World, type Run } from './city/world';
import type { Backend, Ctx, Mission } from './missions/types';
import type { Req, Res } from './net/http';

/** A command that worked once. Clicks on the map repeat it for other junctions. */
type Template =
  | { kind: 'http'; req: Req; id: string }
  | { kind: 'bus'; frame: number[] };

export interface Events {
  /** The player has switched a junction on the route for the first time. */
  access(id: string): void;
  runEnd(run: Run): void;
  /** A click on the map was repeated as a request. */
  replay(what: string, answer: string): void;
}

const HISTORY = 20;

/** One attempt at one mission: the city, the servers and what the player has so far. */
export class Game {
  readonly world: World;
  readonly needs: { id: string; axis: Axis }[];
  vars: Record<string, string> = {};
  history: Req[] = [];
  access = false;
  private template: Template | null = null;
  private backend: Backend;
  private jar: Record<string, string> = {};
  private forced: string | null = null;
  private ctx: Ctx;

  constructor(
    readonly mission: Mission,
    private events: Partial<Events> = {},
  ) {
    this.world = new World(mission.route, mission.seed);
    this.world.onRunEnd = (run) => this.events.runEnd?.(run);
    this.needs = routeNeeds(mission.route);
    this.backend = mission.create();
    this.ctx = {
      force: (id, axis) => {
        if (!this.world.force(id, axis)) return false;
        this.forced = id;
        return true;
      },
    };
  }

  /** Returns null if the host does not exist as far as the player can see. */
  request(req: Req): Res | null {
    this.history = [req, ...this.history.filter((r) => r !== req)].slice(0, HISTORY);
    const res = this.send(req);
    const id = this.takeForced();
    if (id && this.counts(id)) this.gain({ kind: 'http', req, id }, id);
    return res;
  }

  sniff(): string | null {
    return this.backend.bus?.sniff() ?? null;
  }

  sendFrame(frame: number[]): string | null {
    const { bus } = this.backend;
    if (!bus) return null;
    const answer = bus.send(frame, this.ctx);
    const id = this.takeForced();
    if (id && this.counts(id)) this.gain({ kind: 'bus', frame }, id);
    return answer;
  }

  /** Repeats the working command for another junction. False if there is none yet. */
  aim(id: string, axis: Axis): boolean {
    const tpl = this.template;
    if (!tpl) return false;
    if (tpl.kind === 'bus') {
      const bus = this.backend.bus!;
      const answer = bus.send(bus.aim(tpl.frame, id, axis), this.ctx);
      this.events.replay?.(`bus ${id} ${axis}`, answer);
    } else {
      const req = retarget(tpl.req, tpl.id, id, axis);
      const res = this.send(req);
      this.events.replay?.(`${req.method} ${id} ${axis}`, String(res?.status ?? 'no answer'));
    }
    this.takeForced();
    return true;
  }

  private send(req: Req): Res | null {
    const host = this.backend.hosts[req.host.replace(/:80$/, '')];
    if (!host) return null;
    const jar = Object.entries(this.jar).map(([k, v]) => `${k}=${v}`);
    const cookie = [...jar, req.headers.cookie].filter(Boolean).join('; ');
    const res = host({ ...req, headers: cookie ? { ...req.headers, cookie } : req.headers }, this.ctx);
    const set = /^([^=;]+)=([^;]*)/.exec(res.headers['set-cookie'] ?? '');
    if (set) this.jar[set[1]] = set[2];
    return res;
  }

  private takeForced() {
    const id = this.forced;
    this.forced = null;
    return id;
  }

  private counts(id: string) {
    return !this.mission.own?.includes(id);
  }

  private gain(template: Template, id: string) {
    this.template = template;
    if (this.access) return;
    this.access = true;
    this.events.access?.(id);
  }
}

function retarget(req: Req, from: string, to: string, axis: Axis): Req {
  // Headers stay as they are: a token may well contain the letters NS.
  const swap = (s: string) => s.replaceAll(from, to).replace(/(NS|EW)(?![A-Za-z])/g, axis);
  const query = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, swap(v)]));
  return { ...req, path: swap(req.path), target: swap(req.target), query, body: swap(req.body) };
}
