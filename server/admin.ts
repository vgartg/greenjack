import type { IncomingMessage, ServerResponse } from 'node:http';
import { today } from '../src/daily/days';
import type { Limit } from './limits';
import { newToken, sha256 } from './secrets';
import type { LevelState, Store, User } from './store';

/** The panel closes by itself after so much quiet. */
const OPEN = 15 * 60 * 1000;
const STATES = ['open', 'link', 'hidden'];

export interface Tools {
  store: Store;
  /** The page and its script. Nobody but the admin is ever given them. */
  files?: (req: IncomingMessage, res: ServerResponse, path: string) => boolean;
  /** Who is signed in, or null. */
  who(req: IncomingMessage): Promise<{ user: User; session: string } | null>;
  readJson(req: IncomingMessage): Promise<Record<string, unknown>>;
  checkPassword(user: User, password: unknown): Promise<boolean>;
  readCookie(req: IncomingMessage, name: string): string;
  setCookie(name: string, value: string, seconds: number): string;
  cookieName: string;
  /** Wrong passwords, and everything from one address. */
  tries: Limit;
  calls: Limit;
  address(req: IncomingMessage): string;
}

/**
 * The panel of the one admin. Returns false for everybody else, and then the server answers as it does
 * to any address that does not exist: same status, same body. Being signed in as the admin is not enough to see it either:
 * the password is asked for once more in the window of the account, and the key for that lives in memory, bound to that one session.
 * Until then the only thing that answers here is `POST /admin/open`, and only to that account.
 */
export function createAdmin(t: Tools) {
  const { store } = t;
  const keys = new Map<string, { session: string; until: number }>();

  /** A page elsewhere must not even knock. Unlike in the game, a request that does not say where it is from is refused. */
  const fromHere = (req: IncomingMessage) => {
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin') return false;
    try {
      return new URL(req.headers.origin ?? '').host === req.headers.host;
    } catch {
      return false;
    }
  };

  const isOpen = (req: IncomingMessage, session: string) => {
    const hash = sha256(t.readCookie(req, t.cookieName));
    const key = keys.get(hash);
    if (!key || key.session !== session) return false;
    if (key.until < Date.now()) {
      keys.delete(hash);
      return false;
    }
    key.until = Date.now() + OPEN;
    return true;
  };

  /** Everything the panel can do. The names are checked as own properties below. */
  const acts: Record<string, (b: Record<string, unknown>, admin: User) => Promise<unknown>> = {
    overview: async () => store.overview(),
    levels: async (b) => ({ levels: await store.levels(b.all === true ? 'all' : 'waiting') }),
    players: async (b) => ({ players: await store.players(String(b.find ?? '').slice(0, 40)) }),
    /** How far people get, over some days or from the beginning. */
    funnel: async (b) => ({ funnel: await store.funnel(Number.isInteger(b.days) && (b.days as number) > 0 ? today() - (b.days as number) + 1 : 0) }),
    letters: async () => ({ letters: await store.letters() }),
    letter: async (b) => {
      const id = String(b.id);
      if (!/^\d{1,18}$/.test(id)) return null;
      const ok = b.what === 'done' ? await store.setLetter(id, b.on === true) : b.what === 'delete' && (await store.removeLetter(id));
      if (ok && b.what === 'delete') await store.note('letter deleted', id, '');
      return ok ? {} : null;
    },
    pick: async (b) => {
      const l = await store.level(String(b.slug));
      if (!l || l.state !== 'open') return null;
      await store.pick(b.on === true ? l.slug : null);
      await store.note(`level week ${b.on === true ? 'on' : 'off'}`, l.slug, l.level.title);
      return {};
    },
    journal: async () => ({ journal: await store.journal() }),
    judge: async (b) => {
      const l = await store.level(String(b.slug));
      if (!l || !STATES.includes(b.state as string)) return null;
      await store.setLevelState(l.slug, b.state as LevelState);
      await store.clearReports(l.slug);
      await store.note(`level ${b.state}`, l.slug, l.level.title);
      return {};
    },
    removeLevel: async (b) => {
      const l = await store.level(String(b.slug));
      if (!l) return null;
      await store.removeLevel(l.slug);
      await store.note('level deleted', l.slug, l.level.title);
      return {};
    },
    player: async (b, admin) => {
      const user = /^\d{1,18}$/.test(String(b.id)) ? await store.byId(String(b.id)) : null;
      // The admin cannot be locked out from here.
      if (!user || user.id === admin.id || user.admin) return null;
      const on = b.on === true;
      if (b.what === 'block') await store.setBlocked(user.id, on);
      else if (b.what === 'mute') await store.setMuted(user.id, on);
      else if (b.what === 'reset') await store.reset(user.id);
      else if (b.what === 'signout') await store.closeAll(user.id);
      // Nobody types a name by accident.
      else if (b.what === 'delete' && b.name === user.name) await store.remove(user.id);
      else return null;
      await store.note(`player ${b.what}${b.what === 'block' || b.what === 'mute' ? (on ? ' on' : ' off') : ''}`, user.id, b.what === 'delete' ? '' : user.name);
      return {};
    },
  };

  return async (req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> => {
    if (path !== '/admin' && !path.startsWith('/admin/')) return false;
    if (t.calls.hit(t.address(req))) return false;
    const me = await t.who(req);
    if (!me?.user.admin) return false;
    const { user, session } = me;
    const answer = (status: number, data: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'private, no-store' });
      res.end(JSON.stringify(data));
      return true;
    };
    const opening = req.method === 'POST' && path === '/admin/open';
    if (!opening && !isOpen(req, session)) return false;
    if (req.method === 'GET') return t.files?.(req, res, path === '/admin' ? '/' : path.slice(6)) ?? false;
    if (req.method !== 'POST' || !fromHere(req)) return false;
    const body = await t.readJson(req);

    if (opening) {
      const wait = t.tries.hit(user.id);
      if (wait) return answer(429, { error: 'wait', wait });
      if (!(await t.checkPassword(user, body.password))) {
        await store.note('wrong password', '', '');
        return answer(403, { error: 'wrong' });
      }
      t.tries.forget(user.id);
      // One panel at a time: a new one closes the old one.
      keys.clear();
      const token = newToken();
      keys.set(sha256(token), { session, until: Date.now() + OPEN });
      // The quiet is measured here, the cookie only has to outlive it. It is never sent along from another site.
      res.setHeader('set-cookie', t.setCookie(t.cookieName, token, OPEN / 1000 * 8).replace('SameSite=Lax', 'SameSite=Strict'));
      await store.note('panel opened', '', '');
      return answer(200, {});
    }
    if (path === '/admin/close') {
      keys.clear();
      res.setHeader('set-cookie', t.setCookie(t.cookieName, '', 0));
      return answer(200, {});
    }
    if (path !== '/admin/do' || typeof body.act !== 'string' || !Object.hasOwn(acts, body.act)) return answer(400, { error: 'act' });
    const out = await acts[body.act](body, user);
    return out ? answer(200, out) : answer(400, { error: 'refused' });
  };
}
