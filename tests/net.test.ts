import { expect, test } from 'vitest';
import { makeReq, parseForm } from '../src/net/http';

test('url is taken literally', () => {
  const req = makeReq('get', 'http://a.test/files/../x?name=../y&b=1%262');
  expect(req.path).toBe('/files/../x');
  expect(req.query).toEqual({ name: '../y', b: '1&2' });
  expect(parseForm('a=1+2&b')).toEqual({ a: '1 2', b: '' });
});
