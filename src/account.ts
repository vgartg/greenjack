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

interface Reply {
  user?: { name: string } | null;
  marks?: Marks;
  recovery?: string;
}

async function api(method: string, path: string, body?: unknown, keepalive = false): Promise<Reply> {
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
  name = '';
  private timer = 0;
  private dirty = false;

  constructor(
    private progress: Progress,
    private onChange: () => void,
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
    void this.greet();
  }

  private async greet() {
    try {
      const { user, marks } = await api('GET', 'me');
      if (user) this.enter(user.name, marks);
      else if (this.progress.owner) this.onChange();
    } catch {
      setTimeout(() => void (this.state === 'guest' && this.greet()), RETRY);
    }
  }

  private enter(name: string, raw: unknown) {
    const before = JSON.stringify(cleanMarks(raw));
    this.progress.adopt(name, cleanMarks(raw));
    this.name = name;
    this.state = 'in';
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
    this.enter(r.user!.name, r.marks);
  }

  /** Returns the recovery code. The server keeps only its hash, so this is the one chance to show it. */
  async register(name: string, password: string): Promise<string> {
    const r = await api('POST', 'register', { name, password, marks: this.carry(name) });
    this.enter(r.user!.name, r.marks);
    return r.recovery!;
  }

  async recover(name: string, code: string, password: string): Promise<string> {
    const r = await api('POST', 'recover', { name, code, password, marks: this.carry(name) });
    this.enter(r.user!.name, r.marks);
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

  async remove(password: string) {
    await api('POST', 'delete', { password });
    this.leave(true);
  }

  private leave(keep: boolean) {
    clearTimeout(this.timer);
    this.progress.release(keep);
    this.state = 'guest';
    this.sync = 'saved';
    this.dirty = false;
    this.name = '';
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
        this.name = '';
      } else {
        this.sync = 'waiting';
        clearTimeout(this.timer);
        this.timer = window.setTimeout(() => void this.push(), RETRY);
      }
      this.onChange();
    }
  }
}
