import type { Site } from './cities/types';
import type { Axis, CityMap } from './city/map';
import { findLane, placeBridge, placeCamera, placePost, placeSign, placeTram, shutLanes, toolsOf, type Tool } from './city/gear';
import { plots, type Placed } from './city/places';
import { stopsOf } from './city/stops';
import { fits, streetOf, wayRound } from './city/way';
import { World, type Devices, type Run } from './city/world';
import { Trace, type Entry } from './trace';
import { Steps, type Act } from './missions/steps';
import type { Backend, Ctx, Mission } from './missions/types';
import { makeReq, type Req, type Res } from './net/http';

/** A command that worked once. Clicks on the map repeat it for other junctions. */
type Template =
  | { kind: 'http'; req: Req; id: string }
  | { kind: 'bus'; frame: number[] };

export interface Events {
  /** The player has made something obey for the first time. */
  access(tool: Tool, id: string): void;
  /** The player has switched a junction that is theirs anyway. */
  own(id: string): void;
  runEnd(run: Run): void;
  /** The player has sent or typed something. */
  tried(): void;
  /** So many steps of the plan of a big job are done now. */
  planned(steps: number): void;
  /** A click on the map was repeated as a request. */
  replay(what: string, answer: string): void;
  /** A service has turned a request down. */
  refused(host: string, status: number): void;
  /** The line goes another way now, or that way was watched. */
  relay(ok: boolean): void;
}

export interface Sent {
  req: Req;
  /** 0 if nobody answered. */
  status: number;
}

/** All that is left of a game when the page is closed. */
export interface Kept {
  now: number;
  list: Entry[];
  vars: Record<string, string>;
  jar: Record<string, string>;
  history: Sent[];
  hit: Req | null;
  templates: Partial<Record<Tool, Template>>;
  mine: Template | null;
  steps: [way: string, reached: number[]][];
  route: string[];
  shut: string[];
}

const HISTORY = 50;
/** What one refused request adds to the attention, and one of thousands from a tool. */
const REFUSED = 3;
const GUESSED = 0.5;
const isRefusal = (status: number) => status === 401 || status === 403 || status === 429 || status >= 500;

/** One attempt at one mission: the city, the servers and what the player has so far. */
/** Towns where the networks are told apart by the third number. */
const SHARP = ['zarnitsa', 'polyn', 'yasen', 'gromada'];

export class Game {
  world: World;
  readonly map: CityMap;
  readonly places: Placed[];
  needs: { id: string; axis: Axis }[];
  /** The way the car will take. It starts as the one of the mission. */
  route: string[];
  /** Streets the player has shut for the car. */
  shut = new Set<string>();
  vars: Record<string, string> = {};
  history: Sent[] = [];
  /** Cookies the servers have set. */
  jar: Record<string, string> = {};
  /** What the server needs to repeat all this. */
  readonly trace = new Trace();
  /** While a tool sends thousands of requests, the history stays readable. */
  quiet = false;
  /** Steps the city had made before it started again. */
  past = 0;
  /** The request that has opened something, for the debrief. */
  hit: Req | null = null;
  private templates: Partial<Record<Tool, Template>> = {};
  /** The same for junctions the player controls by right. It opens nothing else. */
  private mine: Template | null = null;
  /** What is already behind the player, per way or under '' if there is only one. */
  private steps: Map<string, Steps>;
  private backend: Backend;
  private forced: { tool: Tool; id: string } | null = null;
  private ctx: Ctx;

  constructor(
    readonly mission: Mission,
    readonly site: Site,
    private events: Partial<Events> = {},
  ) {
    const { map } = site;
    this.map = map;
    this.places = plots(site, mission).places;
    this.route = mission.route;
    this.world = this.build();
    this.needs = map.routeNeeds(mission.route);
    this.backend = mission.create();
    this.steps = new Map(
      mission.ways?.map((w) => [w.id, new Steps(w.hints, w.tools)]) ?? [['', new Steps(mission.hints, toolsOf(mission))]],
    );
    if (mission.big) this.steps.set('plan', new Steps(mission.big.plan, toolsOf(mission)));
    this.ctx = {
      force: (id, axis) => {
        if (!this.world.force(id, axis, true)) return false;
        this.forced = { tool: 'light', id };
        return true;
      },
      act: (tool, id) => {
        const outcome = this.world.act(tool, id);
        if (outcome === 'done') this.forced = { tool, id };
        return outcome;
      },
      has: (id) => this.world.signals.has(id),
      now: () => this.now / 30,
    };
  }

  private build(): World {
    const { site, mission } = this;
    const { places, power, garage } = plots(site, mission);
    const gear = mission.gear ?? {};
    const devices: Devices = {
      signs: (gear.signs ?? []).map((s) => placeSign(site, s)),
      bridges: (gear.bridges ?? []).map((b) => placeBridge(site, b)),
      power: power && { id: gear.power!.id, plot: power, feeds: gear.power!.feeds, out: 0, rest: 0 },
      garage: garage && { id: gear.garage!.id, plot: garage, open: 0, inside: 0, leaving: 0 },
      radio: !!gear.radio,
      trucks: gear.trucks ?? 0,
      flood: gear.flood ? findLane(site, gear.flood).key : null,
      posts: (site.walks ?? []).map((w) => placePost(site, w)),
      canPost: !!gear.posts,
      tram: gear.tram ? placeTram(site, gear.tram) : null,
      cameras: (gear.cameras ?? []).map((c) => placeCamera(site, c)),
      stunt: gear.stunt ?? null,
      crash: !!gear.crash,
      taxi: !!gear.taxi,
      shut: shutLanes(site),
      stops: new Map(stopsOf(site, [...places, power, garage].filter((p) => !!p)).map((s) => [s.lane.key, s.s])),
    };
    const world = new World(site.map, this.route, mission.seed, mission.chase ?? null, places, devices, mission.limit, mission.traffic, !!mission.free, this.past, mission.ambush ?? null);
    world.nerve = mission.case || mission.free ? 0 : site.id === 'veresk' ? 1 : 2;
    world.watchers.sharp = SHARP.includes(site.id);
    world.onRunEnd = (run) => this.events.runEnd?.(run);
    return world;
  }

  /** Steps since the mission was opened. */
  get now() {
    return this.past + this.world.ticks;
  }

  launch() {
    if (this.world.running) return;
    this.trace.add([this.now, 'go']);
    this.world.launch();
  }

  /** The city from its first second, with the servers as they are. */
  anew() {
    this.past = this.now;
    this.trace.anew(this.past);
    if (this.route !== this.mission.route) this.trace.add([this.past, 'way', this.route]);
    this.world = this.build();
  }

  keep(): Kept {
    const { now, trace, vars, jar, history, hit, templates, mine, route, shut } = this;
    return { now, list: trace.list, vars, jar, history, hit, templates, mine, route, shut: [...shut], steps: [...this.steps].map(([way, s]) => [way, [...s.reached]]) };
  }

  /** Goes on where a page that was closed has stopped: the servers hear the same once more, the city begins from its first second. */
  resume(kept: Kept) {
    const { events } = this;
    this.events = {};
    try {
      for (const entry of kept.list) {
        this.past = entry[0];
        if (entry[1] === 'http') this.together(makeReq(entry[2], entry[3], entry[4], entry[5]), entry[6] ?? 1);
        else if (entry[1] === 'bus') this.sendFrame(entry[2]);
      }
      this.past = kept.now;
      this.world = this.build();
      Object.assign(this, { vars: kept.vars, jar: kept.jar, history: kept.history, hit: kept.hit, templates: kept.templates, mine: kept.mine });
      for (const [way, reached] of kept.steps) for (const i of reached) this.steps.get(way)?.reached.add(i);
      if (kept.route.join() !== this.mission.route.join() && this.reroute(kept.route)) this.shut = new Set(kept.shut);
      this.trace.list = kept.list;
      this.trace.anew(this.past);
      if (this.route !== this.mission.route) this.trace.add([this.past, 'way', this.route]);
    } finally {
      this.events = events;
    }
  }

  /** Sends the car another way. False if it cannot be driven or the car is already out. */
  reroute(route: string[]): boolean {
    const { mission, map, world } = this;
    if (!mission.gear?.detour || world.running || !fits(map, mission.route, route)) return false;
    this.route = route;
    this.needs = map.routeNeeds(route);
    world.route = route;
    return true;
  }

  /** Shuts a street for the car or opens it again. False if there is no other way. */
  avoid(a: string, b: string): boolean {
    const street = streetOf(a, b);
    const shut = new Set(this.shut);
    if (!shut.delete(street)) shut.add(street);
    const { mission, map } = this;
    const free = mission.route.slice(1).every((to, i) => !shut.has(streetOf(mission.route[i], to)));
    const { walks, rails } = this.world.gear.shut;
    const never = [...walks, ...rails].map((key) => streetOf(...(key.split('>') as [string, string])));
    const route = free ? mission.route : wayRound(map, mission.route, new Set([...shut, ...never]));
    if (!route || !this.reroute(route)) return false;
    this.shut = shut;
    this.trace.add([this.now, 'way', route]);
    return true;
  }

  /** Returns null if the host does not exist as far as the player can see. */
  request(req: Req): Res | null {
    return this.together(req, 1)[0];
  }

  /** The same request several times in the same instant. */
  together(req: Req, times: number): (Res | null)[] {
    const crowd = {};
    const all = Array.from({ length: times }, () => this.send(times > 1 ? { ...req, crowd } : req));
    const res = all.find((r) => r && r.status < 400) ?? all[0];
    this.trace.request(this.now, req, res, !!this.forced, this.quiet, times);
    if (!this.quiet) this.history = [{ req, status: res?.status ?? 0 }, ...this.history].slice(0, HISTORY);
    if (!this.mission.case) this.suspect(req, all);
    this.note({ sent: written(req), got: res ? `HTTP ${res.status}\n${lines(res.headers)}\n\n${res.body}` : '', unseen: this.quiet });
    const hit = this.takeForced();
    if (hit) this.gain({ kind: 'http', req, id: hit.id }, hit);
    return all;
  }

  /** The operators see doors being tried. */
  private suspect(req: Req, all: (Res | null)[]) {
    const bad = all.filter((r) => r && isRefusal(r.status));
    if (!bad.length || this.mission.free) return;
    const amount = bad.length * (this.quiet ? GUESSED : REFUSED);
    this.trace.noise(this.now, amount);
    this.world.suspect(amount);
    if (!this.quiet) this.events.refused?.(req.host, bad[0]!.status);
  }

  sniff(): string | null {
    return this.backend.bus?.sniff() ?? null;
  }

  sendFrame(frame: number[]): string | null {
    const { bus } = this.backend;
    if (!bus) return null;
    this.trace.add([this.now, 'bus', frame]);
    const answer = bus.send(frame, this.ctx);
    const hit = this.takeForced();
    if (hit) this.gain({ kind: 'bus', frame }, hit);
    return answer;
  }

  /** Everything the player does comes past here, whether it was typed or sent from the form. */
  note(act: Act) {
    if (!act.unseen) this.events.tried?.();
    const plan = this.steps.get('plan');
    const before = plan ? this.planned : 0;
    for (const s of this.steps.values()) s.note(act);
    if (plan && this.planned > before) this.events.planned?.(this.planned);
  }

  /** How many steps of the plan of a big job are done. The drive is the last one. */
  get planned(): number {
    const plan = this.steps.get('plan');
    if (!plan) return 0;
    const last = plan.hints.length - 1;
    return this.access ? last : Math.min(last, Math.max(-1, ...plan.reached) + 1);
  }

  /** For each hint: does the player know this already? */
  passed(way = ''): boolean[] {
    return this.steps.get(way)?.passed(this.owns) ?? [];
  }

  /** Anything at all under control? */
  get access() {
    return !!this.mission.free || Object.keys(this.templates).length > 0;
  }

  /** Did the player bring the car home, or was it luck? */
  get earned() {
    return this.access && this.world.used.size > 0;
  }

  owns = (tool: Tool) => !!this.mission.free || !!this.templates[tool];

  /** Would a click on this very thing do something? */
  obeys = (tool: Tool, id: string) => this.owns(tool) || (!!this.mine && tool === 'light' && this.isOwn(id));

  isOwn = (id: string) => !!this.mission.own?.includes(id);

  /** Repeats the working command for another junction. False if there is none yet. */
  aim = (id: string, axis: Axis): boolean => this.fire('light', id, axis) !== 'locked';

  /** The same for any device. The axis only matters to lights. */
  fire(tool: Tool, id: string, axis: Axis = 'NS'): 'locked' | 'busy' | 'done' | 'cut' | 'changed' {
    if (this.mission.free) return this.direct(tool, id, axis);
    const tpl = this.templates[tool] ?? (this.obeys(tool, id) ? this.mine : null);
    if (!tpl) return 'locked';
    const { cut, locked } = this.world.watchers;
    if (cut || locked) return cut ? 'cut' : 'changed';
    this.trace.add([this.now, 'use', tool, id, axis]);
    if (tpl.kind === 'bus') {
      const bus = this.backend.bus!;
      const answer = bus.send(bus.aim(tpl.frame, id, axis), this.ctx);
      this.events.replay?.(`bus ${id} ${axis}`, answer);
    } else {
      const req = retarget(tpl.req, tpl.id, id, tool === 'light' ? axis : null);
      const res = this.send(req);
      this.events.replay?.(tool === 'light' ? `${req.method} ${id} ${axis}` : `${req.method} ${id}`, String(res?.status ?? 'no answer'));
    }
    return this.takeForced() ? 'done' : 'busy';
  }

  /** Out through another machine, so that those who follow the line lose it. */
  relay(id: string) {
    const at = this.now;
    const outcome = this.world.watchers.relay(id);
    if (outcome === 'done' || outcome === 'watched') {
      this.trace.add([at, 'relay', id]);
      this.events.relay?.(outcome === 'done');
    }
    return outcome;
  }

  /** The keys are new, the hole is not: the request that opened the door opens it once more. */
  again(): boolean {
    if (!this.world.watchers.again()) return false;
    this.trace.add([this.now, 'again']);
    return true;
  }

  /** In the sandbox a click needs no request. */
  private direct(tool: Tool, id: string, axis: Axis): 'busy' | 'done' {
    const done = tool === 'light' ? this.world.force(id, axis) : this.world.act(tool, id) === 'done';
    return done ? 'done' : 'busy';
  }

  private send(req: Req): Res | null {
    const name = req.host.replace(/:80$/, '');
    const host = Object.hasOwn(this.backend.hosts, name) ? this.backend.hosts[name] : null;
    if (!host) return null;
    const jar = Object.entries(this.jar).map(([k, v]) => `${k}=${v}`);
    const cookie = [...jar, req.headers.cookie].filter(Boolean).join('; ');
    const whole = { ...req, headers: cookie ? { ...req.headers, cookie } : req.headers };
    const res = host(whole, this.ctx);
    const set = /^([^=;]+)=([^;]*)/.exec(res.headers['set-cookie'] ?? '');
    if (set) this.jar[set[1]] = set[2];
    return res;
  }

  private takeForced() {
    const hit = this.forced;
    this.forced = null;
    return hit;
  }

  private gain(template: Template, { tool, id }: { tool: Tool; id: string }) {
    // Typed by hand it works all the same.
    this.world.watchers.again();
    if (tool === 'light' && this.isOwn(id)) {
      const first = !this.mine && !this.owns('light');
      this.mine = template;
      if (first) this.events.own?.(id);
      return;
    }
    const first = !this.templates[tool];
    this.templates[tool] = template;
    if (template.kind === 'http') this.hit = template.req;
    if (first) this.events.access?.(tool, id);
  }
}

const lines = (headers: Record<string, string>) => Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\n');
const written = ({ method, host, target, headers, body }: Req) => `${method} ${host}${target}\n${lines(headers)}\n\n${body}`;

function retarget(req: Req, from: string, to: string, axis: Axis | null): Req {
  // Headers stay as they are: a token may well contain the letters NS.
  const swap = (s: string) => {
    const moved = s.replaceAll(from, to);
    return axis ? moved.replace(/(NS|EW)(?![A-Za-z])/g, axis) : moved;
  };
  const query = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, swap(v)]));
  return { ...req, path: swap(req.path), target: swap(req.target), query, body: swap(req.body) };
}
