import type { Step } from './daily/trace';
import { today } from './daily/days';
import type { Marks } from './marks';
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
}

/** The shift of the day: the fastest players and how this one is doing. */
export interface Table {
  day: number;
  total: number;
  top: { name: string | null; seconds: number; hints: number; me: boolean }[];
  /** `running`: seconds since the start, null before it and after the end. */
  me: { place: number | null; seconds: number | null; hints: number; running: number | null; streak: number } | null;
}

/** Players with the most lamps. Only those in it and the player at the keyboard are known here. */
export interface Rating {
  top: { name: string | null; lamps: number; me: boolean }[];
  me: { place: number | null; lamps: number } | null;
}

interface Reply {
  user?: Profile | null;
  /** Is there a way in through GitHub? */
  github?: boolean;
  url?: string;
  marks?: Marks;
  recovery?: string;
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
  rating: Rating | null = null;
  ratingFailed = false;
  /** When the shift of today began, by the clock of this computer. */
  private began = 0;
  private timer = 0;
  private dirty = false;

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
    addEventListener('online', () => this.dirty && this.later(0));
    // Closing the tab right after a mission must not lose it.
    addEventListener('pagehide', () => {
      if (this.state === 'in' && this.dirty) void api('PUT', 'marks', { marks: progress.marks }, true).catch(() => {});
    });
    const back = new URLSearchParams(location.search).get('github');
    if (back) history.replaceState(null, '', location.pathname);
    void this.greet(back);
  }

  /** Seconds since the shift of today was opened, or null if the clock stands still. */
  get running(): number | null {
    return this.table?.day === today() && this.table.me?.running != null ? Math.floor((Date.now() - this.began) / 1000) : null;
  }

  private async askTable(method: string, path: string, body?: unknown) {
    const { state } = this;
    try {
      const table = await api<Table>(method, path, body);
      // Somebody may have signed in or out meanwhile.
      if (state !== this.state) return;
      this.table = table;
      this.tableFailed = false;
      if (table.me?.running != null) this.began = Date.now() - table.me.running * 1000;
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
  async endShift(day: number, hints: number, trace: Step[]): Promise<boolean> {
    for (let i = 0; i < 3 && this.state === 'in'; i++) {
      try {
        await this.askTable('POST', 'daily/finish', { day, hints, trace });
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.code !== 'offline' && e.code !== 'server') return false;
        await new Promise((ok) => setTimeout(ok, 4000));
      }
    }
    return false;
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
      const { user, marks, github } = await api('GET', 'me');
      this.github = !!github;
      if (user) this.enter(user, marks);
      else if (this.progress.owner || back) this.onChange();
      if (back && back !== 'ok') this.onReturn(back);
    } catch {
      setTimeout(() => void (this.state === 'guest' && this.greet(back)), RETRY);
    }
  }

  private enter(me: Profile, raw: unknown) {
    const before = JSON.stringify(cleanMarks(raw));
    this.progress.adopt(me.name, cleanMarks(raw));
    this.me = me;
    this.state = 'in';
    this.table = null;
    this.rating = null;
    this.ratingFailed = false;
    if (JSON.stringify(this.progress.marks) !== before) this.later(0);
    this.onChange();
  }

  /** A guest who has earned something will want to sign up, not in. */
  progressIsHere() {
    return !this.progress.owner && Object.keys(this.progress.marks).length > 0;
  }

  /** Marks that may travel with a sign-in: a guest's, or this player's own from an expired session. */
  private carry(name: string) {
    return this.progress.canShare(name) ? this.progress.marks : {};
  }

  async login(name: string, password: string) {
    const r = await api('POST', 'login', { name, password, marks: this.carry(name) });
    this.enter(r.user!, r.marks);
  }

  /** Returns the recovery code. The server keeps only its hash, so this is the one chance to show it. */
  async register(name: string, password: string): Promise<string> {
    const r = await api('POST', 'register', { name, password, marks: this.carry(name) });
    this.enter(r.user!, r.marks);
    return r.recovery!;
  }

  async recover(name: string, code: string, password: string): Promise<string> {
    const r = await api('POST', 'recover', { name, code, password, marks: this.carry(name) });
    this.enter(r.user!, r.marks);
    return r.recovery!;
  }

  async logout() {
    clearTimeout(this.timer);
    // Nothing leaves this browser until the server has it.
    if (this.dirty) await this.push();
    if (this.dirty) throw new ApiError('offline');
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

  /** The password, or the name if there is no password. */
  async remove(proof: { password: string } | { name: string }) {
    await api('POST', 'delete', proof);
    this.leave(true);
  }

  private leave(keep: boolean) {
    clearTimeout(this.timer);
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
      const { marks } = await api('PUT', 'marks', { marks: this.progress.marks });
      if (this.state !== 'in') return;
      this.progress.adopt(this.name, cleanMarks(marks));
      // Something may have been earned while this was on its way.
      if (!this.dirty) this.sync = 'saved';
      this.onChange();
    } catch (e) {
      if (this.state !== 'in') return;
      this.dirty = true;
      if (e instanceof ApiError && e.code === 'session') {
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
