import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { isIPv6 } from 'node:net';
import { missions } from '../src/cities';
import { clean } from '../src/marks';
import { Limit } from './limits';
import { isObvious } from './passwords';
import { Busy, checkPassword, hashPassword, hashRecovery, newRecoveryCode, newToken, sha256 } from './secrets';
import type { Store, User } from './store';

export interface Options {
  store: Store;
  /** Behind HTTPS and Render's proxy. */
  production: boolean;
  files?: (req: IncomingMessage, res: ServerResponse, path: string) => boolean;
}

const DAYS = 90;
const MAX_BODY = 32 * 1024;
const ids = new Set(missions.map((m) => m.id));
const marksFrom = (raw: unknown) => clean(raw, (id) => ids.has(id));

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

export function createApp({ store, production, files }: Options): Server {
  const cookieName = production ? '__Host-session' : 'session';
  const limits = {
    api: new Limit(240, 60),
    join: new Limit(5, 3600),
    login: new Limit(20, 600),
    /** Per name and address, so that a stranger cannot lock somebody out. */
    account: new Limit(8, 600),
  };
  const allow = (limit: Limit, key: string) => {
    const wait = limit.hit(key);
    if (wait) throw new Refuse(429, 'wait', wait);
  };
  // Cloudflare in front of Render always writes this header itself.
  const address = (req: IncomingMessage) =>
    household((production && String(req.headers['cf-connecting-ip'] ?? '')) || req.socket.remoteAddress || '');

  const cookie = (value: string, days: number) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${production ? '; Secure' : ''}`;

  const tokenOf = (req: IncomingMessage) =>
    (req.headers.cookie ?? '')
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${cookieName}=`))
      ?.slice(cookieName.length + 1) ?? '';

  async function enter(res: ServerResponse, user: User) {
    const token = newToken();
    await store.openSession(sha256(token), user.id, DAYS);
    res.setHeader('set-cookie', cookie(token, DAYS));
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

  type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<unknown>;
  const routes: Record<string, Handler> = {
    'GET /api/me': async (req, res) => {
      // "Nobody" is a normal answer here, not an error.
      if (!tokenOf(req)) return { user: null };
      try {
        const user = await need(req, res);
        return { user: { name: user.name }, marks: marksFrom(user.marks) };
      } catch (e) {
        if (e instanceof Refuse && e.code === 'session') return { user: null };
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
      return { user: { name: user.name }, marks: marksFrom(user.marks), recovery: code };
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
      return { user: { name: user.name }, marks: marksFrom(marks) };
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
      return { user: { name: user.name }, marks: marksFrom(marks), recovery: code };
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
      allow(limits.account, `${nameKey(user.name)} ${address(req)}`);
      if (!(await checkPassword(String(body.password ?? '').slice(0, 200), user.pass))) throw new Refuse(403, 'login');
      await store.remove(user.id);
      res.setHeader('set-cookie', cookie('', 0));
      return {};
    },
  };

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
        return answer(200, await routes[key](req, res));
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
