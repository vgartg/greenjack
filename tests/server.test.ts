import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createApp, household } from '../server/app';
import type { GithubApp } from '../server/github';
import { Limit } from '../server/limits';
import { cardPage, levelCard } from '../server/card';
import { isObvious } from '../src/passwords';
import { countLamps } from '../server/lamps';
import { MAX_SESSIONS, MemoryStore, PgStore, secured, type Store } from '../server/store';
import { missions } from '../src/cities';
import { dayId, thisWeek, today, weekId } from '../src/daily/days';
import { shiftOf } from '../src/daily/shift';
import { weeklyOf } from '../src/daily/weekly';
import { leastSeconds } from '../src/trace';
import { settle, type Proofs } from '../src/deeds';
import { TERMS } from '../src/legal/version';
import { missionOf } from '../src/levels';
import { caseRows } from './case-answers';
import { drive } from './bot';
import { sample } from './level-sample';
import { byId, play, solutions } from './solutions';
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

test('the card of a link cannot break out of the page', () => {
  const page = cardPage('<meta property="og:title" content="Greenjack" /><meta property="og:image" content="https://a.example/og/main.jpg" /><meta property="og:url" content="https://a.example/" /><script src="./x.js"></script>');
  const html = page({ title: '"><script>$&$1</script>', address: '/m/x', picture: 'zaton' });
  expect(html).toBe('<meta property="og:title" content="&#34;&#62;&#60;script&#62;$&#38;$1&#60;/script&#62;" /><meta property="og:image" content="https://a.example/og/zaton.jpg" /><meta property="og:url" content="https://a.example/m/x" /><script src="/x.js"></script>');
  const level = { slug: 'x', level: sample, author: null, wins: 2 } as Parameters<typeof levelCard>[0];
  expect(levelCard(level).about).not.toMatch(/null|undefined/);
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

/** All three documents, as ticked in the form. */
const YES = { terms: true, data: true };
const agreed = { terms: TERMS, listed: false };

describe.each(stores)('accounts in %s', (_, makeStore) => {
  const store = makeStore();
  let app = createApp({ store, production: false });
  let base = '';
  const unique = `t${Date.now().toString(36)}`;

  /** A browser: keeps the cookie. */
  function browser() {
    const jar = new Map<string, string>();
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      if (path === '/api/register' && body) body = { accept: YES, ...body };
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
    app = createApp({ store, production: false, github, adminFiles: (_req, res, path) => path === '/' && (res.end('"the panel"'), true), page: cardPage(readFileSync('index.html', 'utf8')) });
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
    // The garage travels with them, and things of two devices are put together.
    const things = { owned: ['roof:duck', 'no:such'], wear: { roof: 'duck', paint: 'gold' }, at: 10 };
    expect((await one('PUT', '/api/marks', { marks: {}, garage: things })).data.garage).toMatchObject({ owned: ['roof:duck'], wear: { roof: 'duck' } });
    await two('PUT', '/api/marks', { marks: {}, garage: { owned: ['paint:mint'], wear: { paint: 'mint' }, at: 20 } });
    expect((await one('GET', '/api/me')).data.garage).toMatchObject({ owned: ['paint:mint', 'roof:duck'], wear: { paint: 'mint' } });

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
    expect(first.user).toEqual({ name, since: expect.stringMatching(/^20\d\d-.*Z$/), password: true, github: null, sessions: 1, listed: true, asks: false, handle: expect.stringMatching(/^[a-z0-9]{12}$/), proofs: {}, awards: {} });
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
      const back = await b('GET', `/api/github/callback?code=${encodeURIComponent(code)}&state=${state}`, undefined, { 'sec-fetch-site': 'cross-site' });
      // Somebody new reads the documents first.
      if (back.to === '/?github=new') {
        expect((await b('GET', '/api/me')).data.user).toBeNull();
        expect((await b('POST', '/api/github/join', {})).data.error).toBe('consent');
        const joined = await b('POST', '/api/github/join', { accept: YES });
        expect(joined.status).toBe(200);
        expect((await b('POST', '/api/github/join', { accept: YES })).data.error).toBe('late');
      }
      return back;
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
      expect([back.status, back.to]).toEqual([303, '/?github=new']);
      const { user } = (await one('GET', '/api/me')).data;
      expect(user).toMatchObject({ name: `${unique}-cat`, password: false, github: `${unique}-cat` });
      const token = asked.find((a) => a.url.includes('access_token'))!;
      const sent = new URLSearchParams(String(token.init.body));
      expect(sent.get('code_verifier')!.length).toBeGreaterThanOrEqual(43);

      // The same person with a new name on GitHub.
      const two = browser();
      expect((await go(two, `${num}/${unique}-dog`)).to).toBe('/?github=ok');
      expect((await two('GET', '/api/me')).data.user).toMatchObject({ name: `${unique}-cat`, sessions: 2 });
    });

    test('a name that is taken opens nobody else’s account', async () => {
      const name = `${unique}-own`;
      await browser()('POST', '/api/register', { name, password: 'long enough', marks: { cabinet: mark({ solved: true }) } });
      const stranger = browser();
      expect((await go(stranger, `${num + 1}/${name}`)).to).toBe('/?github=new');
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
    /** Hacks and drives the shift of a day, each time a little later. */
    let late = 0;
    const work = (day: number) => {
      const g = new Game(shiftOf(day), shiftOf(day).site!);
      for (const code of g.mission.hints.flatMap((x) => x.en.split(CODE).filter((c, i) => i % 2 && RUNNABLE.test(c)))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
      for (let i = 0; i < 400 + late; i++) g.world.step(1 / 30);
      late++;
      for (let i = 0; i < 9 && drive(g, 7).state !== 'arrived'; i++) for (let k = 0; k < 150; k++) g.world.step(1 / 30);
      expect(g.world.run.state).toBe('arrived');
      return g.trace.list;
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
      // By default it is shown.
      await go('POST', '/api/listed', { on: false });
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
      await earlier(day, a.id, leastSeconds(shiftOf(day), shiftOf(day).site!) - 3);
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
      // The work of somebody else is not one's own.
      expect((await b.go('POST', '/api/daily/finish', { day, hints: 0, trace })).data.error).toBe('copied');
      const second = (await b.go('POST', '/api/daily/finish', { day, hints: 0, trace: work(day) })).data;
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

    test('the mission of the week: a list by the time since Monday, awards, and no mix-up with the shifts', async () => {
      await restart();
      const week = thisWeek();
      const mission = weeklyOf(week);
      /** Another wait, another run: a copy of somebody else's is refused. */
      const win = (from: number) => {
        for (let wait = from; wait < from + 60; wait += 3) {
          const g = new Game(mission, mission.site!);
          for (const code of mission.hints.flatMap((x) => x.en.split(CODE).filter((c, i) => i % 2 && RUNNABLE.test(c)))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
          for (let i = 0; i < wait * 30; i++) g.world.step(1 / 30);
          if (drive(g, 7).state === 'arrived') return g.trace.list;
        }
        throw new Error(`nobody gets through week ${week}`);
      };
      const before = (await browser()('GET', '/api/weekly')).data;
      expect(before).toMatchObject({ week, me: null });
      const a = await join('w1');
      const b = await join('w2');
      const deed = (p: typeof a, d: object) => p.go('POST', '/api/deed', { deed: { id: weekId(week), ...d } });
      expect((await deed(a, { do: 'drive', trace: [] })).data.error).toBe('trace');
      expect((await a.go('GET', '/api/weekly')).data).toMatchObject({ total: before.total, me: { place: null } });
      expect((await deed(a, { do: 'hint', i: 0 })).status).toBe(200);
      const trace = win(0);
      const won = await deed(a, { do: 'drive', trace });
      expect(won.data.fresh).toContain('star');
      expect(won.data.fresh).not.toContain('pure');
      expect((await deed(b, { do: 'drive', trace })).data.error).toBe('copied');
      const second = await deed(b, { do: 'drive', trace: win(61) });
      expect(second.data.fresh).toEqual(expect.arrayContaining(['star', 'pure']));
      const now = (await b.go('GET', '/api/weekly')).data;
      expect(now.total).toBe(before.total + 2);
      expect(now.top.find((r: { me: boolean }) => r.me)).toMatchObject({ name: null, hints: 0 });
      expect((await a.go('GET', '/api/weekly')).data.top.find((r: { me: boolean }) => r.me).hints).toBe(1);
      expect(JSON.stringify(now)).not.toContain('userId');
      // A second run changes nothing, and a week is not a shift.
      const { seconds } = now.top.find((r: { me: boolean }) => r.me);
      await store.endWeek(week, b.id, seconds + 50, 3);
      expect((await b.go('GET', '/api/weekly')).data.top.find((r: { me: boolean }) => r.me)).toMatchObject({ seconds, hints: 0 });
      expect(await store.daysOf(b.id)).toEqual([]);
      expect(await store.career(b.id)).toMatchObject({ days: [], sprint: null, weeks: 1, pure: 1 });
      expect((await browser()('POST', '/api/step', { id: weekId(week), what: 'open' })).status).toBe(200);
      expect((await store.funnel(today())).weekly!.open).toBeGreaterThan(0);
      for (const p of [a, b]) await p.go('POST', '/api/delete', { password: 'long enough' });
      expect((await browser()('GET', '/api/weekly')).data.total).toBe(before.total);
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
      const save = (p: { id: string }, proofs: object) => store.prove(p.id, (now) => ({ ...now, ...(proofs as Proofs) }));
      const own = async (p: { go: ReturnType<typeof browser> }) => (await p.go('GET', '/api/rating')).data;
      const [a, b, c] = [await join('r1'), await join('r2'), await join('r3')];
      expect((await own(a)).me).toEqual({ place: null, lamps: 0 });
      // What a browser says about itself counts for nothing.
      expect((await a.go('PUT', '/api/marks', { marks: full(all) })).status).toBe(200);
      expect((await own(a)).me.lamps).toBe(0);
      // Neither do shifts of the day and made-up missions.
      await save(c, { [dayId(day)]: mark({ solved: true }), nonsense: mark({ solved: true }) });
      expect((await own(c)).me.lamps).toBe(0);

      await save(a, full(all - 1));
      await save(b, full(all));
      await save(c, full(all - 1));
      const places = async () => [(await own(a)).me.place, (await own(b)).me.place, (await own(c)).me.place];
      expect(await places()).toEqual([2, 1, 3]);
      expect((await own(b)).me.lamps).toBe(count(all));
      // Proving the same again does not cost the place.
      await save(a, full(all - 1));
      await save(a, full(1));
      expect(await places()).toEqual([2, 1, 3]);
      await save(c, full(all));
      expect(await places()).toEqual([3, 1, 2]);

      const guest = async () => (await browser()('GET', '/api/rating')).data;
      expect(await guest()).toMatchObject({ me: null });
      expect((await guest()).top[0]).toEqual({ name: null, handle: null, lamps: count(all), me: false });
      await b.go('POST', '/api/listed', { on: true });
      expect((await guest()).top[0].name).toBe(b.name);
      expect((await own(b)).top[0].me).toBe(true);

      // Twenty and nobody else.
      const crowd = await Promise.all(Array.from({ length: 20 }, (_, i) => store.create(`${unique}_c${i}`, `${unique}_c${i}`.toLowerCase(), '', '', {}, agreed)));
      for (const u of crowd) await save(u!, full(all - 1));
      const d = await join('r4');
      await save(d, full(1));
      const far = await own(d);
      expect(far.top).toHaveLength(20);
      expect(far.top.some((r: { me: boolean }) => r.me)).toBe(false);
      expect(far.me.place).toBeGreaterThan(20);
      expect(JSON.stringify(far)).not.toContain('userId');
      for (const u of crowd) await store.remove(u!.id);
      for (const p of [a, b, c, d]) await p.go('POST', '/api/delete', { password: 'long enough' });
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

  describe('what the server has seen itself', () => {
    const join = async (tag: string, accept: object = YES) => {
      const go = browser();
      const name = `${unique}-${tag}`;
      const made = await go('POST', '/api/register', { name, password: 'long enough', accept });
      return { go, name, made, handle: made.data.user?.handle as string, id: (await store.byKey(name.toLowerCase()))?.id ?? '' };
    };
    const leave = async (...all: { go: ReturnType<typeof browser> }[]) => {
      for (const p of all) await p.go('POST', '/api/delete', { password: 'long enough' });
    };
    /** An honest run through a mission. `late` makes it different from others. */
    const win = (m = byId('cabinet'), hack: (g: Game) => void = solutions[m.id], late = 0) => {
      const g = m.level ? new Game(m, m.site!) : play(m);
      hack(g);
      for (let i = 0; i < 300 + late; i++) g.world.step(1 / 30);
      for (let i = 0; i < 12 && drive(g, 7).state !== 'arrived'; i++) for (let k = 0; k < 170; k++) g.world.step(1 / 30);
      expect(g.world.run.state).toBe('arrived');
      return g.trace.list;
    };
    const RIGHT = byId('cabinet').fix!.options.findIndex((o) => o.ok);

    test('both documents are needed, and being named is a choice of its own', async () => {
      await restart();
      for (const accept of [undefined, {}, { terms: true }, { data: true }, { terms: 'yes', data: true }, 'all']) expect((await browser()('POST', '/api/register', { name: `${unique}-no`, password: 'long enough', accept: accept ?? null })).data.error).toBe('consent');
      const [a, b] = [await join('c1'), await join('c2', YES)];
      expect([a.made.data.user.listed, b.made.data.user.listed]).toEqual([true, true]);
      expect(a.made.data.user.asks).toBe(false);
      expect((await a.go('POST', '/api/rename', { name: 'хуй-77' })).data.error).toBe('rude');
      if (store instanceof PgStore) {
        const { rows } = await store['query']('SELECT what, version, given FROM agreements WHERE user_id = $1 ORDER BY what', [b.id]);
        expect(rows).toEqual(['data', 'terms'].map((what) => ({ what, version: TERMS, given: true })));
      }
      await leave(a, b);
    });

    test('a player from before the documents is asked, and until then nothing new is stored', async () => {
      await restart();
      const a = await join('c3');
      await store.accept(a.id, { terms: '2020-01-01', listed: true });
      expect((await a.go('GET', '/api/me')).data.user.asks).toBe(true);
      for (const [method, path] of [['PUT', 'marks'], ['POST', 'deed'], ['POST', 'daily/start'], ['POST', 'level'], ['POST', 'rename'], ['POST', 'listed']]) expect((await a.go(method, `/api/${path}`, { on: true })).data.error, path).toBe('consent');
      // Leaving, taking the name away and accepting are always possible.
      expect((await a.go('POST', '/api/listed', { on: false })).status).toBe(200);
      expect((await a.go('POST', '/api/accept', { accept: { terms: true } })).data.error).toBe('consent');
      expect((await a.go('POST', '/api/accept', { accept: YES })).data.user).toMatchObject({ asks: false, listed: false });
      await leave(a);
    });

    test('lamps are given for deeds, never for words', async () => {
      await restart();
      const [a, b] = [await join('e1'), await join('e2')];
      const deed = (p: typeof a, d: object) => p.go('POST', '/api/deed', { deed: d });
      const lampsNow = async (p: typeof a) => (await p.go('GET', '/api/rating')).data.me.lamps;
      expect((await browser()('POST', '/api/deed', { deed: {} })).status).toBe(401);
      await a.go('PUT', '/api/marks', { marks: { cabinet: mark({ solved: true, fixed: true, alone: true }) } });
      expect(await lampsNow(a)).toBe(0);
      for (const d of [null, { do: 'win', id: 'cabinet' }, { do: 'drive', id: 'nowhere', trace: [] }]) expect((await deed(a, d as object)).data.error).toBe('deed');
      const trace = win();
      // An answer before the car is home, and runs that did not happen.
      await deed(a, { do: 'answer', id: 'cabinet', i: RIGHT });
      for (const bad of [[], trace.slice(0, 3), trace.filter((e) => e[1] !== 'use'), win(byId('neighbour'))]) expect((await deed(a, { do: 'drive', id: 'cabinet', trace: bad })).data.error).toBe('trace');
      expect(await lampsNow(a)).toBe(0);

      const first = await deed(a, { do: 'drive', id: 'cabinet', trace });
      expect(first.data.proofs.cabinet).toMatchObject({ solved: true, alone: true, fixed: false, tools: ['light'] });
      expect(first.data.fresh).toEqual(['first']);
      await deed(a, { do: 'answer', id: 'cabinet', i: RIGHT });
      expect(await lampsNow(a)).toBe(3);
      // The same run does not count for somebody else, a run of one's own does.
      expect((await deed(b, { do: 'drive', id: 'cabinet', trace })).data.error).toBe('copied');
      await deed(b, { do: 'hint', id: 'cabinet', i: 0 });
      await deed(b, { do: 'drive', id: 'cabinet', trace: win(byId('cabinet'), solutions.cabinet, 31) });
      await deed(b, { do: 'answer', id: 'cabinet', i: (RIGHT + 1) % 3 });
      await deed(b, { do: 'answer', id: 'cabinet', i: RIGHT });
      // Home and not noticed, but with a hint. The answers about the hole have no lamp.
      expect(await lampsNow(b)).toBe(2);

      const { lines, patch } = caseRows(byId('loud'));
      await deed(b, { do: 'night', id: 'loud', patch });
      expect(await lampsNow(b)).toBe(2);
      await deed(b, { do: 'lines', id: 'loud', lines });
      await deed(b, { do: 'night', id: 'loud', patch });
      expect(await lampsNow(b)).toBe(5);
      await leave(a, b);
    });

    test('a page of one’s own: only with consent, at an address that can be changed', async () => {
      await restart();
      const a = await join('p1', YES);
      const home = (id: string, peak: number) => settle(byId(id), undefined, { do: 'drive', id, trace: [] }, { drive: { won: true, used: ['light'], peak, t: 40 } });
      await store.prove(a.id, () => ({ cabinet: home('cabinet', 9), neighbour: home('neighbour', 60) }));
      const page = async (id: string, by = browser()) => by('GET', `/api/player?id=${encodeURIComponent(id)}`);
      const seen = (await page(a.handle)).data;
      expect(seen).toMatchObject({ name: a.name, me: false, lamps: { cabinet: [true, true, true], neighbour: [true, false, true] }, levels: [] });
      expect(Object.keys(seen).sort()).toEqual(['awards', 'car', 'lamps', 'levels', 'me', 'name', 'shifts', 'since', 'weeks']);
      expect(a.handle).toMatch(/^[a-z0-9]{12}$/);
      for (const id of ['', a.id, a.name, '../me', "x' OR 1=1", 'a'.repeat(12), a.handle.toUpperCase()]) expect((await page(id)).data).toEqual({ error: 'gone' });
      const { handle } = (await a.go('POST', '/api/handle', {})).data.user;
      expect((await page(a.handle)).status).toBe(404);
      expect((await page(handle)).status).toBe(200);
      await a.go('POST', '/api/listed', { on: false });
      expect((await page(handle)).data).toEqual({ error: 'gone' });
      expect((await page(handle, a.go)).data.me).toBe(true);
      await leave(a);
    });

    test('missions of players: driven by the author, checked, and on the list only after a human', async () => {
      await restart();
      const [a, b, c, d] = [await join('m1', YES), await join('m2'), await join('m3'), await join('m4')];
      const hack = (g: Game) => {
        for (const code of g.mission.hints.flatMap((x) => x.en.split(CODE).filter((_, i) => i % 2 && RUNNABLE.test(_)))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
      };
      const trace = win(missionOf(sample, 'draft'), hack);
      const make = (level: object, t: unknown = trace) => a.go('POST', '/api/level', { level, trace: t });
      expect((await make({ ...sample, title: 'Заходи на casino.ru' })).data.error).toBe('level-title-link');
      expect((await make({ ...sample, route: ['W0'] })).data.error).toBe('level-route');
      for (const bad of [[], null, trace.filter((e) => e[1] !== 'use')]) expect((await make(sample, bad)).data.error).toBe('trace');
      // The run was made on another mission.
      expect((await make({ ...sample, hole: 'login' })).data.error).toBe('trace');
      const made = (await make(sample)).data;
      expect(made).toMatchObject({ state: 'link', author: a.name, mine: true, wins: 0, level: sample });

      const look = async (p: ReturnType<typeof browser>) => (await p('GET', `/api/level?id=${made.slug}`)).data;
      expect((await look(browser())).state).toBeUndefined();
      const list = async (p = browser()) => (await p('GET', '/api/levels')).data;
      expect((await list()).open.some((l: { slug: string }) => l.slug === made.slug)).toBe(false);

      const guest = (p: typeof a, t: unknown) => p.go('POST', '/api/level/win', { id: made.slug, trace: t });
      expect((await guest(b, trace)).data.error).toBe('copied');
      expect((await guest(b, win(missionOf(sample, made.slug), hack, 41))).status).toBe(200);
      expect((await guest(a, trace)).status).toBe(200);
      expect((await look(a.go)).wins).toBe(1);

      // Only somebody who has got through says anything about it, and never the author.
      const vote = (p: typeof a, liked: unknown, hard?: unknown) => p.go('POST', '/api/level/vote', { id: made.slug, liked, hard });
      expect((await look(b.go)).vote).toEqual({ liked: false, hard: null });
      expect((await look(c.go)).vote).toBeNull();
      for (const p of [a, c]) expect((await vote(p, true, 1)).data.error).toBe('first');
      expect((await browser()('POST', '/api/level/vote', { id: made.slug, liked: true })).status).toBe(401);
      for (const [liked, hard] of [['yes', 1], [true, 4], [true, 0], [true, '1'], [undefined, 1], [true, 1.5]]) expect((await vote(b, liked, hard)).data.error).toBe('vote');
      expect((await vote(b, true, 1)).data).toMatchObject({ likes: 1, hard: null, vote: { liked: true, hard: 1 } });
      // Three have to say how hard it is before anybody sees it, and a change of mind is no second vote.
      for (const p of [c, d]) {
        await store.addWin(made.slug, (await store.byHandle(p.handle))!.id);
        await vote(p, false, 3);
      }
      expect((await vote(b, true, 3)).data).toMatchObject({ likes: 1, hard: 3, wins: 3 });
      expect((await vote(b, false, null)).data).toMatchObject({ likes: 0, hard: null });
      await vote(b, true, 2);

      // Nobody but the author and the admin decides anything.
      for (const path of ['ask', 'remove']) expect((await b.go('POST', `/api/level/${path}`, { id: made.slug, on: true })).status).toBe(404);
      expect((await a.go('POST', '/api/level/ask', { id: made.slug, on: true })).data.state).toBe('asked');
      expect((await list()).open.some((l: { slug: string }) => l.slug === made.slug)).toBe(false);
      expect((await store.levels('waiting')).map((l) => l.slug)).toContain(made.slug);

      // Three complaints of three people take it down, and the admin can put it up again.
      const complain = (p: typeof a, why = 'rude') => p.go('POST', '/api/level/report', { id: made.slug, why });
      expect((await complain(a)).data.error).toBe('own');
      expect((await complain(b, 'x')).data.error).toBe('why');
      for (let i = 0; i < 3; i++) await complain(b);
      await complain(c);
      expect((await look(browser())).error).toBeUndefined();
      await complain(d);
      expect((await look(browser())).error).toBe('gone');
      expect((await look(a.go)).state).toBe('hidden');
      expect((await a.go('POST', '/api/level/ask', { id: made.slug, on: true })).data.error).toBe('hidden');
      await store.setLevelState(made.slug, 'open');
      const row = (await list()).open.find((l: { slug: string }) => l.slug === made.slug);
      expect(row).toMatchObject({ author: a.name, handle: a.handle, mine: false, likes: 1, week: false, won: false });
      const of = async (p: typeof b.go) => (await list(p)).open.find((l: { slug: string }) => l.slug === made.slug);
      expect((await of(b.go)).won).toBe(true);
      await store.pick(made.slug);
      expect((await of(browser())).week).toBe(true);
      await store.setLevelState(made.slug, 'link');
      expect((await look(browser())).week).toBe(false);
      await store.setLevelState(made.slug, 'open');
      await store.pick(null);
      expect((await of(browser())).week).toBe(false);

      // A link to it shows what it is, and a link to nothing shows the game.
      const html = async (path: string) => (await fetch(base + path)).text();
      const card = await html(`/m/${made.slug}`);
      expect(card).toContain(`property="og:title" content="${sample.title} · Greenjack"`);
      expect(card).toContain(`/og/${sample.town}.jpg`);
      expect(card).toContain(a.name);
      expect(await html(`/p/${a.handle}`)).toContain(`content="${a.name} · Greenjack"`);
      const known = await html('/go/neighbour');
      expect(known).toContain(`content="${byId('neighbour').title.en.replace(/'/g, '&#39;')} · Greenjack"`);
      expect(known).toContain('/og/veresk.jpg');
      expect(known).toContain('/go/neighbour');
      const wrong = await fetch(`${base}/go/nowhere`, { headers: { accept: 'text/html' }, redirect: 'manual' });
      expect([wrong.status, wrong.headers.get('location')]).toEqual([302, '/']);
      await a.go('POST', '/api/listed', { on: false });
      for (const path of [`/p/${a.handle}`, `/m/${made.slug}`]) expect(await html(path)).not.toContain(a.name);
      await a.go('POST', '/api/listed', { on: true });
      await store.setLevelState(made.slug, 'hidden');
      for (const path of [`/m/${made.slug}`, '/m/abcdefghijkl', '/p/abcdefghijkl']) expect(await html(path), path).toContain('og:title" content="Greenjack"');
      await store.setLevelState(made.slug, 'open');
      expect(JSON.stringify(row)).not.toContain('userId');
      // The author goes, and the mission with them.
      await leave(a);
      expect((await look(browser())).error).toBe('gone');
      await leave(b, c, d);
    });
  });

  describe('letters and steps', () => {
    const write = (body: object, go = browser()) => go('POST', '/api/letter', { kind: 'stuck', text: 'The light never changes.', ...body });

    test('a letter needs a kind and a text, and a tick for a contact', async () => {
      await restart();
      for (const [bad, error] of [
        [{ kind: 'x' }, 'kind'], [{ kind: undefined }, 'kind'], [{ kind: 'constructor' }, 'kind'],
        [{ text: 'short' }, 'text'], [{ text: '           ' }, 'text'], [{ text: { a: 1 } }, 'text'],
        [{ contact: 'me@example.com' }, 'consent'], [{ contact: 'me@example.com', agree: 'yes' }, 'consent'], [{ about: '<b>' }, 'about'],
      ] as const) expect((await write(bad)).data, JSON.stringify(bad)).toEqual({ error });
      const mark = `<img src=x> ${unique}\u0000\u202e`;
      const sent = { about: 'cabinet', contact: 'me@example.com', agree: true, device: 'Firefox', commands: [...Array(30)].map((_, i) => `curl ${i}`) };
      expect((await write({ ...sent, text: `Help me, ${mark}` })).status).toBe(200);
      const mine = (await store.letters()).filter((l) => l.text.includes(unique));
      expect(mine).toEqual([expect.objectContaining({ kind: 'stuck', text: `Help me, <img src=x> ${unique}`, contact: 'me@example.com', about: 'cabinet', name: null, done: false })]);
      expect(mine[0].commands).toEqual([...Array(10)].map((_, i) => `curl ${i + 20}`));
      expect(await store.setLetter(mine[0].id, true)).toBe(true);
      expect((await store.letters()).find((l) => l.id === mine[0].id)!.done).toBe(true);
      expect(await store.removeLetter(mine[0].id)).toBe(true);
      expect(await store.removeLetter(mine[0].id)).toBe(false);
    });

    test('a letter of a player goes with the account, and nobody can flood', async () => {
      await restart();
      const go = browser();
      const name = `pen_${unique}`;
      await go('POST', '/api/register', { name, password: 'a good long password' });
      await write({}, go);
      const mine = async () => (await store.letters()).filter((l) => l.name === name).length;
      expect(await mine()).toBe(1);
      const all = (await store.letters()).length;
      await store.remove((await store.byKey(name))!.id);
      expect((await store.letters()).length).toBe(all - 1);
      for (let i = 0; i < 4; i++) expect((await write({})).status).toBe(200);
      expect((await write({})).status).toBe(429);
    });

    test('steps are numbers and nothing else', async () => {
      await restart();
      const step = (id: unknown, what: unknown) => browser()('POST', '/api/step', { id, what });
      const now = async () => (await store.funnel(today())).badge ?? {};
      const was = await now();
      for (const what of ['open', 'try', 'try']) expect((await step('badge', what)).status).toBe(200);
      for (const [id, what] of [['nowhere', 'open'], ['badge', 'x'], ['__proto__', 'open'], [1, 'open'], ['day-00001', 'open'], ['badge', null]]) expect((await step(id, what)).data).toEqual({ error: 'step' });
      expect(await now()).toEqual({ ...was, open: (was.open ?? 0) + 1, try: (was.try ?? 0) + 2 });
      expect((await step(dayId(today()), 'open')).status).toBe(200);
      expect((await store.funnel(today())).daily!.open).toBeGreaterThan(0);
      expect(await store.funnel(today() + 1)).toEqual({});
    });
  });

  describe('the admin', () => {
    const number = `77${Date.now()}`;
    const PASS = 'a password of the boss';
    const sign = async (name: string) => {
      const go = browser();
      const { user } = (await go('POST', '/api/register', { name, password: PASS })).data;
      return { go, name, id: (await store.byKey(name.toLowerCase()))!.id, handle: user.handle as string };
    };
    const nowhere = { status: 404, data: { error: 'page' } };
    const paths = ['/admin', '/admin/panel.js', '/admin/panel.css'];
    const from = () => ({ origin: base });

    test('only one account can be it, and only with both the name and the number', async () => {
      await restart();
      const name = `boss_${unique}`;
      const key = name.toLowerCase();
      const [thief, boss] = [await sign(`thief_${unique}`), await sign(name)];
      // The name alone, the number alone: nothing.
      await store.appoint(key, number);
      await store.link(thief.id, { id: number, login: 'x' });
      await store.appoint(key, number);
      expect([(await store.byId(boss.id))!.admin, (await store.byId(thief.id))!.admin]).toEqual([false, false]);
      await store.link(thief.id, null);
      await store.link(boss.id, { id: number, login: 'x' });
      await store.appoint(key, number);
      expect((await store.byId(boss.id))!.admin).toBe(true);
      // There is no second one, whatever happens to the name afterwards.
      await boss.go('POST', '/api/rename', { name: `away_${unique}` });
      await store.link(boss.id, null);
      await thief.go('POST', '/api/rename', { name });
      await store.link(thief.id, { id: number, login: 'x' });
      await store.appoint(key, number);
      expect([(await store.byId(boss.id))!.admin, (await store.byId(thief.id))!.admin]).toEqual([true, false]);
      // Nor does a request make one.
      for (const [path, body] of [['rename', { name: `t2_${unique}`, admin: true }], ['accept', { accept: { ...YES, admin: true }, admin: true }], ['listed', { on: true, admin: true }]] as const) await thief.go('POST', `/api/${path}`, body);
      await browser()('POST', '/api/register', { name: `t3_${unique}`, password: PASS, admin: true, user: { admin: true } });
      expect((await store.byId(thief.id))!.admin).toBe(false);
      expect((await store.byKey(`t3_${unique}`))!.admin).toBe(false);
      expect((await boss.go('GET', '/api/me')).data.user.admin).toBe('/admin');
      expect((await thief.go('GET', '/api/me')).data.user.admin).toBeUndefined();

      // For everybody else the panel does not exist, down to the last byte of the answer.
      for (const go of [browser(), thief.go]) {
        for (const path of paths) expect(await go('GET', path), path).toMatchObject(nowhere);
        expect(await go('GET', '/no-such-page')).toMatchObject(nowhere);
        const none = await go('POST', '/no-such-page', {}, from());
        for (const path of ['open', 'do', 'close']) {
          const { status, data, set } = await go('POST', `/admin/${path}`, { password: PASS, act: 'players' }, from());
          expect({ status, data, set }, path).toEqual({ status: none.status, data: none.data, set: null });
        }
      }
      for (const path of ['level/judge', 'admin', 'admin/do', 'players', 'journal']) expect((await boss.go('POST', `/api/${path}`, {})).data).toEqual({ error: 'route' });

      // Even the admin finds nothing there before the password.
      const typed = { accept: 'text/html,*/*' };
      const closed = async (go = boss.go) => {
        const none = await go('GET', '/no-such-page', undefined, typed);
        expect(none).toMatchObject({ status: 302, to: '/' });
        for (const path of paths) {
          expect(await go('GET', path), path).toMatchObject(nowhere);
          expect(await go('GET', path, undefined, typed), path).toEqual(none);
        }
        const post = await go('POST', '/no-such-page', {}, from());
        for (const path of ['do', 'close']) expect(await go('POST', `/admin/${path}`, { act: 'players' }, from()), path).toEqual(post);
      };
      for (const go of [browser(), thief.go, boss.go]) await closed(go);
      const act = (act: string, rest = {}, headers: Record<string, string> = from()) => boss.go('POST', '/admin/do', { act, ...rest }, headers);
      expect((await boss.go('POST', '/admin/open', { password: 'guess' }, from())).data).toEqual({ error: 'wrong' });
      await closed();
      const opened = await boss.go('POST', '/admin/open', { password: PASS }, from());
      expect(opened.status).toBe(200);
      expect(opened.set).toMatch(/HttpOnly; SameSite=Strict/);
      expect((await boss.go('GET', '/admin')).data).toBe('the panel');
      const list = (await act('players', { find: `T2_${unique}` })).data.players;
      expect(list).toEqual([expect.objectContaining({ id: thief.id, admin: false, lamps: 0 })]);
      expect(JSON.stringify(list)).not.toMatch(/pass|recovery|scrypt/);
      expect((await act('overview')).data.players).toBeGreaterThan(1);

      // Letters and steps are read here and nowhere else.
      await browser()('POST', '/api/letter', { kind: 'idea', text: `More bridges, please ${unique}` });
      const letter = (await act('letters')).data.letters.find((l: { text: string }) => l.text.endsWith(unique));
      expect(letter).toMatchObject({ kind: 'idea', name: null, done: false });
      for (const bad of [{ id: "1' OR 1=1", what: 'delete' }, { id: letter.id, what: 'x' }, { id: '999999999', what: 'done', on: true }]) expect((await act('letter', bad)).data).toEqual({ error: 'refused' });
      expect((await act('letter', { id: letter.id, what: 'done', on: true })).status).toBe(200);
      expect((await act('letter', { id: letter.id, what: 'delete' })).status).toBe(200);
      for (const days of [0, 7, -1, 'x', 1e9]) expect((await act('funnel', { days })).data.funnel).toBeTypeOf('object');
      expect((await act('pick', { slug: 'abcdefghijkl', on: true })).data).toEqual({ error: 'refused' });

      // Not from a foreign page, nor from one that does not say.
      const none = await browser()('POST', '/no-such-page', {});
      for (const headers of [{}, { origin: 'https://evil.example' }, { origin: base, 'sec-fetch-site': 'cross-site' }, { origin: 'null' }]) expect(await act('players', {}, headers as Record<string, string>)).toMatchObject({ status: none.status, data: none.data });
      for (const bad of ['constructor', '__proto__', 'toString', '', 7]) expect((await act(bad as string)).status).toBe(400);
      for (const id of ["1' OR 1=1", '-1', '999999999999', null, {}]) expect((await act('player', { id, what: 'block', on: true })).data).toEqual({ error: 'refused' });
      // Not even by mistake against oneself.
      for (const what of ['block', 'reset', 'mute', 'delete']) expect((await act('player', { id: boss.id, what, on: true, name: `away_${unique}` })).data).toEqual({ error: 'refused' });

      // Blocked: out at once, no way back in, nowhere to be seen.
      const page = () => browser()('GET', `/api/player?id=${thief.handle}`);
      expect((await page()).status).toBe(200);
      expect((await act('player', { id: thief.id, what: 'mute', on: true })).status).toBe(200);
      expect((await page()).status).toBe(404);
      expect((await thief.go('POST', '/api/listed', { on: true })).data.error).toBe('muted');
      await act('player', { id: thief.id, what: 'mute', on: false });
      await act('player', { id: thief.id, what: 'block', on: true });
      expect((await thief.go('GET', '/api/me')).data.user).toBeNull();
      expect((await page()).status).toBe(404);
      const login = () => thief.go('POST', '/api/login', { name: `t2_${unique}`, password: PASS });
      expect((await login()).data.error).toBe('blocked');
      expect((await thief.go('GET', '/api/me')).data.user).toBeNull();
      await act('player', { id: thief.id, what: 'block', on: false });
      expect((await login()).status).toBe(200);
      expect((await act('player', { id: thief.id, what: 'reset' })).status).toBe(200);
      expect((await act('player', { id: thief.id, what: 'delete', name: 'x' })).status).toBe(400);
      expect((await act('player', { id: thief.id, what: 'delete', name: `t2_${unique}` })).status).toBe(200);
      expect(await store.byId(thief.id)).toBeNull();
      const notes = (await act('journal')).data.journal.map((n: { what: string }) => n.what);
      for (const what of ['wrong password', 'panel opened', 'player block on', 'player delete']) expect(notes).toContain(what);

      // The key belongs to this session alone: taken elsewhere, or after signing out, it opens nothing.
      const other = browser();
      const again = await other('POST', '/api/login', { name: `away_${unique}`, password: PASS });
      const key2 = /^admin=([^;]*)/.exec(opened.set!)![1];
      await closed(other);
      // Both are the admin's: the session of one browser and the key of another.
      const mixed = { ...from(), cookie: `${/^session=[^;]*/.exec(again.set!)![0]}; admin=${key2}` };
      expect((await other('GET', '/api/me', undefined, mixed)).data.user.admin).toBe('/admin');
      expect((await other('GET', '/admin', undefined, mixed)).status).toBe(404);
      expect((await other('POST', '/admin/do', { act: 'players' }, mixed)).status).toBe(none.status);
      expect((await fetch(`${base}/admin/do`, { method: 'POST', headers: { ...from(), 'content-type': 'application/json', cookie: `admin=${key2}` }, body: '{"act":"players"}' })).status).toBe(none.status);
      expect((await act('players')).status).toBe(200);
      await boss.go('POST', '/admin/close', {}, from());
      await closed();

      // Guessing the password runs into a wall.
      const tries = [];
      for (let i = 0; i < 6; i++) tries.push((await boss.go('POST', '/admin/open', { password: `guess ${i}` }, from())).status);
      expect(tries).toEqual([403, 403, 403, 403, 403, 429]);
      expect((await boss.go('POST', '/admin/open', { password: PASS }, from())).status).toBe(429);
      await store.remove(boss.id);
    });
  });

  test('strange names are nobody, not an error', async () => {
    for (const name of ['ab\u0000cd', "x' OR 1=1 --", { $ne: 1 }, null, 'x'.repeat(5000), '__proto__'])
      expect((await browser()('POST', '/api/login', { name, password: 'long-enough-1' })).status).toBe(401);
  });

  test('old sessions give way to new ones', async () => {
    const user = (await store.create('many', `many-${unique}`, 'x', 'y', {}, agreed))!;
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
    body: JSON.stringify({ name: 'secure', password: 'long enough', accept: YES }),
  });
  expect(res.headers.get('set-cookie')).toMatch(/^__Host-session=.*; Secure$/);
  expect(res.headers.get('strict-transport-security')).toBeTruthy();
  expect(res.headers.get('content-security-policy')).toContain("script-src 'self'");
  expect(await (await fetch(`${base}/healthz`)).json()).toEqual({ ok: true });
  app.close();
});
