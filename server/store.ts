import pg from 'pg';
import { cleanGarage, emptyGarage, joinGarages, type Garage } from '../src/garage';
import { merge, type Marks } from '../src/marks';
import type { Career } from '../src/awards';
import type { Proofs } from '../src/deeds';
import type { Letter, Step } from '../src/letters';
import type { Level } from '../src/levels';
import { countLamps } from './lamps';
import { newHandle } from './secrets';

export interface Github {
  id: string;
  login: string;
}

export interface User {
  id: string;
  name: string;
  /** Empty for a player who only ever came through GitHub. The same goes for the recovery code. */
  pass: string;
  recovery: string;
  /** As the browser says. Opens cities and remembers hints, but counts for nothing in front of others. */
  marks: Marks;
  /** Things for the car. They change nothing in the game, so the browser is believed here as well. */
  garage: Garage;
  /** What the server has seen for itself. */
  proofs: Proofs;
  /** Awards and when they were given, in seconds since 1970. */
  awards: Record<string, number>;
  /** The end of the address of the player's page. Says nothing about the player and can be changed. */
  handle: string;
  /** Version of the documents the player has agreed to, or empty. */
  terms: string;
  /** GitHub's own number for the player, and the name it had when it was linked. */
  githubId: string | null;
  githubName: string | null;
  created: Date;
  /** Has agreed to be named in the tables and to have a page others can open. */
  listed: boolean;
  /** The one who runs the site. Given by the database at start, never by a request. */
  admin: boolean;
  /** Kept out by the admin. */
  blocked: boolean;
  /** The name is not fit to be shown, says the admin. */
  muted: boolean;
}

/** A line of the admin's list. */
export interface Player {
  id: string;
  name: string;
  handle: string;
  created: Date;
  lamps: number;
  levels: number;
  github: boolean;
  admin: boolean;
  listed: boolean;
  blocked: boolean;
  muted: boolean;
}

export interface Overview {
  players: number;
  week: number;
  blocked: number;
  online: number;
  shifts: number;
  levels: number;
  waiting: number;
  letters: number;
}

export interface StoredLetter extends Letter {
  id: string;
  at: Date;
  /** The player who was signed in. */
  name: string | null;
  done: boolean;
}

/** How many browsers have got how far in one mission. */
export type Funnel = Record<string, Partial<Record<Step, number>>>;

/** What somebody who has got through thinks of a mission. */
export interface Vote {
  liked: boolean;
  /** 1 easy, 2 fair, 3 hard. */
  hard: number | null;
}

export interface Note {
  at: Date;
  what: string;
  target: string;
  detail: string;
}

/** One player's shift of one day. */
/** Missions of the week stand in the same table as the shifts, below zero. */
export const rowOf = (week: number) => -week;

export interface Shift {
  userId: string;
  started: Date;
  /** Null while the clock is running. */
  seconds: number | null;
  hints: number;
}

export interface Place {
  userId: string;
  /** Both are null if the player would rather not be named. */
  name: string | null;
  handle: string | null;
  seconds: number;
  hints: number;
}

export interface Rated {
  userId: string;
  /** Both are null if the player would rather not be named. */
  name: string | null;
  handle: string | null;
  lamps: number;
}

/**
 * `link`: whoever has the address can play it. `asked`: the author would like it on the list. `open`: on the list.
 * `hidden`: taken down, by reports or by the admin.
 */
export type LevelState = 'link' | 'asked' | 'open' | 'hidden';

export interface StoredLevel {
  slug: string;
  userId: string;
  /** The author, if the author may be named. */
  author: string | null;
  handle: string | null;
  level: Level;
  state: LevelState;
  created: Date;
  /** Others who have got through. */
  wins: number;
  reports: number;
  likes: number;
  /** The average of 1 easy, 2 fair, 3 hard. Null until three players have said something. */
  hard: number | null;
  /** When the admin has made it the mission of the week. */
  picked: Date | null;
}

/** What the player has agreed to, with the version of the text. */
export interface Agreement {
  terms: string;
  listed: boolean;
}

export interface Store {
  /** Null if the name or the GitHub account is taken. */
  create(name: string, key: string, pass: string, recovery: string, marks: Marks, agreed: Agreement, github?: Github): Promise<User | null>;
  byHandle(handle: string): Promise<User | null>;
  /** A new address for the page. The old one leads nowhere. */
  newHandle(id: string): Promise<string>;
  accept(id: string, agreed: Agreement): Promise<void>;
  /** Changes what has been proved, one change after another even if two devices report at once. */
  prove(id: string, change: (now: Proofs) => Proofs): Promise<Proofs>;
  /** False if somebody else has already shown this very run. */
  claimRun(hash: string, id: string): Promise<boolean>;
  setAwards(id: string, awards: Record<string, number>): Promise<void>;
  career(id: string): Promise<Omit<Career, 'proofs'>>;
  /** False if the player has as many as allowed. */
  addLevel(slug: string, id: string, level: Level, most: number): Promise<boolean>;
  level(slug: string): Promise<StoredLevel | null>;
  /** One player's own, those on the list, those waiting for the admin, or the latest of all. */
  levels(which: { by: string } | 'open' | 'waiting' | 'all'): Promise<StoredLevel[]>;
  setLevelState(slug: string, state: LevelState): Promise<void>;
  /** The admin has looked: earlier complaints are settled. */
  clearReports(slug: string): Promise<void>;
  removeLevel(slug: string): Promise<void>;
  addWin(slug: string, id: string): Promise<void>;
  /** Counts each player once. Returns how many there are. */
  report(slug: string, id: string, why: string): Promise<number>;
  /** Does nothing for somebody who has not got through. */
  vote(slug: string, id: string, vote: Vote): Promise<void>;
  /** Null for somebody who has not got through. */
  voted(slug: string, id: string): Promise<Vote | null>;
  /** Missions of others this player has got through. */
  wonBy(id: string): Promise<string[]>;
  /** The one mission of the week, or none. */
  pick(slug: string | null): Promise<void>;
  /** One more browser has got this far on this day. */
  step(mission: string, what: Step, day: number): Promise<void>;
  funnel(since: number): Promise<Funnel>;
  addLetter(letter: Letter, userId: string | null): Promise<void>;
  letters(): Promise<StoredLetter[]>;
  setLetter(id: string, done: boolean): Promise<boolean>;
  removeLetter(id: string): Promise<boolean>;
  byGithub(githubId: string): Promise<User | null>;
  /** False if the name is taken. */
  rename(id: string, name: string, key: string): Promise<boolean>;
  /** False if somebody else has linked it. Null takes the link away. */
  link(id: string, github: Github | null): Promise<boolean>;
  byKey(key: string): Promise<User | null>;
  setPassword(id: string, pass: string, recovery: string): Promise<void>;
  addMarks(id: string, marks: Marks): Promise<Marks>;
  addGarage(id: string, garage: Garage): Promise<Garage>;
  remove(id: string): Promise<void>;
  openSession(hash: string, id: string, days: number): Promise<void>;
  session(hash: string): Promise<{ user: User; daysLeft: number } | null>;
  closeSession(hash: string): Promise<void>;
  closeAll(id: string): Promise<void>;
  /** Signs out every device but this one. */
  closeOthers(id: string, hash: string): Promise<void>;
  countSessions(id: string): Promise<number>;
  setListed(id: string, listed: boolean, terms: string): Promise<void>;
  /** Starts the clock, or returns the one that is running. */
  startShift(day: number, id: string): Promise<Shift>;
  shift(day: number, id: string): Promise<Shift | null>;
  /** Stops the clock once. Later calls change nothing. */
  endShift(day: number, id: string, seconds: number, hints: number): Promise<void>;
  /** This player has got through the mission of a week, so many seconds after it began. Only the first time counts. */
  endWeek(week: number, id: string, seconds: number, hints: number): Promise<void>;
  /** The fastest of a day, how many there are, and the place of one of them. */
  table(day: number, size: number, id: string | null): Promise<{ top: Place[]; total: number; place: number | null }>;
  /** Players with the most lamps, and the place of one of them. Of two equals the one who got there first is higher. */
  rating(size: number, id: string | null): Promise<{ top: Rated[]; place: number | null; lamps: number }>;
  /** Finished days of a player, the latest first. */
  daysOf(id: string): Promise<number[]>;

  /** Makes this account the admin if there is none. Both the name and the GitHub number have to fit. */
  appoint(key: string, githubId: string): Promise<void>;
  byId(id: string): Promise<User | null>;
  overview(): Promise<Overview>;
  /** By a part of the name, or the latest. */
  players(find: string): Promise<Player[]>;
  /** Signs the player out everywhere, too. */
  setBlocked(id: string, on: boolean): Promise<void>;
  setMuted(id: string, on: boolean): Promise<void>;
  /** Takes away everything that counts in front of others: proofs, awards and shifts. */
  reset(id: string): Promise<void>;
  /** What the admin has done. Can only grow. */
  note(what: string, target: string, detail: string): Promise<void>;
  journal(): Promise<Note[]>;
}

const DAY = 86400000;
/** Devices signed in at once. The oldest one gives way. */
export const MAX_SESSIONS = 20;

/** For development and tests: forgets everything on exit. */
export class MemoryStore implements Store {
  private users = new Map<string, User & { key: string; lamps: number; since: number }>();
  private runs = new Map<string, string>();
  private made = new Map<string, Omit<StoredLevel, 'author' | 'handle' | 'wins' | 'reports' | 'likes' | 'hard'> & { won: Set<string>; told: Set<string>; votes: Map<string, Vote> }>();
  private ticks = 0;
  private sessions = new Map<string, { id: string; expires: number }>();
  private last = 0;
  private shifts = new Map<string, Shift & { day: number }>();

  async create(name: string, key: string, pass: string, recovery: string, marks: Marks, agreed: Agreement, github?: Github) {
    if ((await this.byKey(key)) || (github && (await this.byGithub(github.id)))) return null;
    const user = { id: String(++this.last), name, key, pass, recovery, marks, garage: emptyGarage(), proofs: {}, awards: {}, handle: newHandle(), ...agreed, admin: false, blocked: false, muted: false, githubId: github?.id ?? null, githubName: github?.login ?? null, created: new Date(), lamps: 0, since: ++this.ticks };
    this.users.set(user.id, user);
    return user;
  }
  async byKey(key: string) {
    return [...this.users.values()].find((u) => u.key === key) ?? null;
  }
  async byGithub(githubId: string) {
    return [...this.users.values()].find((u) => u.githubId === githubId) ?? null;
  }
  async rename(id: string, name: string, key: string) {
    const other = await this.byKey(key);
    if (other && other.id !== id) return false;
    Object.assign(this.users.get(id)!, { name, key });
    return true;
  }
  async link(id: string, github: Github | null) {
    const other = github && (await this.byGithub(github.id));
    if (other && other.id !== id) return false;
    Object.assign(this.users.get(id)!, { githubId: github?.id ?? null, githubName: github?.login ?? null });
    return true;
  }
  async setPassword(id: string, pass: string, recovery: string) {
    Object.assign(this.users.get(id)!, { pass, recovery });
  }
  async addMarks(id: string, marks: Marks) {
    const user = this.users.get(id)!;
    user.marks = merge(user.marks, marks);
    return user.marks;
  }
  async addGarage(id: string, garage: Garage) {
    const user = this.users.get(id)!;
    return (user.garage = joinGarages(user.garage, garage));
  }
  async byHandle(handle: string) {
    return [...this.users.values()].find((u) => u.handle === handle) ?? null;
  }
  async newHandle(id: string) {
    return (this.users.get(id)!.handle = newHandle());
  }
  async accept(id: string, agreed: Agreement) {
    Object.assign(this.users.get(id)!, agreed);
  }
  async prove(id: string, change: (now: Proofs) => Proofs) {
    const user = this.users.get(id)!;
    user.proofs = change(user.proofs);
    const lamps = countLamps(user.proofs);
    if (lamps !== user.lamps) Object.assign(user, { lamps, since: ++this.ticks });
    return user.proofs;
  }
  async claimRun(hash: string, id: string) {
    if (!this.runs.has(hash)) this.runs.set(hash, id);
    return this.runs.get(hash) === id;
  }
  async setAwards(id: string, awards: Record<string, number>) {
    const user = this.users.get(id)!;
    user.awards = { ...awards, ...user.awards };
  }
  async career(id: string) {
    const all = [...this.shifts.values()].filter((s) => s.userId === id && s.seconds !== null);
    const fast = all.filter((s) => s.day > 0 && !s.hints).map((s) => s.seconds!);
    const levels = [...this.made.values()];
    return {
      days: await this.daysOf(id),
      sprint: fast.length ? Math.min(...fast) : null,
      weeks: all.filter((s) => s.day < 0).length,
      pure: all.filter((s) => s.day < 0 && !s.hints).length,
      guests: new Set(levels.filter((l) => l.userId === id).flatMap((l) => [...l.won])).size,
      visits: levels.filter((l) => l.won.has(id)).length,
    };
  }
  private told(slug: string): StoredLevel | null {
    const l = this.made.get(slug);
    if (!l) return null;
    const { won, told, votes, ...rest } = l;
    const hard = [...votes.values()].flatMap((v) => v.hard ?? []);
    const by = this.users.get(l.userId)!;
    return { ...rest, state: by.blocked ? 'hidden' : rest.state, author: by.listed ? by.name : null, handle: by.listed ? by.handle : null, wins: won.size, reports: told.size, likes: [...votes.values()].filter((v) => v.liked).length, hard: hard.length < 3 ? null : hard.reduce((a, b) => a + b) / hard.length };
  }
  async addLevel(slug: string, id: string, level: Level, most: number) {
    if ([...this.made.values()].filter((l) => l.userId === id).length >= most) return false;
    this.made.set(slug, { slug, userId: id, level, state: 'link', created: new Date(), picked: null, won: new Set(), told: new Set(), votes: new Map() });
    return true;
  }
  async level(slug: string) {
    return this.told(slug);
  }
  async levels(which: { by: string } | 'open' | 'waiting' | 'all') {
    const all = [...this.made.keys()].map((s) => this.told(s)!).reverse();
    if (typeof which === 'object') return all.filter((l) => l.userId === which.by);
    if (which === 'all') return all.slice(0, 200);
    return which === 'open' ? all.filter((l) => l.state === 'open').sort((a, b) => b.wins - a.wins).slice(0, 200) : all.filter((l) => l.state === 'asked' || l.reports > 0);
  }
  async setLevelState(slug: string, state: LevelState) {
    this.made.get(slug)!.state = state;
  }
  async clearReports(slug: string) {
    this.made.get(slug)!.told.clear();
  }
  async removeLevel(slug: string) {
    this.made.delete(slug);
  }
  async addWin(slug: string, id: string) {
    this.made.get(slug)!.won.add(id);
  }
  async vote(slug: string, id: string, vote: Vote) {
    const l = this.made.get(slug)!;
    if (l.won.has(id)) l.votes.set(id, vote);
  }
  async voted(slug: string, id: string) {
    const l = this.made.get(slug)!;
    return l.won.has(id) ? (l.votes.get(id) ?? { liked: false, hard: null }) : null;
  }
  async wonBy(id: string) {
    return [...this.made.values()].filter((l) => l.won.has(id)).map((l) => l.slug);
  }
  async pick(slug: string | null) {
    for (const l of this.made.values()) l.picked = l.slug === slug ? new Date() : null;
  }
  private steps: { mission: string; what: Step; day: number }[] = [];
  async step(mission: string, what: Step, day: number) {
    this.steps.push({ mission, what, day });
  }
  async funnel(since: number) {
    const out: Funnel = {};
    for (const { mission, what, day } of this.steps) if (day >= since) (out[mission] ??= {})[what] = (out[mission][what] ?? 0) + 1;
    return out;
  }
  private post: (Letter & { id: string; at: Date; userId: string | null; done: boolean })[] = [];
  private posted = 0;
  async addLetter(letter: Letter, userId: string | null) {
    this.post.unshift({ ...letter, id: String(++this.posted), at: new Date(), userId, done: false });
  }
  async letters() {
    return [...this.post].sort((a, b) => Number(a.done) - Number(b.done)).map(({ userId, ...l }) => ({ ...l, name: (userId && this.users.get(userId)?.name) || null }));
  }
  async setLetter(id: string, done: boolean) {
    const l = this.post.find((x) => x.id === id);
    if (l) l.done = done;
    return !!l;
  }
  async removeLetter(id: string) {
    const n = this.post.length;
    this.post = this.post.filter((x) => x.id !== id);
    return this.post.length < n;
  }
  async report(slug: string, id: string) {
    return this.made.get(slug)!.told.add(id).size;
  }
  async remove(id: string) {
    this.users.delete(id);
    this.post = this.post.filter((l) => l.userId !== id);
    for (const [key, s] of this.shifts) if (s.userId === id) this.shifts.delete(key);
    for (const [hash, by] of this.runs) if (by === id) this.runs.delete(hash);
    for (const [slug, l] of this.made) {
      if (l.userId === id) this.made.delete(slug);
      l.won.delete(id);
      l.told.delete(id);
      l.votes.delete(id);
    }
    await this.closeAll(id);
  }
  async openSession(hash: string, id: string, days: number) {
    this.sessions.delete(hash);
    this.sessions.set(hash, { id, expires: Date.now() + days * DAY });
    const own = [...this.sessions].filter(([, s]) => s.id === id);
    for (const [old] of own.slice(0, -MAX_SESSIONS)) this.sessions.delete(old);
  }
  async session(hash: string) {
    const s = this.sessions.get(hash);
    const user = s && this.users.get(s.id);
    if (!user || user.blocked || s.expires < Date.now()) return null;
    return { user, daysLeft: (s.expires - Date.now()) / DAY };
  }
  async closeSession(hash: string) {
    this.sessions.delete(hash);
  }
  async closeAll(id: string) {
    for (const [hash, s] of this.sessions) if (s.id === id) this.sessions.delete(hash);
  }
  async closeOthers(id: string, keep: string) {
    for (const [hash, s] of this.sessions) if (s.id === id && hash !== keep) this.sessions.delete(hash);
  }
  async countSessions(id: string) {
    return [...this.sessions.values()].filter((s) => s.id === id && s.expires > Date.now()).length;
  }
  async setListed(id: string, listed: boolean) {
    this.users.get(id)!.listed = listed;
  }
  async startShift(day: number, id: string) {
    const key = `${day} ${id}`;
    if (!this.shifts.has(key)) this.shifts.set(key, { day, userId: id, started: new Date(), seconds: null, hints: 0 });
    return this.shifts.get(key)!;
  }
  async shift(day: number, id: string) {
    return this.shifts.get(`${day} ${id}`) ?? null;
  }
  async endShift(day: number, id: string, seconds: number, hints: number) {
    const s = this.shifts.get(`${day} ${id}`);
    if (s?.seconds === null) Object.assign(s, { seconds, hints });
  }
  async endWeek(week: number, id: string, seconds: number, hints: number) {
    const key = `${rowOf(week)} ${id}`;
    if (!this.shifts.has(key)) this.shifts.set(key, { day: rowOf(week), userId: id, started: new Date(), seconds, hints });
  }
  async table(day: number, size: number, id: string | null) {
    const all = [...this.shifts.values()].filter((s) => s.day === day && s.seconds !== null && !this.users.get(s.userId)!.blocked).sort((a, b) => a.seconds! - b.seconds! || Number(a.userId) - Number(b.userId));
    const top = all.slice(0, size).map(({ userId, seconds, hints }) => {
      const { name, handle, listed } = this.users.get(userId)!;
      return { userId, name: listed ? name : null, handle: listed ? handle : null, seconds: seconds!, hints };
    });
    const at = all.findIndex((s) => s.userId === id);
    return { top, total: all.length, place: at < 0 ? null : at + 1 };
  }
  async rating(size: number, id: string | null) {
    const all = [...this.users.values()].filter((u) => u.lamps > 0 && !u.blocked).sort((a, b) => b.lamps - a.lamps || a.since - b.since);
    const at = all.findIndex((u) => u.id === id);
    return {
      top: all.slice(0, size).map(({ id: userId, name, handle, listed, lamps }) => ({ userId, name: listed ? name : null, handle: listed ? handle : null, lamps })),
      place: at < 0 ? null : at + 1,
      lamps: all[at]?.lamps ?? 0,
    };
  }
  async daysOf(id: string) {
    return [...this.shifts.values()].filter((s) => s.userId === id && s.seconds !== null && s.day > 0).map((s) => s.day).sort((a, b) => b - a);
  }
  private notes: Note[] = [];
  async appoint(key: string, githubId: string) {
    const all = [...this.users.values()];
    const user = all.find((u) => u.key === key && u.githubId === githubId);
    if (user && !all.some((u) => u.admin)) user.admin = true;
  }
  async byId(id: string) {
    return this.users.get(id) ?? null;
  }
  async overview() {
    const users = [...this.users.values()];
    const levels = await this.levels('all');
    return {
      players: users.length,
      week: users.filter((u) => Date.now() - u.created.getTime() < 7 * DAY).length,
      blocked: users.filter((u) => u.blocked).length,
      online: new Set([...this.sessions.values()].map((s) => s.id)).size,
      shifts: [...this.shifts.values()].filter((s) => s.seconds !== null && s.day === Math.floor(Date.now() / DAY)).length,
      levels: levels.length,
      waiting: (await this.levels('waiting')).length,
      letters: this.post.filter((l) => !l.done).length,
    };
  }
  async players(find: string) {
    return [...this.users.values()]
      .filter((u) => u.key.includes(find.normalize('NFKC').toLowerCase()))
      .reverse()
      .slice(0, 100)
      .map(({ id, name, handle, created, lamps, githubId, admin, listed, blocked, muted }) => ({ id, name, handle, created, lamps, levels: [...this.made.values()].filter((l) => l.userId === id).length, github: !!githubId, admin, listed, blocked, muted }));
  }
  async setBlocked(id: string, on: boolean) {
    this.users.get(id)!.blocked = on;
    if (on) await this.closeAll(id);
  }
  async setMuted(id: string, on: boolean) {
    Object.assign(this.users.get(id)!, { muted: on, listed: !on });
  }
  async reset(id: string) {
    Object.assign(this.users.get(id)!, { proofs: {}, awards: {}, lamps: 0 });
    for (const [key, s] of this.shifts) if (s.userId === id) this.shifts.delete(key);
  }
  async note(what: string, target: string, detail: string) {
    this.notes.unshift({ at: new Date(), what, target, detail });
  }
  async journal() {
    return this.notes.slice(0, 200);
  }
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    key text NOT NULL UNIQUE,
    pass text NOT NULL,
    recovery text NOT NULL,
    marks jsonb NOT NULL DEFAULT '{}',
    created timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS sessions (
    hash text PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    expires timestamptz NOT NULL
  );
  ALTER TABLE users ADD COLUMN IF NOT EXISTS github_id text UNIQUE;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS github_name text;
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS listed boolean NOT NULL DEFAULT false;
  CREATE TABLE IF NOT EXISTS shifts (
    day integer NOT NULL,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    started timestamptz NOT NULL DEFAULT now(),
    seconds integer,
    hints integer NOT NULL DEFAULT 0,
    PRIMARY KEY (day, user_id)
  );
  CREATE INDEX IF NOT EXISTS shifts_table ON shifts (day, seconds);
  CREATE INDEX IF NOT EXISTS shifts_user ON shifts (user_id);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS lamps integer;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS lamps_at timestamptz NOT NULL DEFAULT now();
  DROP INDEX IF EXISTS users_rating;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS proofs jsonb NOT NULL DEFAULT '{}';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS awards jsonb NOT NULL DEFAULT '{}';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS proven integer NOT NULL DEFAULT 0;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS proven_at timestamptz NOT NULL DEFAULT now();
  ALTER TABLE users ADD COLUMN IF NOT EXISTS handle text UNIQUE;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS terms text NOT NULL DEFAULT '';
  -- Ticked before there was a document to agree to: asked again together with the others.
  UPDATE users SET listed = false WHERE listed AND terms = '';
  CREATE INDEX IF NOT EXISTS users_proven ON users (proven DESC, proven_at, id) WHERE proven > 0;
  -- Who has agreed to what and when: the law asks the site to be able to show it.
  CREATE TABLE IF NOT EXISTS agreements (
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    what text NOT NULL,
    version text NOT NULL,
    given boolean NOT NULL,
    at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS agreements_user ON agreements (user_id);
  CREATE TABLE IF NOT EXISTS runs (
    hash text PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS runs_user ON runs (user_id);
  CREATE TABLE IF NOT EXISTS levels (
    slug text PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    level jsonb NOT NULL,
    state text NOT NULL DEFAULT 'link',
    created timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS levels_user ON levels (user_id);
  CREATE INDEX IF NOT EXISTS levels_state ON levels (state) WHERE state <> 'link';
  CREATE TABLE IF NOT EXISTS wins (
    slug text NOT NULL REFERENCES levels ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (slug, user_id)
  );
  CREATE INDEX IF NOT EXISTS wins_user ON wins (user_id);
  CREATE TABLE IF NOT EXISTS reports (
    slug text NOT NULL REFERENCES levels ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
    why text NOT NULL,
    at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (slug, user_id)
  );
  CREATE INDEX IF NOT EXISTS reports_user ON reports (user_id);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS admin boolean NOT NULL DEFAULT false;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked boolean NOT NULL DEFAULT false;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS muted boolean NOT NULL DEFAULT false;
  -- There can be one admin and no second.
  CREATE UNIQUE INDEX IF NOT EXISTS users_admin ON users (admin) WHERE admin;
  CREATE TABLE IF NOT EXISTS admin_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    what text NOT NULL,
    target text NOT NULL,
    detail text NOT NULL
  );
  ALTER TABLE levels ADD COLUMN IF NOT EXISTS picked timestamptz;
  CREATE TABLE IF NOT EXISTS votes (
    slug text NOT NULL,
    user_id bigint NOT NULL,
    liked boolean NOT NULL,
    hard smallint CHECK (hard BETWEEN 1 AND 3),
    PRIMARY KEY (slug, user_id),
    -- A vote belongs to a win and goes with it.
    FOREIGN KEY (slug, user_id) REFERENCES wins ON DELETE CASCADE
  );
  -- Numbers only: nothing here says who it was.
  CREATE TABLE IF NOT EXISTS steps (
    day integer NOT NULL,
    mission text NOT NULL,
    what text NOT NULL,
    n integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, mission, what)
  );
  CREATE TABLE IF NOT EXISTS letters (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    user_id bigint REFERENCES users ON DELETE CASCADE,
    kind text NOT NULL,
    text text NOT NULL,
    contact text NOT NULL,
    about text NOT NULL,
    device text NOT NULL,
    commands jsonb NOT NULL,
    done boolean NOT NULL DEFAULT false
  );
  CREATE INDEX IF NOT EXISTS letters_user ON letters (user_id);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS garage jsonb NOT NULL DEFAULT '{}';
`;

const COLUMNS = 'users.id::text, name, pass, recovery, marks, garage, proofs, awards, handle, terms, github_id AS "githubId", github_name AS "githubName", created, listed, admin, blocked, muted';
const APPOINT = 'UPDATE users SET admin = true WHERE key = $1 AND github_id = $2 AND NOT EXISTS (SELECT 1 FROM users WHERE admin)';
/** Postgres refuses a second row with the same name or GitHub account. */
const isTaken = (e: unknown) => (e as { code?: string }).code === '23505';

/** Over the internet the database must prove who it is, whatever the address says about encryption. */
export function secured(url: string): string {
  const u = new URL(url);
  if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return url;
  u.searchParams.set('sslmode', 'verify-full');
  return u.href;
}

export class PgStore implements Store {
  private pool: pg.Pool;
  private ready: Promise<unknown> | null = null;

  /** `owner` is made the admin at start, if there is none. */
  constructor(
    url: string,
    private owner?: { key: string; github: string },
  ) {
    // Idle connections close soon, so a free database can fall asleep.
    this.pool = new pg.Pool({
      connectionString: secured(url),
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
      query_timeout: 15000,
    });
    this.pool.on('error', (e) => console.error('database connection lost:', e.message));
  }

  private async query<T extends pg.QueryResultRow>(sql: string, args: unknown[] = []) {
    // The first request creates the tables. If the database was down, the next one tries again.
    this.ready ??= this.prepare().catch((e) => {
      this.ready = null;
      throw e;
    });
    await this.ready;
    return this.pool.query<T>(sql, args);
  }

  private async prepare() {
    await this.pool.query(SCHEMA);
    // The policy promises it.
    await this.pool.query("DELETE FROM letters WHERE at < now() - interval '1 year'");
    if (this.owner) await this.pool.query(APPOINT, [this.owner.key, this.owner.github]);
    // What a lamp is given for has changed before and may change again: the rating counts by the rule of today.
    const { rows: counted } = await this.pool.query<{ id: string; proofs: Proofs; proven: number }>("SELECT id::text, proofs, proven FROM users WHERE proofs <> '{}'");
    for (const { id, proofs, proven } of counted) {
      const lamps = countLamps(proofs);
      if (lamps !== proven) await this.pool.query('UPDATE users SET proven = $2 WHERE id = $1', [id, lamps]);
    }
    // Players from before there were pages.
    const { rows } = await this.pool.query<{ id: string }>('SELECT id::text FROM users WHERE handle IS NULL');
    for (const { id } of rows) await this.pool.query('UPDATE users SET handle = $2 WHERE id = $1 AND handle IS NULL', [id, newHandle()]);
  }

  async create(name: string, key: string, pass: string, recovery: string, marks: Marks, { terms, listed }: Agreement, github?: Github) {
    const { rows } = await this.query<User>(
      `WITH made AS (
         INSERT INTO users (name, key, pass, recovery, marks, github_id, github_name, handle, terms, listed) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT DO NOTHING RETURNING *
       ), noted AS (
         INSERT INTO agreements (user_id, what, version, given) SELECT id, what, $9, true FROM made, unnest(ARRAY['terms', 'data']) AS what
       ) SELECT ${COLUMNS.replace('users.', '')} FROM made`,
      [name, key, pass, recovery, JSON.stringify(marks), github?.id ?? null, github?.login ?? null, newHandle(), terms, listed],
    );
    return rows[0] ?? null;
  }
  async byHandle(handle: string) {
    const { rows } = await this.query<User>(`SELECT ${COLUMNS} FROM users WHERE handle = $1`, [handle]);
    return rows[0] ?? null;
  }
  async newHandle(id: string) {
    const handle = newHandle();
    await this.query('UPDATE users SET handle = $2 WHERE id = $1', [id, handle]);
    return handle;
  }
  async accept(id: string, { terms, listed }: Agreement) {
    await this.query(
      `WITH now AS (UPDATE users SET terms = $2, listed = $3 WHERE id = $1 RETURNING id)
       INSERT INTO agreements (user_id, what, version, given) SELECT id, what, $2, true FROM now, unnest(ARRAY['terms', 'data']) AS what`,
      [id, terms, listed],
    );
  }
  async prove(id: string, change: (now: Proofs) => Proofs) {
    return this.locked(async (client) => {
      const { rows } = await client.query<{ proofs: Proofs }>('SELECT proofs FROM users WHERE id = $1 FOR UPDATE', [id]);
      const proofs = change(rows[0]?.proofs ?? {});
      await client.query('UPDATE users SET proofs = $2, proven = $3, proven_at = CASE WHEN proven = $3 THEN proven_at ELSE now() END WHERE id = $1', [id, JSON.stringify(proofs), countLamps(proofs)]);
      return proofs;
    });
  }
  async claimRun(hash: string, id: string) {
    await this.query('INSERT INTO runs (hash, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [hash, id]);
    const { rows } = await this.query<{ by: string }>('SELECT user_id::text AS by FROM runs WHERE hash = $1', [hash]);
    return rows[0]?.by === id;
  }
  async setAwards(id: string, awards: Record<string, number>) {
    await this.query('UPDATE users SET awards = $2::jsonb || awards WHERE id = $1', [id, JSON.stringify(awards)]);
  }
  async career(id: string) {
    const [days, { rows }] = await Promise.all([
      this.daysOf(id),
      this.query<Omit<Career, 'proofs' | 'days'>>(
        `SELECT (SELECT min(seconds) FROM shifts WHERE user_id = $1 AND hints = 0 AND day > 0) AS sprint,
           (SELECT count(*)::int FROM shifts WHERE user_id = $1 AND day < 0) AS weeks,
           (SELECT count(*)::int FROM shifts WHERE user_id = $1 AND day < 0 AND hints = 0) AS pure,
           (SELECT count(DISTINCT wins.user_id)::int FROM wins JOIN levels USING (slug) WHERE levels.user_id = $1) AS guests,
           (SELECT count(*)::int FROM wins WHERE user_id = $1) AS visits`,
        [id],
      ),
    ]);
    return { days, ...rows[0] };
  }
  async addLevel(slug: string, id: string, level: Level, most: number) {
    return this.locked(async (client) => {
      // The player's row is the lock: two at once must not get past the limit.
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [id]);
      const { rowCount } = await client.query('INSERT INTO levels (slug, user_id, level) SELECT $1, $2, $3 WHERE (SELECT count(*) FROM levels WHERE user_id = $2) < $4', [slug, id, JSON.stringify(level), most]);
      return rowCount === 1;
    });
  }
  private async find(rest: string, args: unknown[] = []) {
    const { rows } = await this.query<StoredLevel>(
      `SELECT slug, levels.user_id::text AS "userId", CASE WHEN listed THEN name END AS author, CASE WHEN listed THEN handle END AS handle, level, CASE WHEN blocked THEN 'hidden' ELSE state END AS state, levels.created, picked,
         (SELECT count(*)::int FROM votes WHERE votes.slug = levels.slug AND liked) AS likes, (SELECT CASE WHEN count(hard) >= 3 THEN avg(hard)::float END FROM votes WHERE votes.slug = levels.slug) AS hard,
         (SELECT count(*)::int FROM wins WHERE wins.slug = levels.slug) AS wins, (SELECT count(*)::int FROM reports WHERE reports.slug = levels.slug) AS reports
       FROM levels JOIN users ON users.id = levels.user_id ${rest}`,
      args,
    );
    return rows;
  }
  async level(slug: string) {
    return (await this.find('WHERE slug = $1', [slug]))[0] ?? null;
  }
  levels(which: { by: string } | 'open' | 'waiting' | 'all') {
    if (which === 'all') return this.find('ORDER BY levels.created DESC LIMIT 200');
    if (typeof which === 'object') return this.find('WHERE levels.user_id = $1 ORDER BY levels.created DESC', [which.by]);
    return which === 'open'
      ? this.find(`WHERE state = 'open' AND NOT blocked ORDER BY wins DESC, levels.created DESC LIMIT 200`)
      : this.find(`WHERE state = 'asked' OR slug IN (SELECT slug FROM reports) ORDER BY levels.created LIMIT 100`);
  }
  async setLevelState(slug: string, state: LevelState) {
    await this.query('UPDATE levels SET state = $2 WHERE slug = $1', [slug, state]);
  }
  async clearReports(slug: string) {
    await this.query('DELETE FROM reports WHERE slug = $1', [slug]);
  }
  async removeLevel(slug: string) {
    await this.query('DELETE FROM levels WHERE slug = $1', [slug]);
  }
  async addWin(slug: string, id: string) {
    await this.query('INSERT INTO wins (slug, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [slug, id]);
  }
  async vote(slug: string, id: string, { liked, hard }: Vote) {
    await this.query('INSERT INTO votes (slug, user_id, liked, hard) SELECT slug, user_id, $3, $4 FROM wins WHERE slug = $1 AND user_id = $2 ON CONFLICT (slug, user_id) DO UPDATE SET liked = $3, hard = $4', [slug, id, liked, hard]);
  }
  async voted(slug: string, id: string) {
    const { rows } = await this.query<Vote>('SELECT coalesce(liked, false) AS liked, hard FROM wins LEFT JOIN votes USING (slug, user_id) WHERE slug = $1 AND user_id = $2', [slug, id]);
    return rows[0] ?? null;
  }
  async wonBy(id: string) {
    const { rows } = await this.query<{ slug: string }>('SELECT slug FROM wins WHERE user_id = $1', [id]);
    return rows.map((r) => r.slug);
  }
  async pick(slug: string | null) {
    await this.query('UPDATE levels SET picked = CASE WHEN slug = $1 THEN now() END WHERE slug = $1 OR picked IS NOT NULL', [slug]);
  }
  async step(mission: string, what: Step, day: number) {
    await this.query('INSERT INTO steps (day, mission, what) VALUES ($1, $2, $3) ON CONFLICT (day, mission, what) DO UPDATE SET n = steps.n + 1', [day, mission, what]);
  }
  async funnel(since: number) {
    const { rows } = await this.query<{ mission: string; all: Funnel[string] }>('SELECT mission, jsonb_object_agg(what, n) AS all FROM (SELECT mission, what, sum(n) AS n FROM steps WHERE day >= $1 GROUP BY 1, 2) x GROUP BY mission', [since]);
    return Object.fromEntries(rows.map((r) => [r.mission, r.all]));
  }
  async addLetter({ kind, text, contact, about, device, commands }: Letter, userId: string | null) {
    await this.query('INSERT INTO letters (kind, text, contact, about, device, commands, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7)', [kind, text, contact, about, device, JSON.stringify(commands), userId]);
  }
  async letters() {
    const { rows } = await this.query<StoredLetter>('SELECT letters.id::text, at, kind, text, contact, about, device, commands, done, name FROM letters LEFT JOIN users ON users.id = user_id ORDER BY done, letters.id DESC LIMIT 200');
    return rows;
  }
  async setLetter(id: string, done: boolean) {
    return (await this.query('UPDATE letters SET done = $2 WHERE id = $1', [id, done])).rowCount === 1;
  }
  async removeLetter(id: string) {
    return (await this.query('DELETE FROM letters WHERE id = $1', [id])).rowCount === 1;
  }
  async report(slug: string, id: string, why: string) {
    await this.query('INSERT INTO reports (slug, user_id, why) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [slug, id, why]);
    const { rows } = await this.query<{ n: number }>('SELECT count(*)::int AS n FROM reports WHERE slug = $1', [slug]);
    return rows[0].n;
  }
  async byKey(key: string) {
    const { rows } = await this.query<User>(`SELECT ${COLUMNS} FROM users WHERE key = $1`, [key]);
    return rows[0] ?? null;
  }
  async byGithub(githubId: string) {
    const { rows } = await this.query<User>(`SELECT ${COLUMNS} FROM users WHERE github_id = $1`, [githubId]);
    return rows[0] ?? null;
  }
  /** An update that a unique column may refuse. */
  private async claim(sql: string, args: unknown[]) {
    try {
      await this.query(sql, args);
      return true;
    } catch (e) {
      if (isTaken(e)) return false;
      throw e;
    }
  }
  rename(id: string, name: string, key: string) {
    return this.claim('UPDATE users SET name = $2, key = $3 WHERE id = $1', [id, name, key]);
  }
  link(id: string, github: Github | null) {
    return this.claim('UPDATE users SET github_id = $2, github_name = $3 WHERE id = $1', [id, github?.id ?? null, github?.login ?? null]);
  }
  async setPassword(id: string, pass: string, recovery: string) {
    await this.query('UPDATE users SET pass = $2, recovery = $3 WHERE id = $1', [id, pass, recovery]);
  }
  async addMarks(id: string, marks: Marks) {
    // Two devices may save at once: the row stays locked while the marks are joined.
    return this.locked(async (client) => {
      const { rows } = await client.query<{ marks: Marks }>('SELECT marks FROM users WHERE id = $1 FOR UPDATE', [id]);
      const joined = merge(rows[0]?.marks ?? {}, marks);
      await client.query('UPDATE users SET marks = $2 WHERE id = $1', [id, JSON.stringify(joined)]);
      return joined;
    });
  }
  async addGarage(id: string, garage: Garage) {
    return this.locked(async (client) => {
      const { rows } = await client.query<{ garage: unknown }>('SELECT garage FROM users WHERE id = $1 FOR UPDATE', [id]);
      const joined = joinGarages(cleanGarage(rows[0]?.garage), garage);
      await client.query('UPDATE users SET garage = $2 WHERE id = $1', [id, JSON.stringify(joined)]);
      return joined;
    });
  }
  private async locked<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    await this.query('SELECT 1');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const out = await work(client);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }
  async remove(id: string) {
    await this.query('DELETE FROM users WHERE id = $1', [id]);
  }
  async openSession(hash: string, id: string, days: number) {
    await this.query('DELETE FROM sessions WHERE expires < now()');
    await this.query(
      `INSERT INTO sessions (hash, user_id, expires) VALUES ($1, $2, now() + $3 * interval '1 day')
       ON CONFLICT (hash) DO UPDATE SET expires = excluded.expires`,
      [hash, id, days],
    );
    await this.query(
      `DELETE FROM sessions WHERE user_id = $1 AND hash NOT IN
       (SELECT hash FROM sessions WHERE user_id = $1 ORDER BY expires DESC LIMIT ${MAX_SESSIONS})`,
      [id],
    );
  }
  async session(hash: string) {
    const { rows } = await this.query<User & { days: number }>(
      `SELECT ${COLUMNS}, (extract(epoch FROM expires - now()) / 86400)::float8 AS days
       FROM sessions JOIN users ON users.id = user_id WHERE hash = $1 AND expires > now() AND NOT blocked`,
      [hash],
    );
    if (!rows[0]) return null;
    const { days, ...user } = rows[0];
    return { user, daysLeft: days };
  }
  async closeSession(hash: string) {
    await this.query('DELETE FROM sessions WHERE hash = $1', [hash]);
  }
  async closeAll(id: string) {
    await this.query('DELETE FROM sessions WHERE user_id = $1', [id]);
  }
  async closeOthers(id: string, hash: string) {
    await this.query('DELETE FROM sessions WHERE user_id = $1 AND hash <> $2', [id, hash]);
  }
  async countSessions(id: string) {
    const { rows } = await this.query<{ n: number }>('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1 AND expires > now()', [id]);
    return rows[0].n;
  }
  async setListed(id: string, listed: boolean, terms: string) {
    await this.query(
      `WITH now AS (UPDATE users SET listed = $2 WHERE id = $1 RETURNING id)
       INSERT INTO agreements (user_id, what, version, given) SELECT id, 'public', $3, $2 FROM now`,
      [id, listed, terms],
    );
  }
  async startShift(day: number, id: string) {
    await this.query('INSERT INTO shifts (day, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [day, id]);
    return (await this.shift(day, id))!;
  }
  async shift(day: number, id: string) {
    const { rows } = await this.query<Shift>('SELECT user_id::text AS "userId", started, seconds, hints FROM shifts WHERE day = $1 AND user_id = $2', [day, id]);
    return rows[0] ?? null;
  }
  async endShift(day: number, id: string, seconds: number, hints: number) {
    await this.query('UPDATE shifts SET seconds = $3, hints = $4 WHERE day = $1 AND user_id = $2 AND seconds IS NULL', [day, id, seconds, hints]);
  }
  async endWeek(week: number, id: string, seconds: number, hints: number) {
    await this.query('INSERT INTO shifts (day, user_id, seconds, hints) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [rowOf(week), id, seconds, hints]);
  }
  async table(day: number, size: number, id: string | null) {
    const { rows } = await this.query<Place & { place: number; total: number }>(
      `SELECT * FROM (
         SELECT user_id::text AS "userId", CASE WHEN listed THEN name END AS name, CASE WHEN listed THEN handle END AS handle, seconds, hints,
           (row_number() OVER (ORDER BY seconds, user_id))::int AS place, (count(*) OVER ())::int AS total
         FROM shifts JOIN users ON users.id = user_id WHERE day = $1 AND seconds IS NOT NULL AND NOT blocked
       ) t WHERE place <= $2 OR "userId" = $3 ORDER BY place`,
      [day, size, id],
    );
    const top = rows.filter((r) => r.place <= size).map(({ userId, name, handle, seconds, hints }) => ({ userId, name, handle, seconds, hints }));
    return { top, total: rows[0]?.total ?? 0, place: rows.find((r) => r.userId === id)?.place ?? null };
  }
  async rating(size: number, id: string | null) {
    const { rows } = await this.query<Rated & { place: number }>(
      `SELECT * FROM (
         SELECT id::text AS "userId", CASE WHEN listed THEN name END AS name, CASE WHEN listed THEN handle END AS handle, proven AS lamps, (row_number() OVER (ORDER BY proven DESC, proven_at, id))::int AS place
         FROM users WHERE proven > 0 AND NOT blocked
       ) t WHERE place <= $1 OR "userId" = $2 ORDER BY place`,
      [size, id],
    );
    const own = rows.find((r) => r.userId === id);
    return { top: rows.filter((r) => r.place <= size).map(({ userId, name, handle, lamps }) => ({ userId, name, handle, lamps })), place: own?.place ?? null, lamps: own?.lamps ?? 0 };
  }
  async daysOf(id: string) {
    const { rows } = await this.query<{ day: number }>('SELECT day FROM shifts WHERE user_id = $1 AND seconds IS NOT NULL AND day > 0 ORDER BY day DESC LIMIT 400', [id]);
    return rows.map((r) => r.day);
  }
  async appoint(key: string, githubId: string) {
    await this.query(APPOINT, [key, githubId]);
  }
  async byId(id: string) {
    const { rows } = await this.query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }
  async overview() {
    const { rows } = await this.query<Overview>(
      `SELECT count(*)::int AS players, (count(*) FILTER (WHERE created > now() - interval '7 days'))::int AS week, (count(*) FILTER (WHERE blocked))::int AS blocked,
         (SELECT count(DISTINCT user_id)::int FROM sessions WHERE expires > now()) AS online,
         (SELECT count(*)::int FROM shifts WHERE seconds IS NOT NULL AND day = floor(extract(epoch FROM now()) / 86400)) AS shifts,
         (SELECT count(*)::int FROM levels) AS levels,
         (SELECT count(*)::int FROM levels WHERE state = 'asked' OR slug IN (SELECT slug FROM reports)) AS waiting,
         (SELECT count(*)::int FROM letters WHERE NOT done) AS letters
       FROM users`,
    );
    return rows[0];
  }
  async players(find: string) {
    const { rows } = await this.query<Player>(
      `SELECT id::text, name, handle, created, proven AS lamps, (SELECT count(*)::int FROM levels WHERE user_id = users.id) AS levels, github_id IS NOT NULL AS github, admin, listed, blocked, muted
       FROM users WHERE strpos(key, $1) > 0 OR $1 = '' ORDER BY created DESC LIMIT 100`,
      [find.normalize('NFKC').toLowerCase()],
    );
    return rows;
  }
  async setBlocked(id: string, on: boolean) {
    await this.query('UPDATE users SET blocked = $2 WHERE id = $1 AND NOT admin', [id, on]);
    if (on) await this.closeAll(id);
  }
  async setMuted(id: string, on: boolean) {
    await this.query('UPDATE users SET muted = $2, listed = NOT $2 WHERE id = $1', [id, on]);
  }
  async reset(id: string) {
    await this.query("WITH gone AS (DELETE FROM shifts WHERE user_id = $1) UPDATE users SET proofs = '{}', awards = '{}', proven = 0, proven_at = now() WHERE id = $1", [id]);
  }
  async note(what: string, target: string, detail: string) {
    await this.query('INSERT INTO admin_log (what, target, detail) VALUES ($1, $2, $3)', [what, target, detail]);
  }
  async journal() {
    const { rows } = await this.query<Note>('SELECT at, what, target, detail FROM admin_log ORDER BY id DESC LIMIT 200');
    return rows;
  }
  close() {
    return this.pool.end();
  }
}
