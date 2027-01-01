import type { Axis } from '../city/map';
import { rng, type Rng } from '../city/rng';
import type { Ctx } from '../missions/types';
import { makeReq, type Res } from '../net/http';
import type { Case, CaseHost, Patch, Row, Switch, Visitor } from './types';

export const clock = (s: number) => {
  const t = ((Math.floor(s) % 86400) + 86400) % 86400;
  return [t / 3600, (t / 60) % 60, t % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
};
export const seconds = (time: string) => time.split(':').reduce((n, x) => n * 60 + Number(x), 0);

const NIGHT = seconds('03:00:00');

interface Sending {
  headers?: Record<string, string>;
  body?: string;
  /** Instead of the tag of the visitor. */
  tag?: string;
}

/** The servers of a case with everybody who visits them, and the logs that come of it. */
export class Stage {
  rows: Row[] = [];
  now = NIGHT;
  readonly rnd: Rng;
  /** Where a switched light goes. Nothing moves until somebody listens. */
  onLight: (id: string, axis: Axis) => void = () => {};
  /** What has been read in this instant, while several requests arrive at once. */
  crowd: Record<string, boolean> | null = null;
  private lights = 0;
  private tag = '';
  private plans: { at: number; act: () => void }[] = [];
  private hosts: Record<string, CaseHost>;
  private ctx: Ctx;

  constructor(
    kase: Case,
    patch: Patch,
    readonly ids: string[],
    seed = 1,
  ) {
    this.rnd = rng(seed);
    this.ctx = {
      has: (id) => ids.includes(id),
      force: (id, axis) => {
        if (!ids.includes(id)) return false;
        this.lights++;
        this.onLight(id, axis);
        return true;
      },
      act: () => 'none',
      now: () => this.now,
    };
    this.hosts = kase.hosts(patch, this);
  }

  /** Writes a line. A line break inside starts another line, and who says what time that one shows? */
  log(log: string, text: string, more = '', ahead = 0) {
    const [first, ...rest] = text.split('\n');
    this.rows.push({ log, time: clock(this.now + ahead), text: first, more, tag: this.tag });
    for (const line of rest) {
      const m = /^(\d\d:\d\d:\d\d) (.*)$/.exec(line);
      this.rows.push({ log, time: m?.[1] ?? '', text: m?.[2] ?? line, more: '', tag: `${this.tag}-line` });
    }
  }

  /** Lines written meanwhile belong to this tag. */
  as<T>(tag: string, act: () => T): T {
    const before = this.tag;
    this.tag = tag;
    try {
      return act();
    } finally {
      this.tag = before;
    }
  }

  send(who: Visitor, method: string, url: string, { headers = {}, body = '', tag = who.tag }: Sending = {}): Res {
    const req = { ...makeReq(method, url, headers, body), ip: who.ip, ua: who.ua };
    const host = Object.hasOwn(this.hosts, req.host) ? this.hosts[req.host] : null;
    return host ? this.as(tag, () => host(req, this.ctx)) : { status: 0, headers: {}, body: '' };
  }

  /** Requests sent here arrive in the same instant: each sees what was there before all of them. */
  together(act: () => void) {
    this.crowd = {};
    try {
      act();
    } finally {
      this.crowd = null;
    }
  }

  /** Something that happens at a given time. */
  at(time: string | number, act: () => void) {
    this.plans.push({ at: typeof time === 'string' ? seconds(time) : time, act });
  }

  /** Again and again between two times, never quite on the minute. */
  every(from: string, to: string, step: number, act: (i: number) => void, jitter = step / 3) {
    let i = 0;
    for (let t = seconds(from); t < seconds(to); t += step) {
      const n = i++;
      this.at(Math.round(t + this.rnd() * jitter), () => act(n));
    }
  }

  play() {
    // One thing may lead to another, so look for the earliest each time.
    while (this.plans.length) {
      const next = this.plans.reduce((a, b) => (b.at < a.at ? b : a));
      this.plans.splice(this.plans.indexOf(next), 1);
      this.now = next.at;
      next.act();
    }
  }

  pick = <T>(list: readonly T[]): T => list[Math.floor(this.rnd() * list.length)];

  /** Does this really turn a light? */
  works(turn: Switch, id: string): boolean {
    const before = this.lights;
    turn(id, 'NS');
    return this.lights > before;
  }
}

/** Every request ends up in the log of the web server, whatever came of it. */
export const logged =
  (s: Stage, log: string, host: CaseHost, extra: (req: Parameters<CaseHost>[0]) => string = () => ''): CaseHost =>
  (req, ctx) => {
    const res = host(req, ctx);
    let plain = req.target;
    try {
      plain = decodeURIComponent(req.target.replace(/\+/g, ' '));
    } catch {
      /* shown as it came */
    }
    const more = [plain !== req.target && plain, req.ua].filter(Boolean).join('\n');
    s.log(log, `${req.ip} ${extra(req)}${req.method} ${req.target} ${res.status} ${res.body.length}`, more);
    return res;
  };
