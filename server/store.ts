import pg from 'pg';
import { merge, type Marks } from '../src/marks';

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
  marks: Marks;
  /** GitHub's own number for the player, and the name it had when it was linked. */
  githubId: string | null;
  githubName: string | null;
  created: Date;
}

export interface Store {
  /** Null if the name or the GitHub account is taken. */
  create(name: string, key: string, pass: string, recovery: string, marks: Marks, github?: Github): Promise<User | null>;
  byGithub(githubId: string): Promise<User | null>;
  /** False if the name is taken. */
  rename(id: string, name: string, key: string): Promise<boolean>;
  /** False if somebody else has linked it. Null takes the link away. */
  link(id: string, github: Github | null): Promise<boolean>;
  byKey(key: string): Promise<User | null>;
  setPassword(id: string, pass: string, recovery: string): Promise<void>;
  addMarks(id: string, marks: Marks): Promise<Marks>;
  remove(id: string): Promise<void>;
  openSession(hash: string, id: string, days: number): Promise<void>;
  session(hash: string): Promise<{ user: User; daysLeft: number } | null>;
  closeSession(hash: string): Promise<void>;
  closeAll(id: string): Promise<void>;
  /** Signs out every device but this one. */
  closeOthers(id: string, hash: string): Promise<void>;
  countSessions(id: string): Promise<number>;
}

const DAY = 86400000;
/** Devices signed in at once. The oldest one gives way. */
export const MAX_SESSIONS = 20;

/** For development and tests: forgets everything on exit. */
export class MemoryStore implements Store {
  private users = new Map<string, User & { key: string }>();
  private sessions = new Map<string, { id: string; expires: number }>();
  private last = 0;

  async create(name: string, key: string, pass: string, recovery: string, marks: Marks, github?: Github) {
    if ((await this.byKey(key)) || (github && (await this.byGithub(github.id)))) return null;
    const user = { id: String(++this.last), name, key, pass, recovery, marks, githubId: github?.id ?? null, githubName: github?.login ?? null, created: new Date() };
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
    return (user.marks = merge(user.marks, marks));
  }
  async remove(id: string) {
    this.users.delete(id);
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
    if (!user || s.expires < Date.now()) return null;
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
`;

const COLUMNS = 'users.id::text, name, pass, recovery, marks, github_id AS "githubId", github_name AS "githubName", created';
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

  constructor(url: string) {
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
    this.ready ??= this.pool.query(SCHEMA).catch((e) => {
      this.ready = null;
      throw e;
    });
    await this.ready;
    return this.pool.query<T>(sql, args);
  }

  async create(name: string, key: string, pass: string, recovery: string, marks: Marks, github?: Github) {
    const { rows } = await this.query<User>(
      `INSERT INTO users (name, key, pass, recovery, marks, github_id, github_name) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING RETURNING ${COLUMNS}`,
      [name, key, pass, recovery, JSON.stringify(marks), github?.id ?? null, github?.login ?? null],
    );
    return rows[0] ?? null;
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
    await this.query('SELECT 1');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Two devices may save at once: the row stays locked while the marks are joined.
      const { rows } = await client.query<{ marks: Marks }>('SELECT marks FROM users WHERE id = $1 FOR UPDATE', [id]);
      const joined = merge(rows[0]?.marks ?? {}, marks);
      await client.query('UPDATE users SET marks = $2 WHERE id = $1', [id, JSON.stringify(joined)]);
      await client.query('COMMIT');
      return joined;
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
       FROM sessions JOIN users ON users.id = user_id WHERE hash = $1 AND expires > now()`,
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
  close() {
    return this.pool.end();
  }
}
