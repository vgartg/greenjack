import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { isIPv6 } from 'node:net';
import { given } from '../src/awards';
import { missions, siteOf } from '../src/cities';
import { isRecent, mondayOf, thisWeek, today, weekIn } from '../src/daily/days';
import { datedMission } from '../src/daily/find';
import { shiftOf } from '../src/daily/shift';
import { isSlow, readDeed, settle, type Deed, type Finding, type Proofs } from '../src/deeds';
import { TERMS } from '../src/legal/version';
import { KINDS, LETTER, STEPS, type Kind, type Letter, type Step } from '../src/letters';
import { isLevel, missionOf, readLevel, type Level } from '../src/levels';
import { cleanGarage } from '../src/garage';
import { clean, lamps } from '../src/marks';
import type { Mission } from '../src/missions/types';
import { leastSeconds } from '../src/trace';
import { isRudeName } from '../src/words';
import { createAdmin, type Tools } from './admin';
import { authorizeUrl, whoIs, type GithubApp, type GithubUser } from './github';
import { Limit } from './limits';
import { levelCard, playerCard, type CardText, missionCard } from './card';
import { isObvious } from '../src/passwords';
import { atHand, type Referee } from './referee';
import { Busy, checkPassword, hashPassword, hashRecovery, newHandle, newRecoveryCode, newToken, same, sha256 } from './secrets';
import type { Agreement, Store, StoredLevel, User } from './store';
import { rowOf } from './store';

export interface Options {
  store: Store;
  /** Behind HTTPS and Render's proxy. */
  production: boolean;
  /** Without it there is no way in through GitHub, and the page does not offer one. */
  github?: GithubApp;
  /** Repeats what players have done. */
  referee?: Referee;
  /** The admin's page, which is given to nobody else. */
  adminFiles?: Tools['files'];
  files?: (req: IncomingMessage, res: ServerResponse, path: string) => boolean;
  /** The page of the game with other words on its card, for links to missions and players. */
  page?: (card: CardText) => string;
}

const DAYS = 90;
const MAX_BODY = 32 * 1024;
/** A whole run with every turn of a light. */
const MAX_RUN = 256 * 1024;
const ids = new Set(missions.map((m) => m.id));
/** Shifts of days long gone are not kept. */
const recent = (proofs: Proofs): Proofs => Object.fromEntries(Object.entries(proofs).filter(([id]) => ids.has(id) || isRecent(id)));
const marksFrom = (raw: unknown) => clean(raw, (id) => ids.has(id) || isRecent(id));

const TOP = 10;
/** Nobody below this place is shown to others. */
const RATED = 20;
/** What a hint costs in the table, in seconds. */
const HINT = 300;
/** A shift begun before midnight may still be finished after it. */
const LATE = 86400;
/** Missions of one player. */
const MADE = 12;
/** So many different players have to complain before a mission goes down by itself. */
const COMPLAINTS = 3;
const WHY = ['rude', 'ad', 'person', 'broken', 'other'];
const SLUG = /^[a-z0-9]{12}$/;
/** A mission of the week stays one for so long. */
const WEEK = 7 * 86400000;
/** Time to read the documents after coming back from GitHub. */
const ARRIVAL = 15 * 60 * 1000;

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
  // Others will read it.
  if (isRudeName(name)) throw new Refuse(400, 'rude');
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

/** Both documents have to be accepted, each by a tick of its own. The agreement says that the name is seen by others. */
function readAgreement(v: unknown): Agreement {
  const { terms, data } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (terms !== true || data !== true) throw new Refuse(400, 'consent');
  return { terms: TERMS, listed: true };
}

/** A line or a text as somebody has typed it, without the characters nobody can type. */
const plain = (v: unknown, most: number): string => (typeof v === 'string' ? v.normalize('NFC').replace(/[^\P{C}\n\t]/gu, '').trim().slice(0, most) : '');

function readLetter(b: Record<string, unknown>): Letter {
  if (!KINDS.includes(b.kind as Kind)) throw new Refuse(400, 'kind');
  const text = plain(b.text, LETTER.text[1]);
  if (text.length < LETTER.text[0]) throw new Refuse(400, 'text');
  const contact = plain(b.contact, LETTER.contact);
  // An address is personal data, and nobody gives it away by mistake.
  if (contact && b.agree !== true) throw new Refuse(400, 'consent');
  const about = plain(b.about, LETTER.about);
  if (about && !ids.has(about) && !/^(level-[a-z0-9]{12}|level-draft|day-\d{5}|week-\d{4})$/.test(about)) throw new Refuse(400, 'about');
  const commands = Array.isArray(b.commands) ? b.commands.slice(-LETTER.commands).map((c) => plain(c, LETTER.command)).filter(Boolean) : [];
  return { kind: b.kind as Kind, text, contact, about, device: plain(b.device, LETTER.device), commands };
}

async function readJson(req: IncomingMessage, most = MAX_BODY): Promise<Record<string, unknown>> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Refuse(415, 'type');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > most) throw new Refuse(413, 'size');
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

export function createApp({ store, production, github, files, adminFiles, page, referee = atHand }: Options): Server {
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
    deed: new Limit(400, 600),
    /** Each of these keeps the server busy for a while. */
    run: new Limit(60, 600),
    level: new Limit(10, 3600),
    report: new Limit(20, 3600),
    look: new Limit(120, 60),
    step: new Limit(120, 600),
    letter: new Limit(5, 3600),
    /** From everybody together: a flood must not fill the database. */
    letters: new Limit(200, 86400),
    adminTries: new Limit(5, 900),
    adminCalls: new Limit(120, 60),
  };
  const allow = (limit: Limit, key: string) => {
    const wait = limit.hit(key);
    if (wait) throw new Refuse(429, 'wait', wait);
  };
  // Cloudflare in front of Render always writes this header itself.
  const address = (req: IncomingMessage) =>
    household((production && String(req.headers['cf-connecting-ip'] ?? '')) || req.socket.remoteAddress || '');

  /** Newcomers from GitHub who have not accepted the documents yet. In memory only. */
  const arrivals = new Map<string, { who: GithubUser; until: number }>();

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
    if (user.blocked) throw new Refuse(403, 'blocked');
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
    listed: user.listed,
    handle: user.handle,
    /** The documents have changed, or were not there yet: nothing more is stored until they are accepted. */
    asks: user.terms !== TERMS,
    // Where the password is taken. The game itself does not know the address.
    ...(user.admin && { admin: '/admin' }),
    proofs: recent(user.proofs),
    awards: user.awards,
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

  /** A player who has accepted the documents as they are now. */
  async function member(req: IncomingMessage, res: ServerResponse): Promise<User> {
    const user = await need(req, res);
    if (user.terms !== TERMS) throw new Refuse(403, 'consent');
    return user;
  }

  /** The awards that are new, after something has been done. */
  async function award(user: User, proofs: Proofs = user.proofs): Promise<string[]> {
    const awards = given({ proofs, ...(await store.career(user.id)) }, user.awards, Math.floor(Date.now() / 1000));
    const fresh = Object.keys(awards).filter((id) => !(id in user.awards));
    if (fresh.length) await store.setAwards(user.id, awards);
    return fresh;
  }

  /** A run that was driven by somebody is theirs: nobody else gets anything for it. */
  async function ownRun(user: User, mission: string, trace: unknown) {
    if (!(await store.claimRun(sha256(`${mission} ${JSON.stringify(trace)}`), user.id))) throw new Refuse(409, 'copied');
  }

  const lookInto = async (user: User, mission: Mission, deed: Deed, level?: Level): Promise<Finding> => {
    allow(limits.run, user.id);
    return referee({ id: level ? mission.level! : mission.id, ...(level && { level }), deed });
  };

  /** Plays a mission of a player over again. */
  async function prove(user: User, slug: string, level: Level, trace: unknown) {
    const mission = missionOf(level, slug);
    if (!Array.isArray(trace) || !(await lookInto(user, mission, { do: 'drive', id: mission.id, trace }, level))) throw new Refuse(400, 'trace');
    // A database may keep the parts in another order.
    await ownRun(user, JSON.stringify(Object.entries(level).sort()), trace);
  }

  const readSlug = (v: unknown): string => {
    if (typeof v !== 'string' || !SLUG.test(v)) throw new Refuse(404, 'gone');
    return v;
  };
  const queryOf = (req: IncomingMessage) => new URL(req.url ?? '/', 'http://x').searchParams;

  /** What others may know about a mission of a player. */
  const shown = (l: StoredLevel, user: User | null) => ({
    slug: l.slug,
    level: l.level,
    state: l.userId === user?.id ? l.state : undefined,
    author: l.author,
    handle: l.handle,
    wins: l.wins,
    likes: l.likes,
    hard: l.hard,
    created: l.created,
    week: l.state === 'open' && !!l.picked && Date.now() - l.picked.getTime() < WEEK,
    mine: l.userId === user?.id,
  });

  async function levelFor(req: IncomingMessage, v: unknown, user: User | null): Promise<StoredLevel> {
    allow(limits.look, address(req));
    const l = await store.level(readSlug(v));
    if (!l || (l.state === 'hidden' && l.userId !== user?.id)) throw new Refuse(404, 'gone');
    return l;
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
      me: user && { place, seconds: mine?.seconds ?? null, hints: mine?.hints ?? 0, running: mine && mine.seconds === null ? Math.floor((Date.now() - mine.started.getTime()) / 1000) : null, streak },
    };
  }

  /** Who has got through the mission of the week, the first ones on top. */
  async function weekFor(user: User | null) {
    const week = thisWeek();
    const { top, total, place } = await store.table(rowOf(week), TOP, user?.id ?? null);
    return { week, total, top: top.map(({ userId, ...row }) => ({ ...row, me: userId === user?.id })), me: user && { place } };
  }

  /** The rating: who has the most lamps. The player's own place is told to nobody else. */
  async function ratingFor(user: User | null) {
    const { top, place, lamps } = await store.rating(RATED, user?.id ?? null);
    return { top: top.map(({ userId, ...row }) => ({ ...row, me: userId === user?.id })), me: user && { place, lamps } };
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
        return { user: await profile(user), marks: marksFrom(user.marks), garage: cleanGarage(user.garage), ...extra };
      } catch (e) {
        if (e instanceof Refuse && e.code === 'session') return { user: null, ...extra };
        throw e;
      }
    },
    'POST /api/register': async (req, res) => {
      const body = await readJson(req);
      const name = readName(body.name);
      const password = readPassword(body.password, name);
      const agreed = readAgreement(body.accept);
      allow(limits.join, address(req));
      const code = newRecoveryCode();
      const user = await store.create(name, nameKey(name), await hashPassword(password), hashRecovery(code), marksFrom(body.marks), agreed);
      if (!user) throw new Refuse(409, 'taken');
      const garage = await store.addGarage(user.id, cleanGarage(body.garage));
      await enter(res, user);
      return { user: await profile(user), marks: marksFrom(user.marks), garage, recovery: code };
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
      const garage = await store.addGarage(user.id, cleanGarage(body.garage));
      await enter(res, user);
      return { user: await profile(user), marks: marksFrom(marks), garage };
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
      const garage = await store.addGarage(user.id, cleanGarage(body.garage));
      await enter(res, user);
      return { user: await profile({ ...user, pass: 'new' }), marks: marksFrom(marks), garage, recovery: code };
    },
    'POST /api/logout': async (req, res) => {
      const token = tokenOf(req);
      if (token) await store.closeSession(sha256(token));
      res.setHeader('set-cookie', cookie('', 0));
      return {};
    },
    'PUT /api/marks': async (req, res) => {
      const user = await member(req, res);
      const body = await readJson(req);
      const marks = await store.addMarks(user.id, marksFrom(body.marks));
      return { marks: marksFrom(marks), garage: await store.addGarage(user.id, cleanGarage(body.garage)) };
    },
    /** The documents are new, or the player is older than they are. */
    'POST /api/accept': async (req, res) => {
      const user = await need(req, res);
      const read = readAgreement((await readJson(req)).accept);
      // Whoever has hidden the name stays hidden when the documents change.
      const agreed = { ...read, listed: !user.muted && (user.terms ? user.listed : !isRudeName(user.name)) };
      await store.accept(user.id, agreed);
      return { user: await profile({ ...user, ...agreed }) };
    },
    /** One thing the player has done. What it is worth is decided here and nowhere else. */
    'POST /api/deed': async (req, res) => {
      const user = await member(req, res);
      allow(limits.deed, user.id);
      const body = await readJson(req, MAX_RUN);
      const find = (id: string) => missions.find((m) => m.id === id) ?? (isRecent(id) ? datedMission(id) : undefined);
      const deed = readDeed(body.deed, find);
      if (!deed) throw new Refuse(400, 'deed');
      const mission = find(deed.id)!;
      let finding: Finding = null;
      if (isSlow(deed)) {
        finding = await lookInto(user, mission, deed);
        if (!finding) throw new Refuse(400, 'trace');
        if (deed.do === 'drive') await ownRun(user, mission.id, deed.trace);
      }
      const proofs = await store.prove(user.id, (now) => ({ ...recent(now), [mission.id]: settle(mission, Object.hasOwn(now, mission.id) ? now[mission.id] : undefined, deed, finding) }));
      if (deed.do === 'drive' && weekIn(mission.id) === thisWeek()) {
        await store.endWeek(thisWeek(), user.id, Math.floor(Date.now() / 1000) - mondayOf(thisWeek()) * 86400, proofs[mission.id].hints);
      }
      return { proofs: recent(proofs), fresh: await award(user, proofs) };
    },
    /** Anybody may open it, if the player has agreed to that. A page that is closed looks like one that never was. */
    'GET /api/player': async (req, res) => {
      allow(limits.look, address(req));
      const me = await viewer(req, res);
      const id = queryOf(req).get('id') ?? '';
      const user = SLUG.test(id) ? await store.byHandle(id) : null;
      if (!user || user.blocked || (!user.listed && user.id !== me?.id)) throw new Refuse(404, 'gone');
      const [{ days, sprint, guests, visits, weeks, pure }, levels] = await Promise.all([store.career(user.id), store.levels({ by: user.id })]);
      return {
        name: user.name,
        since: user.created.toISOString().slice(0, 7),
        me: user.id === me?.id,
        lamps: Object.fromEntries(missions.filter((m) => Object.hasOwn(user.proofs, m.id)).map((m) => [m.id, lamps(user.proofs[m.id], m)])),
        awards: user.awards,
        shifts: { count: days.length, days: days.slice(0, 60), sprint },
        levels: levels.filter((l) => l.state === 'open').map((l) => shown(l, null)),
        weeks,
        car: cleanGarage(user.garage).wear,
        ...(user.id === me?.id && { guests, visits, pure }),
      };
    },
    'POST /api/handle': async (req, res) => {
      const user = await member(req, res);
      allow(limits.rename, user.id);
      const handle = await store.newHandle(user.id);
      return { user: await profile({ ...user, handle }) };
    },
    /** The list and one's own. */
    'GET /api/levels': async (req, res) => {
      const user = await viewer(req, res);
      const [open, mine, won] = await Promise.all([store.levels('open'), user ? store.levels({ by: user.id }) : [], user ? store.wonBy(user.id) : ([] as string[])]);
      const see = (list: StoredLevel[]) => list.map((l) => shown(l, user));
      return { open: see(open).map((l) => ({ ...l, won: won.includes(l.slug) })), mine: see(mine) };
    },
    'GET /api/level': async (req, res) => {
      const user = await viewer(req, res);
      const l = await levelFor(req, queryOf(req).get('id'), user);
      return { ...shown(l, user), vote: user ? await store.voted(l.slug, user.id) : null };
    },
    /** There is no way to say that a mission is bad: that goes to the admin in a letter, and not to the author. */
    'POST /api/level/vote': async (req, res) => {
      const user = await member(req, res);
      const body = await readJson(req);
      const l = await levelFor(req, body.id, user);
      const hard = body.hard ?? null;
      if (typeof body.liked !== 'boolean' || ![null, 1, 2, 3].includes(hard as number)) throw new Refuse(400, 'vote');
      if (l.userId === user.id || !(await store.voted(l.slug, user.id))) throw new Refuse(403, 'first');
      await store.vote(l.slug, user.id, { liked: body.liked, hard: hard as number | null });
      return { ...shown((await store.level(l.slug))!, user), vote: await store.voted(l.slug, user.id) };
    },
    /** How far people get, counted and not followed: neither a name nor an address is kept. */
    'POST /api/step': async (req) => {
      const { id, what } = await readJson(req);
      const name = typeof id === 'string' ? id : '';
      const mission = ids.has(name) ? name : isRecent(name) ? (weekIn(name) === null ? 'daily' : 'weekly') : '';
      if (!mission || !STEPS.includes(what as Step)) throw new Refuse(400, 'step');
      allow(limits.step, address(req));
      await store.step(mission, what as Step, today());
      return {};
    },
    'POST /api/letter': async (req, res) => {
      const letter = readLetter(await readJson(req));
      allow(limits.letter, address(req));
      allow(limits.letters, '');
      const user = await viewer(req, res);
      await store.addLetter(letter, user?.id ?? null);
      return {};
    },
    /** Only a mission its author has driven through can be shared. Its text and its parts are checked here again. */
    'POST /api/level': async (req, res) => {
      const user = await member(req, res);
      const body = await readJson(req, MAX_RUN);
      const level = readLevel(body.level);
      if (!isLevel(level)) throw new Refuse(400, `level-${level.about}${level.why ? `-${level.why}` : ''}`);
      allow(limits.level, user.id);
      // The address is part of the mission, so the run was made before there was one.
      await prove(user, 'draft', level, body.trace);
      const slug = newHandle();
      if (!(await store.addLevel(slug, user.id, level, MADE))) throw new Refuse(409, 'many');
      return shown((await store.level(slug))!, user);
    },
    'POST /api/level/win': async (req, res) => {
      const user = await member(req, res);
      const body = await readJson(req, MAX_RUN);
      const l = await levelFor(req, body.id, user);
      // Nobody is a guest in their own town.
      if (l.userId === user.id) return { fresh: [] };
      await prove(user, l.slug, l.level, body.trace);
      await store.addWin(l.slug, user.id);
      const author = l.handle ? await store.byHandle(l.handle) : null;
      if (author) await award(author);
      return { fresh: await award(user) };
    },
    /** The author would like it on the list. From there on a human decides. */
    'POST /api/level/ask': async (req, res) => {
      const user = await member(req, res);
      const body = await readJson(req);
      const l = await levelFor(req, body.id, user);
      if (l.userId !== user.id) throw new Refuse(404, 'gone');
      if (l.state === 'hidden') throw new Refuse(409, 'hidden');
      const state = body.on === true ? (l.state === 'open' ? 'open' : 'asked') : 'link';
      await store.setLevelState(l.slug, state);
      return shown({ ...l, state }, user);
    },
    'POST /api/level/remove': async (req, res) => {
      const user = await need(req, res);
      const l = await levelFor(req, (await readJson(req)).id, user);
      if (l.userId !== user.id) throw new Refuse(404, 'gone');
      await store.removeLevel(l.slug);
      return {};
    },
    'POST /api/level/report': async (req, res) => {
      const user = await member(req, res);
      allow(limits.report, user.id);
      const body = await readJson(req);
      const l = await levelFor(req, body.id, user);
      if (!WHY.includes(body.why as string)) throw new Refuse(400, 'why');
      if (l.userId === user.id) throw new Refuse(400, 'own');
      const n = await store.report(l.slug, user.id, body.why as string);
      // Down until somebody has looked at it. What the admin has approved stays up.
      if (n >= COMPLAINTS && l.state !== 'open') await store.setLevelState(l.slug, 'hidden');
      return {};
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
      const user = await member(req, res);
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
    'GET /api/weekly': async (req, res) => weekFor(await viewer(req, res)),
    'POST /api/daily/start': async (req, res) => {
      const user = await member(req, res);
      allow(limits.shift, user.id);
      await store.startShift(today(), user.id);
      return tableFor(user);
    },
    'POST /api/daily/finish': async (req, res) => {
      const user = await member(req, res);
      allow(limits.shift, user.id);
      const body = await readJson(req, MAX_RUN);
      const day = Number(body.day);
      const told = Number(body.hints);
      if (day !== today() && day !== today() - 1) throw new Refuse(400, 'day');
      if (!Number.isInteger(told) || told < 0 || told > 9) throw new Refuse(400, 'hints');
      const shift = await store.shift(day, user.id);
      if (!shift) throw new Refuse(409, 'start');
      const took = Math.floor((Date.now() - shift.started.getTime()) / 1000);
      if (shift.seconds === null && took <= LATE) {
        const mission = shiftOf(day);
        if (took < leastSeconds(mission, siteOf(mission))) throw new Refuse(400, 'early');
        // The run is driven again here: a result nobody has worked for does not count.
        if (!Array.isArray(body.trace) || !(await lookInto(user, mission, { do: 'drive', id: mission.id, trace: body.trace }))) throw new Refuse(400, 'trace');
        await ownRun(user, mission.id, body.trace);
        const hints = Math.max(told, Object.hasOwn(user.proofs, mission.id) ? user.proofs[mission.id].hints : 0);
        await store.endShift(day, user.id, took + hints * HINT, hints);
        return { ...(await tableFor(user)), fresh: await award(user) };
      }
      return tableFor(user);
    },
    'POST /api/listed': async (req, res) => {
      const user = await need(req, res);
      const listed = (await readJson(req)).on === true;
      if (listed && user.terms !== TERMS) throw new Refuse(403, 'consent');
      if (listed && user.muted) throw new Refuse(403, 'muted');
      if (listed && isRudeName(user.name)) throw new Refuse(400, 'rude');
      await store.setListed(user.id, listed, TERMS);
      return { user: await profile({ ...user, listed }) };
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
    /** A newcomer from GitHub has read the documents. Until then nothing about them is stored. */
    'POST /api/github/join': async (req, res) => {
      const agreed = readAgreement((await readJson(req)).accept);
      const key = readCookie(req, oauthName);
      const arrival = arrivals.get(key);
      if (!arrival || arrival.until < Date.now()) throw new Refuse(409, 'late');
      const user = (await store.byGithub(arrival.who.id)) ?? (await joinFromGithub(req, arrival.who, agreed));
      arrivals.delete(key);
      res.appendHeader('set-cookie', setCookie(oauthName, '', 0));
      await enter(res, user);
      return { user: await profile(user), marks: marksFrom(user.marks), garage: cleanGarage(user.garage) };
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

  const admin = createAdmin({
    store,
    files: adminFiles,
    who: async (req) => {
      const token = tokenOf(req);
      const found = token ? await store.session(sha256(token)) : null;
      return found && { user: found.user, session: sha256(token) };
    },
    readJson,
    checkPassword: (user, password) => checkPassword(String(password ?? '').slice(0, 200), user.pass),
    readCookie,
    setCookie,
    cookieName: production ? '__Host-admin' : 'admin',
    tries: limits.adminTries,
    calls: limits.adminCalls,
    address,
  });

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
    const user = await store.byGithub(who.id);
    if (user) {
      await enter(res, user);
      return 'ok';
    }
    // Somebody new: first the documents, then the account.
    const now = Date.now();
    for (const [k, a] of arrivals) if (a.until < now || arrivals.size > 500) arrivals.delete(k);
    const key = `new.${newToken()}`;
    arrivals.set(key, { who, until: now + ARRIVAL });
    res.appendHeader('set-cookie', setCookie(oauthName, key, ARRIVAL / 1000));
    return 'new';
  }

  /** A name that is taken belongs to somebody else, whoever that is on GitHub: the newcomer gets a number. */
  async function joinFromGithub(req: IncomingMessage, who: GithubUser, agreed: Agreement): Promise<User> {
    allow(limits.join, address(req));
    const base = (who.login.length < 3 ? `${who.login}-gh` : who.login).slice(0, 19);
    for (const tail of ['', '-2', '-3', `-${who.id.slice(-4)}`, ...Array.from({ length: 5 }, () => `-${1000 + Math.floor(Math.random() * 9000)}`)]) {
      const name = base + tail;
      const user = (await store.create(name, nameKey(name), '', '', {}, isRudeName(name) ? { ...agreed, listed: false } : agreed, who)) ?? (await store.byGithub(who.id));
      if (user) return user;
    }
    throw new Refuse(409, 'taken');
  }

  /** The words on the card of a link. Whatever goes wrong, the link still opens the game. */
  async function cardFor(req: IncomingMessage, kind: string, id: string): Promise<CardText | null> {
    try {
      allow(limits.look, address(req));
      if (kind === 'm') {
        const l = await store.level(id);
        return l && l.state !== 'hidden' ? levelCard(l) : null;
      }
      const user = await store.byHandle(id);
      return user && user.listed && !user.blocked ? playerCard(user) : null;
    } catch (e) {
      if (!(e instanceof Refuse)) console.warn('no card:', e instanceof Error ? e.message : e);
      return null;
    }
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
      if (await admin(req, res, path)) return;
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Refuse(405, 'method');
      if (files?.(req, res, path)) return;
      const known = /^\/go\/([a-z0-9-]{2,40})$/.exec(path)?.[1];
      if (known && ids.has(known) && page) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
        return res.end(req.method === 'HEAD' ? undefined : page(missionCard(known)));
      }
      const [, kind, id] = /^\/([mp])\/([a-z0-9]{12})$/.exec(path) ?? [];
      if (kind && page) {
        const card = await cardFor(req, kind, id);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
        return res.end(req.method === 'HEAD' ? undefined : page(card ?? { address: path }));
      }
      // Whoever has typed a wrong address is taken to the game. The admin's panel, when closed, ends here too.
      if (/\btext\/html\b/.test(req.headers.accept ?? '')) {
        res.writeHead(302, { location: '/', 'cache-control': 'no-store', vary: 'accept' });
        return res.end();
      }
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
