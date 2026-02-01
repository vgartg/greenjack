import { createHash, createHmac } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { crc16, fromHex, toHex } from '../src/net/crc';
import { makeReq, parseForm } from '../src/net/http';
import { b64url, decodeJwt, hs256, signJwt } from '../src/net/jwt';
import { sha256 } from '../src/net/sha256';
import { query, SqlError, type Db } from '../src/net/sql';
import { words } from '../src/shell/words';

test('sha256 agrees with node', () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) {
    const data = new Uint8Array(n).fill(97);
    expect(Buffer.from(sha256(data)).toString('hex')).toBe(createHash('sha256').update(data).digest('hex'));
  }
});

test('hs256 agrees with node, long keys included', () => {
  for (const key of ['k', 'x'.repeat(100)]) {
    expect(hs256('a.b', key)).toBe(createHmac('sha256', key).update('a.b').digest('base64url'));
  }
});

test('jwt round trip keeps non-latin text', () => {
  const token = decodeJwt(signJwt({ alg: 'HS256' }, { name: 'Вереск' }, 'k'));
  expect(token?.payload).toEqual({ name: 'Вереск' });
  expect(signJwt({ alg: 'none' }, {}).endsWith('.')).toBe(true);
  expect(decodeJwt('nope')).toBeNull();
  expect(b64url('>>>???')).toBe('Pj4-Pz8_');
});

test('crc16 check value', () => {
  expect(crc16([...'123456789'].map((c) => c.charCodeAt(0)))).toBe(0x29b1);
  expect(fromHex('a5 0C,ff')).toEqual([0xa5, 0x0c, 0xff]);
  expect(fromHex('a5 0')).toBeNull();
  expect(toHex([1, 255])).toBe('01 ff');
});

test('url is taken literally', () => {
  const req = makeReq('get', 'http://a.test/files/../x?name=../y&b=1%262');
  expect(req.path).toBe('/files/../x');
  expect(req.query).toEqual({ name: '../y', b: '1&2' });
  expect(parseForm('a=1+2&b')).toEqual({ a: '1 2', b: '' });
});

test('shell words', () => {
  const vars = { T: 'tok' };
  expect(words(`curl -H "A: $T" -d '{"a": "$T"}' x\\ y`, vars)).toEqual(['curl', '-H', 'A: tok', '-d', '{"a": "$T"}', 'x y']);
  expect(words('"" \'\'', vars)).toEqual(['', '']);
  expect(() => words("it's", vars)).toThrow();
});

describe('sql', () => {
  const db: Db = {
    users: [
      { id: 1, name: 'ann', role: 'viewer' },
      { id: 2, name: "o'neil", role: 'operator' },
    ],
  };
  const names = (sql: string) => query(db, sql).map((r) => r.name);

  test('where', () => {
    expect(names("SELECT name FROM users WHERE name = 'o''neil'")).toEqual(["o'neil"]);
    expect(names("SELECT name FROM users WHERE id > 1 OR name LIKE 'a%'")).toEqual(['ann', "o'neil"]);
    expect(names("SELECT name FROM users WHERE NOT (id = 1 AND role = 'viewer')")).toEqual(["o'neil"]);
    // AND binds tighter than OR.
    expect(names("SELECT name FROM users WHERE id = 1 OR id = 2 AND name = 'x'")).toEqual(['ann']);
  });
  test('union, limit, comments', () => {
    expect(names("SELECT name FROM users UNION SELECT 'z' -- ' tail")).toEqual(['ann', "o'neil", 'z']);
    expect(query(db, 'SELECT * FROM users LIMIT 1')).toEqual([db.users[0]]);
  });
  test('errors', () => {
    for (const bad of [
      "SELECT name FROM users WHERE name = 'x",
      "SELECT name FROM users WHERE name = 'o'brien'",
      'SELECT nope FROM users',
      'SELECT name FROM nope',
      "SELECT name FROM users UNION SELECT 1, 2",
    ]) {
      expect(() => query(db, bad), bad).toThrow(SqlError);
    }
  });
});
