import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { isIPv6 } from 'node:net';
import { missions } from '../src/cities';
import { isRecent, today } from '../src/daily/days';
import { shiftOf } from '../src/daily/shift';
import { leastSeconds, opens } from '../src/daily/trace';
import { clean } from '../src/marks';
import { authorizeUrl, whoIs, type GithubApp, type GithubUser } from './github';
import { Limit } from './limits';
import { isObvious } from '../src/passwords';
import { Busy, checkPassword, hashPassword, hashRecovery, newRecoveryCode, newToken, same, sha256 } from './secrets';
import type { Store, User } from './store';

export interface Options {
  store: Store;
  /** Behind HTTPS and Render's proxy. */
  production: boolean;
  /** Without it there is no way in through GitHub, and the page does not offer one. */
  github?: GithubApp;
  files?: (req: IncomingMessage, res: ServerResponse, path: string) => boolean;
}

const DAYS = 90;
const MAX_BODY = 32 * 1024;
const ids = new Set(missions.map((m) => m.id));
const marksFrom = (raw: unknown) => clean(raw, (id) => ids.has(id) || isRecent(id));

const TOP = 10;
/** Nobody below this place is shown to others. */
const RATED = 20;
/** What a hint costs in the table, in seconds. */
const HINT = 300;
/** A shift begun before midnight may still be finished after it. */
const LATE = 86400;

/** An answer that ends the request. The page translates the code. */
class Refuse extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly wait = 0,
  ) {
    super(code);
  }
}

const HEADERS = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

/** The answer has been sent already. */
const SENT = Symbol('sent');

const nameKey = (name: string) => name.normalize('NFKC').toLowerCase();
const NAME = /^[\p{L}\p{N}_.-]{3,24}$/u;

function readName(v: unknown): string {
  const name = typeof v === 'string' ? v.trim().normalize('NFC') : '';
  if (!NAME.test(name)) throw new Refuse(400, 'name');
  return name;
}

/** The key of an existing name, or '' for a text that cannot be one. Nobody has an empty key. */
function readKey(v: unknown): string {
  const name = typeof v === 'string' ? v.trim().normalize('NFC') : '';
  return NAME.test(name) ? nameKey(name) : '';
}

function readPassword(v: unknown, name: string): string {
  if (typeof v !== 'string' || v.length < 8 || v.length > 200) throw new Refuse(400, 'password');
  if (isObvious(v, name)) throw new Refuse(400, 'obvious');
  return v;
}

/** One home has one IPv4 address, but a whole /64 of IPv6 ones: count those as one. */
export function household(ip: string): string {
  const mapped = /^::ffff:([\d.]+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const all = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':') + '::/64';
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Refuse(415, 'type');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new Refuse(413, 'size');
    parts.push(part);
  }
  try {
    const data = JSON.parse(Buffer.concat(parts).toString() || '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    /* refused below */
  }
  throw new Refuse(400, 'json');
}

export function createApp({ store, production, github, files }: Options): Server {
  const cookieName = production ? '__Host-session' : 'session';
  const oauthName = production ? '__Host-oauth' : 'oauth';
  const limits = {
    api: new Limit(240, 60),
    join: new Limit(5, 3600),
    login: new Limit(20, 600),
    /** Per name and address, so that a stranger cannot lock somebody out. */
    account: new Limit(8, 600),
    rename: new Limit(5, 3600),
    shift: new Limit(20, 600),
  };
  const allow = (limit: Limit, key: string) => {
    const wait = limit.hit(key);
    if (wait) throw new Refuse(429, 'wait', wait);
  };
  // Cloudflare in front of Render always writes this header itself.
  const address = (req: IncomingMessage) =>
    household((production && String(req.headers['cf-connecting-ip'] ?? '')) || req.socket.remoteAddress || '');

  const setCookie = (name: string, value: string, seconds: number) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${production ? '; Secure' : ''}`;
  const cookie = (value: string, days: number) => setCookie(cookieName, value, days * 86400);

  const readCookie = (req: IncomingMessage, name: string) =>
    (req.headers.cookie ?? '')
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? '';
  const tokenOf = (req: IncomingMessage) => readCookie(req, cookieName);

  async function enter(res: ServerResponse, user: User) {
    const token = newToken();
    await store.openSession(sha256(token), user.id, DAYS);
    res.appendHeader('set-cookie', cookie(token, DAYS));
  }

  /** What the account page shows. Hashes and GitHub's number stay here. */
  const profile = async (user: User) => ({
    name: user.name,
    since: user.created.toISOString(),
    password: !!user.pass,
    github: user.githubName,
    sessions: await store.countSessions(user.id),
  });

  /** The player proves once more who is at the keyboard. */
  async function confirm(req: IncomingMessage, user: User, password: unknown) {
    allow(limits.account, `${nameKey(user.name)} ${address(req)}`);
    if (!(await checkPassword(String(password ?? '').slice(0, 200), user.pass))) throw new Refuse(403, 'wrong');
  }

  async function need(req: IncomingMessage, res: ServerResponse): Promise<User> {
    const token = tokenOf(req);
    const found = token ? await store.session(sha256(token)) : null;
    if (!found) throw new Refuse(401, 'session');
    if (found.daysLeft < DAYS / 2) {
      await store.openSession(sha256(token), found.user.id, DAYS);
      res.setHeader('set-cookie', cookie(token, DAYS));
    }
    return found.user;
  }

  /** The table of the day as one player sees it. Numbers of players stay here. */
  async function tableFor(user: User | null) {
    const day = today();
    const [{ top, total, place }, mine, days] = await Promise.all([
      store.table(day, TOP, user?.id ?? null),
      user ? store.shift(day, user.id) : null,
      user ? store.daysOf(user.id) : [],
    ]);
    let streak = 0;
    // Today may still be ahead.
    for (let at = days[0] === day ? day : day - 1; days[streak] === at; at--) streak++;
    return {
      day,
      total,
      top: top.map(({ userId, ...row }) => ({ ...row, me: userId === user?.id })),
      me: user && { listed: user.listed, place, seconds: mine?.seconds ?? null, hints: mine?.hints ?? 0, running: mine && mine.seconds === null ? Math.floor((Date.now() - mine.started.getTime()) / 1000) : null, streak },
    };
  }

  /** The rating: who has the most lamps. The player's own place is told to nobody else. */
  async function ratingFor(user: User | null) {
    const { top, place, lamps } = await store.rating(RATED, user?.id ?? null);
    return { top: top.map(({ userId, ...row }) => ({ ...row, me: userId === user?.id })), me: user && { listed: user.listed, place, lamps } };
  }

  /** Whoever looks at a table, or null for a guest. */
  const viewer = (req: IncomingMessage, res: ServerResponse): Promise<User | null> =>
    tokenOf(req) ? need(req, res).catch((e) => (e instanceof Refuse ? null : Promise.reject(e))) : Promise.resolve(null);

  type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<unknown>;
  const routes: Record<string, Handler> = {
    'GET /api/me': async (req, res) => {
      // "Nobody" is a normal answer here, not an error.
      const extra = github ? { github: true } : {};
      if (!tokenOf(req)) return { user: null, ...extra };
      try {
        const user = await need(req, res);
        return { user: await profile(user), marks: marksFrom(user.marks), ...extra };
      } catch (e) {
        if (e instanceof Refuse && e.code === 'session') return { user: null, ...extra };
        throw e;
      }
    },
    'POST /api/register': async (req, res) => {
      const body = await readJson(req);
      const name = readName(body.name);
      const password = readPassword(body.password, name);
      allow(limits.join, address(req));
      const code = newRecoveryCode();
      const user = await store.create(name, nameKey(name), await hashPassword(password), hashRecovery(code), marksFrom(body.marks));
      if (!user) throw new Refuse(409, 'taken');
      await enter(res, user);
      return { user: await profile(user), marks: marksFrom(user.marks), recovery: code };
    },
    'POST /api/login': async (req, res) => {
      const body = await readJson(req);
      const key = readKey(body.name);
      const password = String(body.password ?? '').slice(0, 200);
      const who = `${key} ${address(req)}`;
      allow(limits.login, address(req));
      allow(limits.account, who);
      const user = await store.byKey(key);
      if (!(await checkPassword(password, user?.pass)) || !user) throw new Refuse(401, 'login');
      limits.account.forget(who);
      const marks = await store.addMarks(user.id, marksFrom(body.marks));
      await enter(res, user);
      return { user: await profile(user), marks: marksFrom(marks) };
    },
    'POST /api/recover': async (req, res) => {
      const body = await readJson(req);
      const key = readKey(body.name);
      const password = readPassword(body.password, key);
      allow(limits.login, address(req));
      allow(limits.account, `${key} ${address(req)}`);
      const user = await store.byKey(key);
      if (!user || user.recovery !== hashRecovery(String(body.code ?? '').slice(0, 100))) throw new Refuse(401, 'code');
      const code = newRecoveryCode();
      await store.setPassword(user.id, await hashPassword(password), hashRecovery(code));
      await store.closeAll(user.id);
      const marks = await store.addMarks(user.id, marksFrom(body.marks));
      await enter(res, user);
      return { user: await profile({ ...user, pass: 'new' }), marks: marksFrom(marks), recovery: code };
    },
    'POST /api/logout': async (req, res) => {
      const token = tokenOf(req);
      if (token) await store.closeSession(sha256(token));
      res.setHeader('set-cookie', cookie('', 0));
      return {};
    },
    'PUT /api/marks': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      return { marks: marksFrom(await store.addMarks(user.id, marksFrom(body.marks))) };
    },
    'POST /api/delete': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      if (user.pass) await confirm(req, user, body.password);
      // Without a password there is nothing to ask for, but nobody types their name by accident.
      else if (readKey(body.name) !== nameKey(user.name)) throw new Refuse(403, 'mismatch');
      await store.remove(user.id);
      res.setHeader('set-cookie', cookie('', 0));
      return {};
    },
    'POST /api/rename': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      const name = readName(body.name);
      allow(limits.rename, user.id);
      if (!(await store.rename(user.id, name, nameKey(name)))) throw new Refuse(409, 'taken');
      return { user: await profile({ ...user, name }) };
    },
    /** A new password, or the first one after GitHub. Whoever else is signed in is not any more. */
    'POST /api/password': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      const password = readPassword(body.password, user.name);
      if (user.pass) await confirm(req, user, body.old);
      const code = newRecoveryCode();
      await store.setPassword(user.id, await hashPassword(password), hashRecovery(code));
      await store.closeOthers(user.id, sha256(tokenOf(req)));
      return { user: await profile({ ...user, pass: 'new' }), recovery: code };
    },
    'POST /api/code': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      await confirm(req, user, body.password);
      const code = newRecoveryCode();
      await store.setPassword(user.id, user.pass, hashRecovery(code));
      return { user: await profile(user), recovery: code };
    },
    'POST /api/others': async (req, res) => {
      const user = await need(req, res);
      await store.closeOthers(user.id, sha256(tokenOf(req)));
      return { user: await profile(user) };
    },
    'GET /api/rating': async (req, res) => ratingFor(await viewer(req, res)),
    'GET /api/daily': async (req, res) => tableFor(await viewer(req, res)),
    'POST /api/daily/start': async (req, res) => {
      const user = await need(req, res);
      allow(limits.shift, user.id);
      await store.startShift(today(), user.id);
      return tableFor(user);
    },
    'POST /api/daily/finish': async (req, res) => {
      const user = await need(req, res);
      allow(limits.shift, user.id);
      const body = await readJson(req);
      const day = Number(body.day);
      const hints = Number(body.hints);
      if (day !== today() && day !== today() - 1) throw new Refuse(400, 'day');
      if (!Number.isInteger(hints) || hints < 0 || hints > 9) throw new Refuse(400, 'hints');
      const shift = await store.shift(day, user.id);
      if (!shift) throw new Refuse(409, 'start');
      const took = Math.floor((Date.now() - shift.started.getTime()) / 1000);
      if (shift.seconds === null && took <= LATE) {
        // The requests are played again here: a result nobody has worked for does not count.
        if (!opens(shiftOf(day), body.trace)) throw new Refuse(400, 'trace');
        if (took < leastSeconds(shiftOf(day))) throw new Refuse(400, 'early');
        await store.endShift(day, user.id, took + hints * HINT, hints);
      }
      return tableFor(user);
    },
    'POST /api/daily/listed': async (req, res) => {
      const user = await need(req, res);
      const listed = (await readJson(req)).on === true;
      await store.setListed(user.id, listed);
      return tableFor({ ...user, listed });
    },
    'POST /api/github/start': async (req, res) => {
      if (!github) throw new Refuse(404, 'route');
      const body = await readJson(req);
      let mode = '';
      if (body.link === true) {
        await need(req, res);
        mode = sha256(tokenOf(req));
      }
      const [state, verifier] = [newToken(), newToken()];
      res.appendHeader('set-cookie', setCookie(oauthName, `${state}.${verifier}.${mode}`, 600));
      return { url: authorizeUrl(github, state, verifier) };
    },
    'GET /api/github/callback': async (req, res) => {
      let result = 'failed';
      try {
        result = await fromGithub(req, res);
      } catch (e) {
        if (!(e instanceof Refuse)) throw e;
        result = e.code === 'wait' ? 'wait' : 'failed';
      }
      res.writeHead(303, { location: `/?github=${result}`, 'cache-control': 'no-store' });
      res.end();
      return SENT;
    },
    'POST /api/github/unlink': async (req, res) => {
      const user = await need(req, res);
      const body = await readJson(req);
      // Otherwise there would be no way back in.
      if (!user.pass) throw new Refuse(409, 'only');
      await confirm(req, user, body.password);
      await store.link(user.id, null);
      return { user: await profile({ ...user, githubName: null }) };
    },
  };

  /** Comes back from GitHub: a visitor with an account, a new player, or a player who links the two. */
  async function fromGithub(req: IncomingMessage, res: ServerResponse): Promise<string> {
    const query = new URL(req.url ?? '/', 'http://x').searchParams;
    const [state = '', verifier = '', mode = ''] = readCookie(req, oauthName).split('.');
    res.appendHeader('set-cookie', setCookie(oauthName, '', 0));
    // Only the browser that has started this may finish it.
    if (!github || !state || !same(state, query.get('state') ?? '')) return 'failed';
    if (query.get('error')) return query.get('error') === 'access_denied' ? 'denied' : 'failed';
    allow(limits.login, address(req));
    let who: GithubUser | null = null;
    try {
      who = await whoIs(github, (query.get('code') ?? '').slice(0, 200), verifier);
    } catch (e) {
      console.warn('github does not answer:', e instanceof Error ? e.message : e);
    }
    if (!who) return 'failed';
    if (mode) {
      // Linking counts for the session that has asked for it and for no other.
      const token = tokenOf(req);
      const found = token && same(mode, sha256(token)) ? await store.session(sha256(token)) : null;
      if (!found) return 'failed';
      return (await store.link(found.user.id, who)) ? 'linked' : 'taken';
    }
    const user = (await store.byGithub(who.id)) ?? (await joinFromGithub(req, who));
    await enter(res, user);
    return 'ok';
  }

  /** A name that is taken belongs to somebody else, whoever that is on GitHub: the newcomer gets a number. */
  async function joinFromGithub(req: IncomingMessage, who: GithubUser): Promise<User> {
    allow(limits.join, address(req));
    const base = (who.login.length < 3 ? `${who.login}-gh` : who.login).slice(0, 19);
    for (const tail of ['', '-2', '-3', `-${who.id.slice(-4)}`, ...Array.from({ length: 5 }, () => `-${1000 + Math.floor(Math.random() * 9000)}`)]) {
      const name = base + tail;
      const user = (await store.create(name, nameKey(name), '', '', {}, who)) ?? (await store.byGithub(who.id));
      if (user) return user;
    }
    throw new Refuse(409, 'taken');
  }

  /** A form on a foreign page must not act for the player. */
  function ownPage(req: IncomingMessage): boolean {
    const site = req.headers['sec-fetch-site'];
    if (site) return site === 'same-origin';
    const { origin } = req.headers;
    if (!origin) return true;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
    if (production) res.setHeader('strict-transport-security', 'max-age=31536000');
    const path = (req.url ?? '/').split('?')[0];
    const answer = (status: number, data: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(data));
    };
    try {
      // Does not touch the database, so a ping does not keep it awake.
      if (path === '/healthz') return answer(200, { ok: true });
      if (path.startsWith('/api/')) {
        allow(limits.api, address(req));
        const key = `${req.method} ${path}`;
        if (!Object.hasOwn(routes, key)) throw new Refuse(404, 'route');
        if (req.method !== 'GET' && !ownPage(req)) throw new Refuse(403, 'origin');
        const data = await routes[key](req, res);
        return data === SENT ? undefined : answer(200, data);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Refuse(405, 'method');
      if (files?.(req, res, path)) return;
      throw new Refuse(404, 'page');
    } catch (e) {
      if (e instanceof Refuse) {
        if (e.wait) res.setHeader('retry-after', e.wait);
        return answer(e.status, { error: e.code, wait: e.wait || undefined });
      }
      if (e instanceof Busy) return answer(503, { error: 'busy' });
      console.error(`${req.method} ${path}:`, e instanceof Error ? e.message : e);
      if (!res.headersSent) answer(503, { error: 'server' });
      else res.destroy();
    }
  }

  // Requests are small, so a slow one is broken or hostile.
  return createServer({ requestTimeout: 20000, headersTimeout: 10000, maxHeaderSize: 16 * 1024 }, (req, res) => void handle(req, res));
}
