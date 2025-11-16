import { expect, test } from 'vitest';
import { makeReq, parseForm } from '../src/net/http';
import { words } from '../src/shell/words';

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
