import { missions } from './cities';
import { today, weekIn } from './daily/days';
import type { Deed, Proofs } from './deeds';
import { load, store } from './storage';
import type { Letter, Step } from './letters';
import type { Level } from './levels';
import { cleanGarage, emptyGarage, type Garage, type Wear } from './garage';
import { lamps, type Marks } from './marks';
import type { Entry } from './trace';
import { cleanMarks, type Progress } from './progress';

/** `none`: this copy of the game is hosted without a server. */
export type State = 'none' | 'guest' | 'in';
export type Sync = 'saved' | 'saving' | 'waiting';

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly wait = 0,
  ) {
    super(code);
  }
}

/** What the server tells a player about their own account. */
export interface Profile {
  name: string;
  since: string;
  /** Is there one? A player from GitHub starts without. */
  password: boolean;
  github: string | null;
  sessions: number;
  /** Do others see the name in the tables? */
  listed: boolean;
  /** The end of the address of the player's page. */
  handle: string;
  /** The documents have to be accepted before anything more is stored. */
  asks: boolean;
  /** Only in the profile of the admin: the address of the panel, which opens nothing without the password. */
  admin?: string;
  /** What the server has seen with its own eyes: the rating and the awards come from this alone. */
  proofs: Proofs;
  /** When each award was given, in seconds since 1970. */
  awards: Record<string, number>;
}

/** What is ticked in the form. Both are needed. */
export interface Ticks {
  terms: boolean;
  data: boolean;
}

/** A mission made by a player, as others see it. */
export interface Shown {
  slug: string;
  level: Level;
  /** Only for the author. */
  state?: 'link' | 'asked' | 'open' | 'hidden';
  author: string | null;
  handle: string | null;
  wins: number;
  likes: number;
  /** The average of 1 easy, 2 fair, 3 hard, once three players have said something. */
  hard: number | null;
  created: string;
  /** The mission of the week. */
  week: boolean;
  mine: boolean;
  /** In the list: this player has got through. */
  won?: boolean;
  /** What this player thinks of it. Null before getting through. */
  vote?: Vote | null;
}

export interface Vote {
  liked: boolean;
  hard: number | null;
}

export interface Shelf {
  open: Shown[];
  mine: Shown[];
}

/** The page of a player. */
export interface Card {
  name: string;
  since: string;
  me: boolean;
  lamps: Record<string, [boolean, boolean, boolean]>;
  awards: Record<string, number>;
  shifts: { count: number; days: number[]; sprint: number | null };
  levels: Shown[];
  /** What is on the car and in the garage. */
  car?: Wear;
  /** Only on one's own page. */
  guests?: number;
  visits?: number;
  pure?: number;
  weeks: number;
}

/** The shift of the day: the fastest players and how this one is doing. */
export interface Table {
  day: number;
  total: number;
  top: { name: string | null; handle: string | null; seconds: number; hints: number; me: boolean }[];
  /** `running`: seconds since the start, null before it and after the end. */
  me: { place: number | null; seconds: number | null; hints: number; running: number | null; streak: number } | null;
}

/** Who has got through the mission of the week, by the time since Monday. */
export interface WeekTable {
  week: number;
  total: number;
  top: Table['top'];
  me: { place: number | null } | null;
}

/** Players with the most lamps. Only those in it and the player at the keyboard are known here. */
export interface Rating {
  top: { name: string | null; handle: string | null; lamps: number; me: boolean }[];
  me: { place: number | null; lamps: number } | null;
}

interface Reply {
  user?: Profile | null;
  /** Is there a way in through GitHub? */
  github?: boolean;
  url?: string;
  marks?: Marks;
  garage?: Garage;
  recovery?: string;
  proofs?: Proofs;
  fresh?: string[];
}

async function api<T = Reply>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      keepalive,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('offline');
  }
  let data;
  try {
    data = await res.json();
  } catch {
    // The host answers with a page of its own while the server is waking up.
    throw new ApiError('offline');
  }
  if (!res.ok) throw new ApiError(data.error ?? 'server', data.wait);
  return data;
}

const PAUSE = 700;
const RETRY = 15000;

/** Signs the player in and keeps the marks on the server up to date. The game never waits for it. */
export class Account {
  state: State = import.meta.env.VITE_STATIC ? 'none' : 'guest';
  sync: Sync = 'saved';
  me: Profile | null = null;
  github = false;
  table: Table | null = null;
  tableFailed = false;
  week: WeekTable | null = null;
  rating: Rating | null = null;
  ratingFailed = false;
  /** When the shift of today began, by the clock of this computer. */
  private began = 0;
  private timer = 0;
  private dirty = false;
  private sending = false;
  private again = 0;
  /** New awards, once each. */
  onAward: (ids: string[]) => void = () => {};
  /** The server has not accepted a run. */
  onRefused: (deed: Deed) => void = () => {};

  constructor(
    private progress: Progress,
    private onChange: () => void,
    /** Back from GitHub: what has come of it. */
    private onReturn: (result: string) => void,
  ) {
    if (this.state === 'none') return;
    progress.onEarn = () => {
      if (this.state === 'in') this.later(PAUSE);
    };
    addEventListener('online', () => {
      if (this.dirty) this.later(0);
      void this.sendDeeds();
    });
    // Closing the tab right after a mission must not lose it.
    addEventListener('pagehide', () => {
      if (this.state === 'in' && this.dirty) void api('PUT', 'marks', { marks: progress.marks, garage: progress.garage }, true).catch(() => {});
    });
    const back = new URLSearchParams(location.search).get('github');
    if (back) history.replaceState(null, '', location.pathname);
    void this.greet(back);
  }

  /** Something has been done. Sooner or later the server hears of it, in this order. */
  report(deed: Deed) {
    if (this.state === 'none') return;
    this.progress.report(deed);
    void this.sendDeeds();
  }

  private async sendDeeds() {
    const { progress } = this;
    clearTimeout(this.again);
    if (this.sending) return;
    this.sending = true;
    try {
      while (this.state === 'in' && !this.me!.asks && progress.deeds.length) {
        const deed = progress.deeds[0];
        const { name } = this;
        const at = () => this.state === 'in' && this.name === name && progress.deeds[0] === deed;
        try {
          const { proofs, fresh } = await api('POST', 'deed', { deed });
          if (!at()) continue;
          progress.reported();
          Object.assign(this.me!, { proofs });
          // The awards come with their dates.
          if (fresh?.length) {
            const now = Math.floor(Date.now() / 1000);
            this.me!.awards = { ...Object.fromEntries(fresh.map((id) => [id, now])), ...this.me!.awards };
            this.onAward(fresh);
          }
          if (this.rating) void this.loadRating();
          if (weekIn(deed.id) !== null) void this.loadWeek();
        } catch (e) {
          const code = e instanceof ApiError ? e.code : 'server';
          if (!['deed', 'trace', 'copied', 'size'].includes(code)) {
            const wait = e instanceof ApiError ? e.wait * 1000 : 0;
            if (code !== 'session' && code !== 'consent') this.again = window.setTimeout(() => void this.sendDeeds(), Math.max(RETRY, wait));
            break;
          }
          // It will not get better by asking again.
          if (!at()) continue;
          progress.reported();
          this.onRefused(deed);
        }
      }
    } finally {
      this.sending = false;
    }
    if (this.state === 'in') this.onChange();
  }

  /** Lamps the server has seen being lit. */
  get proven(): number {
    return missions.filter((m) => this.me && Object.hasOwn(this.me.proofs, m.id)).reduce((n, m) => n + lamps(this.me!.proofs[m.id], m).filter(Boolean).length, 0);
  }

  /** Seconds since the shift of today was opened, or null if the clock stands still. */
  get running(): number | null {
    return this.table?.day === today() && this.table.me?.running != null ? Math.floor((Date.now() - this.began) / 1000) : null;
  }

  private async askTable(method: string, path: string, body?: unknown) {
    const { state } = this;
    try {
      const { fresh, ...table } = await api<Table & { fresh?: string[] }>(method, path, body);
      // Somebody may have signed in or out meanwhile.
      if (state !== this.state) return;
      this.table = table;
      this.tableFailed = false;
      if (table.me?.running != null) this.began = Date.now() - table.me.running * 1000;
      return fresh;
    } catch (e) {
      this.tableFailed = true;
      throw e;
    } finally {
      this.onChange();
    }
  }

  loadTable() {
    if (this.state === 'none') return;
    void this.askTable('GET', 'daily').catch(() => {});
  }

  async loadWeek() {
    if (this.state === 'none') return;
    const { state } = this;
    try {
      const week = await api<WeekTable>('GET', 'weekly');
      if (state !== this.state) return;
      this.week = week;
    } catch {
      /* the sheet says that it is on its way */
    }
    this.onChange();
  }

  async loadRating() {
    if (this.state === 'none') return;
    const { state } = this;
    try {
      const rating = await api<Rating>('GET', 'rating');
      if (state !== this.state) return;
      this.rating = rating;
      this.ratingFailed = false;
    } catch {
      this.ratingFailed = true;
    }
    this.onChange();
  }

  /** The clock belongs to the server. If it sleeps, try until it wakes up. */
  async startShift(still: () => boolean) {
    while (this.state === 'in' && still() && !(this.table?.day === today() && this.table.me && (this.table.me.running !== null || this.table.me.seconds !== null))) {
      try {
        return await this.askTable('POST', 'daily/start', {});
      } catch (e) {
        if (e instanceof ApiError && e.code !== 'offline' && e.code !== 'server') return;
        await new Promise((ok) => setTimeout(ok, RETRY / 2));
      }
    }
  }

  /** False if the result does not count, for whatever reason. */
  async endShift(day: number, hints: number, trace: Entry[]): Promise<boolean> {
    for (let i = 0; i < 3 && this.state === 'in'; i++) {
      try {
        const fresh = await this.askTable('POST', 'daily/finish', { day, hints, trace });
        if (fresh?.length) await this.reload(fresh);
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.code !== 'offline' && e.code !== 'server') return false;
        await new Promise((ok) => setTimeout(ok, 4000));
      }
    }
    return false;
  }

  /** What the server knows about the player now. */
  private async reload(fresh: string[] = []) {
    const { user } = await api('GET', 'me');
    if (!user || this.state !== 'in') return;
    this.learn(user);
    if (fresh.length) this.onAward(fresh);
  }

  async setListed(on: boolean) {
    const { user } = await api('POST', 'listed', { on });
    this.learn(user!);
    // What is loaded still shows the row as it was.
    if (this.table) this.loadTable();
    if (this.rating) void this.loadRating();
  }

  get name() {
    return this.me?.name ?? '';
  }

  private async greet(back: string | null = null) {
    try {
      const { user, marks, garage, github } = await api('GET', 'me');
      this.github = !!github;
      if (user) this.enter(user, marks, garage);
      else if (this.progress.owner || back) this.onChange();
      if (back && back !== 'ok') this.onReturn(back);
    } catch {
      setTimeout(() => void (this.state === 'guest' && this.greet(back)), RETRY);
    }
  }

  private enter(me: Profile, raw: unknown, rawGarage: unknown) {
    const before = JSON.stringify([cleanMarks(raw), cleanGarage(rawGarage)]);
    this.progress.adopt(me.name, cleanMarks(raw), cleanGarage(rawGarage));
    this.me = me;
    this.state = 'in';
    this.table = null;
    this.rating = null;
    this.ratingFailed = false;
    if (!me.asks && JSON.stringify([this.progress.marks, this.progress.garage]) !== before) this.later(0);
    void this.sendDeeds();
    this.onChange();
  }

  /** A guest who has earned something will want to sign up, not in. */
  progressIsHere() {
    return !this.progress.owner && Object.keys(this.progress.marks).length > 0;
  }

  /** Marks that may travel with a sign-in: a guest's, or this player's own from an expired session. */
  private carry(name: string) {
    const own = this.progress.canShare(name);
    return { marks: own ? this.progress.marks : {}, garage: own ? this.progress.garage : emptyGarage() };
  }

  async login(name: string, password: string) {
    const r = await api('POST', 'login', { name, password, ...this.carry(name) });
    this.enter(r.user!, r.marks, r.garage);
  }

  /** Returns the recovery code. The server keeps only its hash, so this is the one chance to show it. */
  async register(name: string, password: string, accept: Ticks): Promise<string> {
    const r = await api('POST', 'register', { name, password, accept, ...this.carry(name) });
    this.enter(r.user!, r.marks, r.garage);
    return r.recovery!;
  }

  /** The last step for somebody new from GitHub. */
  async joinGithub(accept: Ticks) {
    const r = await api('POST', 'github/join', { accept });
    this.enter(r.user!, r.marks, r.garage);
  }

  async accept(accept: Ticks) {
    const { user } = await api('POST', 'accept', { accept });
    this.learn(user!);
    this.later(0);
    void this.sendDeeds();
  }

  async newHandle() {
    this.learn((await api('POST', 'handle', {})).user!);
  }

  player = (handle: string) => api<Card>('GET', `player?id=${encodeURIComponent(handle)}`);
  shelf = () => api<Shelf>('GET', 'levels');
  level = (slug: string) => api<Shown>('GET', `level?id=${encodeURIComponent(slug)}`);
  publish = (level: Level, trace: Entry[]) => api<Shown>('POST', 'level', { level, trace });
  askOpen = (id: string, on: boolean) => api<Shown>('POST', 'level/ask', { id, on });
  removeLevel = (id: string) => api('POST', 'level/remove', { id });
  vote = (id: string, vote: Vote) => api<Shown>('POST', 'level/vote', { id, ...vote });
  write = (letter: Letter, agree: boolean) => api('POST', 'letter', { ...letter, agree });

  /** Counted once in each browser, with no name. Whoever made the game does not count. */
  step(id: string, what: Step) {
    if (this.state === 'none' || this.me?.admin) return;
    const key = `${what[0]}${id}`;
    const seen = (load('steps') ?? '').split(' ').filter(Boolean);
    if (seen.includes(key)) return;
    store('steps', [...seen, key].slice(-600).join(' '));
    void api('POST', 'step', { id, what }).catch(() => {});
  }

  complain = (id: string, why: string) => api('POST', 'level/report', { id, why });

  /** Got through a mission of somebody else. */
  async guestWin(id: string, trace: Entry[]) {
    const { fresh } = await api('POST', 'level/win', { id, trace });
    if (fresh?.length) await this.reload(fresh);
  }

  async recover(name: string, code: string, password: string): Promise<string> {
    const r = await api('POST', 'recover', { name, code, password, ...this.carry(name) });
    this.enter(r.user!, r.marks, r.garage);
    return r.recovery!;
  }

  async logout() {
    clearTimeout(this.timer);
    if (!this.me!.asks) {
      // Nothing leaves this browser until the server has it.
      if (this.dirty) await this.push();
      void this.sendDeeds();
      for (let i = 0; i < 60 && this.sending; i++) await new Promise((ok) => setTimeout(ok, 500));
      if (this.dirty || this.progress.deeds.length) throw new ApiError('offline');
    }
    await api('POST', 'logout', {});
    this.leave(false);
  }

  /** Leaves the page for GitHub. Nothing earned here is lost: it waits in this browser. */
  async toGithub(link: boolean) {
    const { url } = await api('POST', 'github/start', { link });
    // The answer comes from our own server, but the way out leads to one place only.
    if (!url?.startsWith('https://github.com/login/oauth/authorize?')) throw new ApiError('server');
    location.assign(url);
  }

  private learn(me: Profile) {
    this.me = me;
    this.onChange();
  }

  async rename(name: string) {
    const { user } = await api('POST', 'rename', { name });
    this.progress.renameOwner(user!.name);
    this.learn(user!);
  }

  /** Returns the new recovery code: the old one belonged to the old password. */
  async setPassword(password: string, old?: string): Promise<string> {
    const { user, recovery } = await api('POST', 'password', { password, old });
    this.learn(user!);
    return recovery!;
  }

  async newCode(password: string): Promise<string> {
    return (await api('POST', 'code', { password })).recovery!;
  }

  async unlink(password: string) {
    this.learn((await api('POST', 'github/unlink', { password })).user!);
  }

  async closeOthers() {
    this.learn((await api('POST', 'others', {})).user!);
  }

  /** Asks for the password again and goes to the panel. */
  async openPanel(password: string) {
    const at = this.me!.admin!;
    let res: Response;
    try {
      res = await fetch(`${at}/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
    } catch {
      throw new ApiError('offline');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error ?? 'server', data.wait);
    location.assign(at);
  }

  /** The password, or the name if there is no password. */
  async remove(proof: { password: string } | { name: string }) {
    await api('POST', 'delete', proof);
    this.leave(true);
  }

  private leave(keep: boolean) {
    clearTimeout(this.timer);
    clearTimeout(this.again);
    this.progress.release(keep);
    this.state = 'guest';
    this.sync = 'saved';
    this.dirty = false;
    this.me = null;
    this.table = null;
    this.rating = null;
    this.ratingFailed = false;
    this.onChange();
  }

  private later(ms: number) {
    this.dirty = true;
    this.sync = 'saving';
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.push(), ms);
  }

  private async push() {
    this.dirty = false;
    try {
      const { marks, garage } = await api('PUT', 'marks', { marks: this.progress.marks, garage: this.progress.garage });
      if (this.state !== 'in') return;
      this.progress.adopt(this.name, cleanMarks(marks), cleanGarage(garage));
      // Something may have been earned while this was on its way.
      if (!this.dirty) this.sync = 'saved';
      this.onChange();
    } catch (e) {
      if (this.state !== 'in') return;
      this.dirty = true;
      if (e instanceof ApiError && e.code === 'consent') {
        // Waits until the documents are accepted.
        this.sync = 'waiting';
        void this.reload().catch(() => {});
      } else if (e instanceof ApiError && e.code === 'session') {
        // Signed out elsewhere: the marks stay here and wait for the same player.
        this.state = 'guest';
        this.me = null;
      } else {
        this.sync = 'waiting';
        clearTimeout(this.timer);
        this.timer = window.setTimeout(() => void this.push(), RETRY);
      }
      this.onChange();
    }
  }
}
