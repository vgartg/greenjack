import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createApp, household } from '../server/app';
import type { GithubApp } from '../server/github';
import { Limit } from '../server/limits';
import { isObvious } from '../src/passwords';
import { countLamps } from '../server/lamps';
import { MAX_SESSIONS, MemoryStore, PgStore, secured, type Store } from '../server/store';
import { missions } from '../src/cities';
import { dayId, today } from '../src/daily/days';
import { shiftOf } from '../src/daily/shift';
import { leastSeconds } from '../src/daily/trace';
import { Game } from '../src/game';
import { run } from '../src/shell/shell';
import { CODE, RUNNABLE } from '../src/ui/dom';
import { answered, clean, merge, rankOf, type Mark } from '../src/marks';

const mark = (m: Partial<Mark>): Mark => ({ solved: false, quiet: 100, hints: 0, fixed: false, alone: false, ...m });

test('marks: joining never loses anything and the order does not matter', () => {
  const a = { cabinet: mark({ solved: true, quiet: 40, hints: 2 }), login: mark({ hints: 1 }) };
  const b = { cabinet: mark({ solved: true, quiet: 20, fixed: true, alone: true }), badge: mark({ solved: true }) };
  expect(merge(a, b)).toEqual(merge(b, a));
  expect(merge(a, a)).toEqual(a);
  expect(merge(a, b).cabinet).toEqual(mark({ solved: true, quiet: 20, hints: 2, fixed: true, alone: true }));
});

test('marks: anything may arrive from outside', () => {
  const known = (id: string) => id === 'cabinet';
  for (const raw of [null, 1, 'x', [], { cabinet: 1 }, { other: { solved: true } }]) expect(clean(raw, known)).toEqual({});
  expect(clean({ cabinet: { solved: 'yes', quiet: -5, hints: 1e9, fixed: true, alone: true } }, known).cabinet).toEqual(
    mark({ quiet: 0, hints: 100 }),
  );
  // A save made by version 1.0.
  expect(clean({ cabinet: { solved: true, quiet: 30, hints: 0, fixed: true } }, known).cabinet.alone).toBe(true);
  expect(rankOf(0).from).toBe(0);
  // The top rank takes every lamp there is.
  expect(rankOf(missions.length * 3).from).toBe(missions.length * 3);
});

test('the lamp for the hole is only given for the first answer', () => {
  const fresh = mark({ solved: true });
  expect(answered(fresh, true, true)).toEqual({ fixed: true });
  expect(answered(fresh, false, true)).toEqual({ missed: true });
  expect(answered(fresh, true, false)).toEqual({});
  const missed = mark({ solved: true, missed: true });
  // Neither a reload nor another device gives a second first try.
  expect(answered(missed, true, true)).toEqual({});
  expect(clean({ cabinet: missed }, () => true).cabinet.missed).toBe(true);
  expect(merge({ cabinet: missed }, { cabinet: fresh }).cabinet.missed).toBe(true);
  // A new run from memory does.
  expect(answered(missed, true, true, true)).toEqual({ fixed: true });
  expect(answered(mark({ solved: true, fixed: true }), false, true)).toEqual({});
});

test('limit: a sliding window', () => {
  let now = 0;
  const l = new Limit(2, 10, () => now);
  expect([l.hit('a'), l.hit('a'), l.hit('a'), l.hit('b')]).toEqual([0, 0, 10, 0]);
  now = 10001;
  expect(l.hit('a')).toBe(0);
});

test('limit: IPv6 neighbours count as one household', () => {
  expect(household('2001:db8:1:2:aaaa::1')).toBe(household('2001:0db8:1:2::ffff'));
  expect(household('2001:db8:1:2::1')).not.toBe(household('2001:db8:1:3::1'));
  expect(household('::1')).toBe('0:0:0:0::/64');
  expect([household('::ffff:10.0.0.1'), household('10.0.0.1'), household('')]).toEqual(['10.0.0.1', '10.0.0.1', '']);
});

test('passwords: the first ones to be guessed are refused', () => {
  for (const p of ['password', 'Password123', '12345678', '87654321', '11111111', 'abababab', 'ivan.petrov', 'Ivan.Petrov2024!'])
    expect(isObvious(p, 'ivan.petrov'), p).toBe(true);
  for (const p of ['long-enough-1', 'green tram 42 river', 'ivan.petrov likes trams']) expect(isObvious(p, 'ivan.petrov'), p).toBe(false);
});

test('database: the certificate is always checked outside this computer', () => {
  expect(secured('postgres://u:p%40@db.example/x?sslmode=no-verify&channel_binding=require')).toBe(
    'postgres://u:p%40@db.example/x?sslmode=verify-full&channel_binding=require',
  );
  expect(secured('postgres://u:p@localhost:5432/x')).toBe('postgres://u:p@localhost:5432/x');
});

const stores: [string, () => Store][] = [['memory', () => new MemoryStore()]];
const { TEST_DATABASE_URL } = process.env;
if (TEST_DATABASE_URL) stores.push(['postgres', () => new PgStore(TEST_DATABASE_URL)]);

describe.each(stores)('accounts in %s', (_, makeStore) => {
  const store = makeStore();
  let app = createApp({ store, production: false });
  let base = '';
  const unique = `t${Date.now().toString(36)}`;

  /** A browser: keeps the cookie. */
  function browser() {
    const jar = new Map<string, string>();
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      const res = await fetch(base + path, {
        method,
        redirect: 'manual',
        headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: [...jar].map((c) => c.join('=')).join('; '), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      });
      for (const c of res.headers.getSetCookie()) {
        const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)!;
        if (/Max-Age=0/.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      const text = await res.text();
      return { status: res.status, set: res.headers.get('set-cookie'), to: res.headers.get('location'), data: text ? JSON.parse(text) : null };
    };
  }
  /** Limits live in the server, so a fresh one starts with none used. */
  async function restart(github?: GithubApp) {
    app.close();
    app = createApp({ store, production: false, github });
    await new Promise<void>((ok) => app.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  }

  beforeAll(() => restart());
  afterAll(async () => {
    app.close();
    if (store instanceof PgStore) await store.close();
  });

  test('sign up, save, come back from another device', async () => {
    const one = browser();
    const name = `${unique}_Аня`;
    const joined = await one('POST', '/api/register', { name, password: 'long enough', marks: { cabinet: mark({ solved: true }) } });
    expect(joined.status).toBe(200);
    expect(joined.set).toMatch(/HttpOnly; SameSite=Lax/);
    expect(joined.data.recovery).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
    expect((await one('GET', '/api/me')).data).toMatchObject({ user: { name }, marks: { cabinet: { solved: true } } });

    const two = browser();
    expect((await two('GET', '/api/me')).data).toEqual({ user: null });
    const back = await two('POST', '/api/login', {
      name: name.toUpperCase(),
      password: 'long enough',
      marks: { login: mark({ solved: true, quiet: 12 }), 'no-such': mark({ solved: true }) },
    });
    expect(Object.keys(back.data.marks).sort()).toEqual(['cabinet', 'login']);

    // Both devices save at the same moment.
    await Promise.all([
      one('PUT', '/api/marks', { marks: { badge: mark({ solved: true }) } }),
      two('PUT', '/api/marks', { marks: { camera: mark({ solved: true }) } }),
    ]);
    expect(Object.keys((await one('GET', '/api/me')).data.marks).sort()).toEqual(['badge', 'cabinet', 'camera', 'login']);

    expect((await browser()('POST', '/api/register', { name: name.toLowerCase(), password: 'long enough' })).status).toBe(409);
    await one('POST', '/api/logout', {});
    expect((await one('GET', '/api/me')).data.user).toBeNull();
    expect((await one('PUT', '/api/marks', { marks: {} })).status).toBe(401);
    expect((await two('GET', '/api/me')).data.user).not.toBeNull();
  });

  test('the recovery code works once and closes other sessions', async () => {
    const old = browser();
    const name = `${unique}_rec`;
    const { recovery } = (await old('POST', '/api/register', { name, password: 'first password' })).data;
    const fresh = browser();
    expect((await fresh('POST', '/api/recover', { name, code: 'AAAA-BBBB', password: 'second password' })).status).toBe(401);
    const done = await fresh('POST', '/api/recover', { name, code: recovery.toLowerCase().replaceAll('-', ' '), password: 'second password' });
    expect(done.status).toBe(200);
    expect(done.data.recovery).not.toBe(recovery);
    expect((await old('GET', '/api/me')).data.user).toBeNull();
    expect((await browser()('POST', '/api/recover', { name, code: recovery, password: 'third password' })).status).toBe(401);
    expect((await browser()('POST', '/api/login', { name, password: 'first password' })).status).toBe(401);
    expect((await browser()('POST', '/api/login', { name, password: 'second password' })).status).toBe(200);
  });

  test('delete takes the password and removes everything', async () => {
    const b = browser();
    const name = `${unique}_del`;
    await b('POST', '/api/register', { name, password: 'long enough' });
    expect((await b('POST', '/api/delete', { password: 'wrong one' })).status).toBe(403);
    expect((await b('POST', '/api/delete', { password: 'long enough' })).status).toBe(200);
    expect((await b('GET', '/api/me')).data.user).toBeNull();
    expect((await b('POST', '/api/login', { name, password: 'long enough' })).status).toBe(401);
  });

  test('the page of the account: rename, new password, new code, other devices', async () => {
    await restart();
    const name = `${unique}_acc`;
    const [one, two] = [browser(), browser()];
    const first = (await one('POST', '/api/register', { name, password: 'first password' })).data;
    expect(first.user).toEqual({ name, since: expect.stringMatching(/^20\d\d-.*Z$/), password: true, github: null, sessions: 1, listed: false });
    await two('POST', '/api/login', { name, password: 'first password' });
    expect((await one('GET', '/api/me')).data.user.sessions).toBe(2);

    // Names: nobody else's, and a different case of one's own is fine.
    await browser()('POST', '/api/register', { name: `${unique}_oth`, password: 'long enough' });
    expect((await one('POST', '/api/rename', { name: `${unique}_OTH` })).data.error).toBe('taken');
    expect((await one('POST', '/api/rename', { name: 'a b' })).data.error).toBe('name');
    expect((await one('POST', '/api/rename', { name: name.toUpperCase() })).data.user.name).toBe(name.toUpperCase());
    expect((await one('POST', '/api/rename', { name: `${name}2` })).status).toBe(200);
    expect((await browser()('POST', '/api/login', { name, password: 'first password' })).status).toBe(401);
    expect((await browser()('POST', '/api/rename', { name: 'nobody' })).status).toBe(401);

    // The password: the old one is needed, the others are signed out, the old code is dead.
    expect((await one('POST', '/api/password', { password: 'second password' })).data.error).toBe('wrong');
    expect((await one('POST', '/api/password', { old: 'first password', password: 'short' })).data.error).toBe('password');
    const changed = await one('POST', '/api/password', { old: 'first password', password: 'second password' });
    expect(changed.data.user.sessions).toBe(1);
    expect((await two('GET', '/api/me')).data.user).toBeNull();
    expect((await two('POST', '/api/recover', { name: `${name}2`, code: first.recovery, password: 'third password' })).data.error).toBe('code');

    expect((await one('POST', '/api/code', { password: 'nope nope' })).data.error).toBe('wrong');
    const { recovery } = (await one('POST', '/api/code', { password: 'second password' })).data;
    expect((await two('POST', '/api/recover', { name: `${name}2`, code: changed.data.recovery, password: 'third password' })).status).toBe(401);
    expect((await two('POST', '/api/recover', { name: `${name}2`, code: recovery, password: 'third password' })).status).toBe(200);

    await one('POST', '/api/login', { name: `${name}2`, password: 'third password' });
    expect((await one('POST', '/api/others', {})).data.user.sessions).toBe(1);
    expect((await two('GET', '/api/me')).data.user).toBeNull();
    expect((await one('GET', '/api/me')).data.user).not.toBeNull();
    // Nothing secret leaves the server.
    expect(JSON.stringify((await one('GET', '/api/me')).data)).not.toMatch(/scrypt|recovery|githubId/);
  });

  describe('GitHub', () => {
    const num = Date.now();
    /** GitHub as the server sees it. A code is the number and the name of whoever has agreed. */
    const asked: { url: string; init: RequestInit }[] = [];
    let broken = false;
    const github: GithubApp = {
      id: 'app-id',
      secret: 'app-secret',
      fetch: (async (url: string, init: RequestInit) => {
        asked.push({ url, init });
        if (broken) throw new Error('no route');
        if (url.includes('access_token')) {
          const code = new URLSearchParams(String(init.body)).get('code')!;
          return Response.json(code === 'old' ? { error: 'bad_verification_code' } : { access_token: `tok:${code}` });
        }
        const [id, login] = new Headers(init.headers).get('authorization')!.slice('Bearer tok:'.length).split('/');
        return Response.json({ id: Number(id), login });
      }) as typeof fetch,
    };
    type Browser = ReturnType<typeof browser>;
    async function go(b: Browser, code: string, link = false) {
      const { data } = await b('POST', '/api/github/start', { link });
      const state = new URL(data.url).searchParams.get('state')!;
      return b('GET', `/api/github/callback?code=${encodeURIComponent(code)}&state=${state}`, undefined, { 'sec-fetch-site': 'cross-site' });
    }

    test('is offered only if the server has an app', async () => {
      await restart();
      expect((await browser()('GET', '/api/me')).data).toEqual({ user: null });
      expect((await browser()('POST', '/api/github/start', {})).status).toBe(404);
      expect((await browser()('GET', '/api/github/callback?code=x&state=y')).to).toBe('/?github=failed');
      await restart(github);
      expect((await browser()('GET', '/api/me')).data).toEqual({ user: null, github: true });
    });

    test('makes an account, finds it again and asks for nothing more', async () => {
      const one = browser();
      const start = await one('POST', '/api/github/start', {});
      const url = new URL(start.data.url);
      expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
      expect([...url.searchParams.keys()].sort()).toEqual(['client_id', 'code_challenge', 'code_challenge_method', 'state']);
      expect(start.set).toMatch(/^oauth=.*HttpOnly; SameSite=Lax; Max-Age=600/);
      expect(start.data.url).not.toContain('app-secret');

      const back = await go(one, `${num}/${unique}-cat`);
      expect([back.status, back.to]).toEqual([303, '/?github=ok']);
      const { user } = (await one('GET', '/api/me')).data;
      expect(user).toMatchObject({ name: `${unique}-cat`, password: false, github: `${unique}-cat` });
      const token = asked.find((a) => a.url.includes('access_token'))!;
      const sent = new URLSearchParams(String(token.init.body));
      expect(sent.get('code_verifier')!.length).toBeGreaterThanOrEqual(43);

      // The same person with a new name on GitHub.
      const two = browser();
      await go(two, `${num}/${unique}-dog`);
      expect((await two('GET', '/api/me')).data.user).toMatchObject({ name: `${unique}-cat`, sessions: 2 });
    });

    test('a name that is taken opens nobody else’s account', async () => {
      const name = `${unique}-own`;
      await browser()('POST', '/api/register', { name, password: 'long enough', marks: { cabinet: mark({ solved: true }) } });
      const stranger = browser();
      expect((await go(stranger, `${num + 1}/${name}`)).to).toBe('/?github=ok');
      const { user, marks } = (await stranger('GET', '/api/me')).data;
      expect(user.name).toBe(`${name}-2`);
      expect(marks).toEqual({});
    });

    test('only the browser that has started may finish, and only once', async () => {
      const [mine, other] = [browser(), browser()];
      const { data } = await mine('POST', '/api/github/start', {});
      const path = `/api/github/callback?code=${num + 2}/x&state=${new URL(data.url).searchParams.get('state')}`;
      expect((await other('GET', path)).to).toBe('/?github=failed');
      expect((await mine('GET', `/api/github/callback?code=${num + 2}/x&state=`)).to).toBe('/?github=failed');
      // The attempt above has used the state up.
      expect((await mine('GET', path)).to).toBe('/?github=failed');
      expect((await mine('GET', '/api/me')).data.user).toBeNull();
    });

    test('a refusal or a failure ends on the page, not in an error', async () => {
      await restart(github);
      const b = browser();
      const { data } = await b('POST', '/api/github/start', {});
      expect((await b('GET', `/api/github/callback?error=access_denied&state=${new URL(data.url).searchParams.get('state')}`)).to).toBe('/?github=denied');
      expect((await go(b, 'old')).to).toBe('/?github=failed');
      expect((await go(b, 'NaN/x')).to).toBe('/?github=failed');
      broken = true;
      expect((await go(b, `${num}/x`)).to).toBe('/?github=failed');
      broken = false;
      expect((await b('GET', '/api/me')).data.user).toBeNull();
    });

    test('can be linked to an account and taken away again', async () => {
      await restart(github);
      const b = browser();
      const name = `${unique}_lnk`;
      await b('POST', '/api/register', { name, password: 'long enough' });
      expect((await browser()('POST', '/api/github/start', { link: true })).status).toBe(401);
      // This one belongs to the cat from above.
      expect((await go(b, `${num}/cat`, true)).to).toBe('/?github=taken');
      expect((await go(b, `${num + 3}/fox`, true)).to).toBe('/?github=linked');
      expect((await b('GET', '/api/me')).data.user).toMatchObject({ name, github: 'fox', password: true });
      const fresh = browser();
      await go(fresh, `${num + 3}/fox`);
      expect((await fresh('GET', '/api/me')).data.user.name).toBe(name);

      expect((await b('POST', '/api/github/unlink', { password: 'not this' })).data.error).toBe('wrong');
      expect((await b('POST', '/api/github/unlink', { password: 'long enough' })).data.user.github).toBeNull();
    });

    test('a link started in one session does not reach another', async () => {
      await restart(github);
      const b = browser();
      await b('POST', '/api/register', { name: `${unique}_s1`, password: 'long enough' });
      const { data } = await b('POST', '/api/github/start', { link: true });
      await b('POST', '/api/register', { name: `${unique}_s2`, password: 'long enough' });
      expect((await b('GET', `/api/github/callback?code=${num + 4}/owl&state=${new URL(data.url).searchParams.get('state')}`)).to).toBe('/?github=failed');
      expect((await b('GET', '/api/me')).data.user.github).toBeNull();
    });

    test('without a password: no other way in, a first password, and the name to delete it', async () => {
      await restart(github);
      const b = browser();
      const name = `${unique}-elk`;
      await go(b, `${num + 5}/${name}`);
      for (const password of ['', 'anything at all']) expect((await browser()('POST', '/api/login', { name, password })).status).toBe(401);
      for (const code of ['', 'AAAA']) expect((await browser()('POST', '/api/recover', { name, code, password: 'long enough' })).status).toBe(401);
      expect((await b('POST', '/api/github/unlink', { password: '' })).data.error).toBe('only');
      expect((await b('POST', '/api/code', { password: '' })).data.error).toBe('wrong');
      expect((await b('POST', '/api/delete', {})).data.error).toBe('mismatch');

      const set = await b('POST', '/api/password', { password: 'long enough' });
      expect(set.data.user).toMatchObject({ password: true, sessions: 1 });
      expect((await browser()('POST', '/api/login', { name, password: 'long enough' })).status).toBe(200);
      // From now on the name is not enough.
      expect((await b('POST', '/api/delete', { name })).status).toBe(403);
      expect((await b('POST', '/api/github/unlink', { password: 'long enough' })).status).toBe(200);

      const other = browser();
      await go(other, `${num + 5}/${name}`);
      const made = (await other('GET', '/api/me')).data.user.name;
      expect(made).toBe(`${name}-2`);
      expect((await other('POST', '/api/delete', { name: made.toUpperCase() })).status).toBe(200);
      expect((await other('GET', '/api/me')).data.user).toBeNull();
    });
  });

  test('bad input is refused with a code', async () => {
    await restart();
    const b = browser();
    const join = async (body: unknown) => (await b('POST', '/api/register', body)).data.error;
    expect(await join({ name: 'ab', password: 'long enough' })).toBe('name');
    expect(await join({ name: '<script>', password: 'long enough' })).toBe('name');
    expect(await join({ name: { $ne: '' }, password: 'long enough' })).toBe('name');
    expect(await join({ name: 'fine', password: 'short' })).toBe('password');
    expect(await join({ name: 'fine', password: ['long enough'] })).toBe('password');
    expect((await b('POST', '/api/login', { name: `x' OR 1=1 --`, password: { $ne: '' } })).status).toBe(401);
    expect((await b('POST', '/api/register', { name: 'x'.repeat(40000) })).status).toBe(413);
    expect((await b('GET', '/api/__proto__')).status).toBe(404);
    expect((await b('GET', '/api/login')).status).toBe(404);
    const form = await fetch(`${base}/api/logout`, { method: 'POST', body: 'a=b', headers: { 'content-type': 'text/plain' } });
    expect(form.status).toBe(200);
    expect((await fetch(`${base}/api/login`, { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain' } })).status).toBe(415);
  });

  describe('shift of the day', () => {
    const work = (day: number) => {
      const g = new Game(shiftOf(day), shiftOf(day).site!);
      for (const code of g.mission.hints.flatMap((x) => x.en.split(CODE).filter((c, i) => i % 2 && RUNNABLE.test(c)))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
      return g.trace.steps;
    };
    /** As if the shift had been opened earlier. */
    const earlier = async (day: number, id: string, seconds: number) => {
      if (store instanceof PgStore) await store['query']("UPDATE shifts SET started = now() - $3 * interval '1 second' WHERE day = $1 AND user_id = $2", [day, id, seconds]);
      else (await store.shift(day, id))!.started = new Date(Date.now() - seconds * 1000);
    };
    const join = async (tag: string) => {
      const go = browser();
      const name = `${unique}_${tag}`;
      await go('POST', '/api/register', { name, password: 'long enough' });
      return { go, name, id: (await store.byKey(name.normalize('NFKC').toLowerCase()))!.id };
    };
    const day = today();

    test('the clock is kept here, the work is checked, names are shown on request', async () => {
      await restart();
      const before = (await browser()('GET', '/api/daily')).data;
      expect(before).toMatchObject({ day, me: null });
      const a = await join('d1');
      const trace = work(day);
      const end = (body: object) => a.go('POST', '/api/daily/finish', { day, hints: 0, trace, ...body });

      expect((await end({})).data).toEqual({ error: 'start' });
      const started = await a.go('POST', '/api/daily/start', {});
      expect(started.data.me).toMatchObject({ seconds: null, place: null, streak: 0 });
      await earlier(day, a.id, 100);
      // Opening it again does not turn the clock back.
      expect((await a.go('POST', '/api/daily/start', {})).data.me.running).toBeGreaterThanOrEqual(99);

      for (const bad of [{ day: day + 1 }, { day: day - 2 }, { day: 'x' }, { hints: -1 }, { hints: 1.5 }, { hints: 99 }, { trace: [] }, { trace: undefined }, { trace: work(day - 1) }])
        expect((await end(bad)).status, JSON.stringify(bad)).toBeGreaterThanOrEqual(400);
      await earlier(day, a.id, leastSeconds(shiftOf(day)) - 3);
      expect((await end({})).data).toEqual({ error: 'early' });

      await earlier(day, a.id, 200);
      const done = await end({ hints: 2 });
      expect(done.data.me).toMatchObject({ running: null, hints: 2, streak: 1 });
      expect(done.data.me.seconds).toBeGreaterThanOrEqual(800);
      // The first result stays.
      expect((await end({ hints: 0 })).data.me.seconds).toBe(done.data.me.seconds);

      const b = await join('d2');
      await b.go('POST', '/api/daily/start', {});
      await earlier(day, b.id, 90);
      const second = (await b.go('POST', '/api/daily/finish', { day, hints: 0, trace })).data;
      expect(second.total).toBe(before.total + 2);
      expect(second.me.place).toBeLessThan((await a.go('GET', '/api/daily')).data.me.place);
      const mine = second.top.find((r: { me: boolean }) => r.me);
      expect(mine.name).toBeNull();
      expect((await b.go('POST', '/api/listed', { on: true })).data.user.listed).toBe(true);
      expect((await b.go('GET', '/api/me')).data.user.listed).toBe(true);
      expect((await b.go('GET', '/api/daily')).data.top.find((r: { me: boolean }) => r.me).name).toBe(b.name);
      const seen = (await browser()('GET', '/api/daily')).data;
      expect(seen.top.some((r: { name: string }) => r.name === b.name)).toBe(true);
      expect(JSON.stringify(seen)).not.toContain(a.name);
      expect(JSON.stringify(seen)).not.toContain('userId');
      await b.go('POST', '/api/listed', { on: false });
      expect(JSON.stringify((await browser()('GET', '/api/daily')).data)).not.toContain(b.name);

      // Whoever leaves takes the result along.
      await b.go('POST', '/api/delete', { password: 'long enough' });
      expect((await browser()('GET', '/api/daily')).data.total).toBe(before.total + 1);
      await a.go('POST', '/api/delete', { password: 'long enough' });
    });

    test('a shift begun yesterday counts for yesterday, and days in a row are counted', async () => {
      const a = await join('d3');
      for (const d of [day - 1, day - 2, day - 4]) await store.startShift(d, a.id);
      await store.endShift(day - 2, a.id, 300, 0);
      await store.endShift(day - 4, a.id, 300, 0);
      await earlier(day - 1, a.id, 500);
      const done = await a.go('POST', '/api/daily/finish', { day: day - 1, hints: 0, trace: work(day - 1) });
      expect(done.data).toMatchObject({ day, me: { streak: 2, seconds: null } });
      expect((await store.shift(day - 1, a.id))!.seconds).toBeGreaterThanOrEqual(500);
      await a.go('POST', '/api/delete', { password: 'long enough' });
    });

    test('rating: the most lamps first, the earlier of two equals, names on request', async () => {
      await restart();
      const full = (n: number) => Object.fromEntries(missions.slice(0, n).map((m) => [m.id, mark({ solved: true, fixed: true, alone: true })]));
      const count = (n: number) => countLamps(full(n));
      // More than anybody else in this database can have.
      const all = missions.length;
      const save = (p: { go: ReturnType<typeof browser> }, marks: object) => p.go('PUT', '/api/marks', { marks });
      const own = async (p: { go: ReturnType<typeof browser> }) => (await p.go('GET', '/api/rating')).data;
      const [a, b, c] = [await join('r1'), await join('r2'), await join('r3')];
      expect((await own(a)).me).toEqual({ place: null, lamps: 0 });
      // Shifts of the day and made-up missions count for nothing.
      await save(c, { [dayId(day)]: mark({ solved: true }), nonsense: mark({ solved: true }) });
      expect((await own(c)).me.lamps).toBe(0);

      await save(a, full(all - 1));
      await save(b, full(all));
      await save(c, full(all - 1));
      const places = async () => [(await own(a)).me.place, (await own(b)).me.place, (await own(c)).me.place];
      expect(await places()).toEqual([2, 1, 3]);
      expect((await own(b)).me.lamps).toBe(count(all));
      // Saving the same again does not cost the place, a smaller save takes nothing away.
      await save(a, full(all - 1));
      await save(a, full(1));
      expect(await places()).toEqual([2, 1, 3]);
      await save(c, full(all));
      expect(await places()).toEqual([3, 1, 2]);

      const guest = async () => (await browser()('GET', '/api/rating')).data;
      expect(await guest()).toMatchObject({ me: null });
      expect((await guest()).top[0]).toEqual({ name: null, lamps: count(all), me: false });
      await b.go('POST', '/api/listed', { on: true });
      expect((await guest()).top[0].name).toBe(b.name);
      expect((await own(b)).top[0].me).toBe(true);

      // Twenty and nobody else.
      const crowd = await Promise.all(Array.from({ length: 20 }, (_, i) => store.create(`${unique}_c${i}`, `${unique}_c${i}`.toLowerCase(), '', '', full(all - 1) as never)));
      const d = await join('r4');
      await save(d, full(1));
      const far = await own(d);
      expect(far.top).toHaveLength(20);
      expect(far.top.some((r: { me: boolean }) => r.me)).toBe(false);
      expect(far.me.place).toBeGreaterThan(20);
      expect(JSON.stringify(far)).not.toContain('userId');
      for (const u of crowd) await store.remove(u!.id);
      for (const p of [a, b, c, d]) await p.go('POST', '/api/delete', { password: 'long enough' });
      if (store instanceof PgStore) expect((await store['query']('SELECT 1 FROM users WHERE lamps IS NULL')).rows).toEqual([]);
    });

    test('only for players, and marks of recent days are kept', async () => {
      await restart();
      for (const path of ['daily/start', 'daily/finish', 'listed']) expect((await browser()('POST', `/api/${path}`, { day, on: true })).status).toBe(401);
      const a = await join('d4');
      const marks = { [dayId(day)]: mark({ solved: true }), [dayId(day - 30)]: mark({ solved: true }), [dayId(day + 9)]: mark({ solved: true }) };
      expect(Object.keys((await a.go('PUT', '/api/marks', { marks })).data.marks)).toEqual([dayId(day)]);
      await a.go('POST', '/api/delete', { password: 'long enough' });
    });
  });

  test('strange names are nobody, not an error', async () => {
    for (const name of ['ab\u0000cd', "x' OR 1=1 --", { $ne: 1 }, null, 'x'.repeat(5000), '__proto__'])
      expect((await browser()('POST', '/api/login', { name, password: 'long-enough-1' })).status).toBe(401);
  });

  test('old sessions give way to new ones', async () => {
    const user = (await store.create('many', `many-${unique}`, 'x', 'y', {}))!;
    for (let i = 0; i <= MAX_SESSIONS; i++) await store.openSession(`${unique}-${i}`, user.id, 1 + i / 1000);
    expect(await store.session(`${unique}-0`)).toBe(null);
    expect(await store.session(`${unique}-${MAX_SESSIONS}`)).not.toBe(null);
    await store.remove(user.id);
    expect(await store.session(`${unique}-${MAX_SESSIONS}`)).toBe(null);
  });

  test('a foreign page cannot act for the player', async () => {
    const b = browser();
    expect((await b('POST', '/api/logout', {}, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await b('POST', '/api/logout', {}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await b('POST', '/api/logout', {}, { origin: base })).status).toBe(200);
  });

  test('guessing a password runs into a limit', async () => {
    await restart();
    const b = browser();
    const codes = [];
    for (let i = 0; i < 9; i++) codes.push((await b('POST', '/api/login', { name: 'nobody', password: `guess ${i}` })).status);
    expect(codes).toEqual([401, 401, 401, 401, 401, 401, 401, 401, 429]);
  });
});

test('production: secure cookie, HSTS, and the proxy address counts only there', async () => {
  const app = createApp({ store: new MemoryStore(), production: true });
  await new Promise<void>((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  const res = await fetch(`${base}/api/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'secure', password: 'long enough' }),
  });
  expect(res.headers.get('set-cookie')).toMatch(/^__Host-session=.*; Secure$/);
  expect(res.headers.get('strict-transport-security')).toBeTruthy();
  expect(res.headers.get('content-security-policy')).toContain("script-src 'self'");
  expect(await (await fetch(`${base}/healthz`)).json()).toEqual({ ok: true });
  app.close();
});
