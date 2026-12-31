import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createApp, household } from '../server/app';
import { Limit } from '../server/limits';
import { isObvious } from '../server/passwords';
import { MAX_SESSIONS, MemoryStore, PgStore, secured, type Store } from '../server/store';
import { missions } from '../src/cities';
import { clean, merge, rankOf, type Mark } from '../src/marks';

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
    let cookie = '';
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      const res = await fetch(base + path, {
        method,
        headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, set, data: await res.json() };
    };
  }
  /** Limits live in the server, so a fresh one starts with none used. */
  async function restart() {
    app.close();
    app = createApp({ store, production: false });
    await new Promise<void>((ok) => app.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  }

  beforeAll(restart);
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
