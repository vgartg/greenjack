import { describe, expect, test } from 'vitest';
import { parseCurl, toCurl } from '../src/shell/curl';
import { run } from '../src/shell/shell';
import { commands, words as split } from '../src/shell/words';
import { byId, play } from './solutions';

const words = (line: string, vars: Record<string, string>) => split(line, vars);
/** parseCurl takes what stands after the word curl. */
const args = (line: string, vars = {}) => words(line, vars).slice(1);
const game = () => play(byId('day-shift'));

describe('pasted text', () => {
  test('one command per line, unless the line goes on', () => {
    expect(commands('a\r\nb\n\n c ')).toEqual(['a', 'b', 'c']);
    expect(commands("curl -d '{\n\"a\": 1}' x\nb")).toEqual(["curl -d '{\n\"a\": 1}' x", 'b']);
    expect(commands('curl \\\n  -i x')).toHaveLength(1);
    expect(commands('A=$(b64 encode\nx)\nb')).toHaveLength(2);
    expect(commands('echo it\\\'s\nb')).toHaveLength(2);
  });
  test('a backslash at the end of a line disappears', () => {
    expect(words('curl \\\n  -i x', {})).toEqual(['curl', '-i', 'x']);
  });
});

describe('substitution', () => {
  test('nests and keeps quotes', () => {
    const g = game();
    expect(run(g, `echo "[$(b64 decode $(b64 encode 'a "b" c'))]"`)).toBe('[a "b" c]');
    run(g, "X=$(b64 encode 'Привет')");
    expect(run(g, 'b64 decode $X')).toBe('Привет');
    expect(run(g, "echo '$(b64 encode x)'")).toBe('$(b64 encode x)');
    expect(() => run(g, 'echo $(b64 encode x')).toThrow('closing )');
  });
  test('curl gives only the body', () => {
    expect(JSON.parse(run(play(byId('badge')), 'echo $(curl http://pass.veresk.test/visitor)')).token).toMatch(/^ey/);
  });
});

describe('curl', () => {
  test('takes a command copied from a browser', () => {
    const { req } = parseCurl(
      args(
        `curl 'http://h.test/a?b=1' \\\n  -X 'PUT' -H 'Accept: */*' \\\n  -H 'Content-Type: application/json' --data-raw '{"x":"it'\\''s"}' --compressed --insecure`,
      ),
    );
    expect(req).toMatchObject({ method: 'PUT', host: 'h.test', path: '/a', body: `{"x":"it's"}` });
    expect(req.headers['content-type']).toBe('application/json');
  });
  test('glued and rare options', () => {
    const p = (s: string) => parseCurl(args(s));
    expect(p('curl -XPATCH -si h.test')).toMatchObject({ show: true, req: { method: 'PATCH' } });
    expect(p('curl -u a:b h.test').req.headers.authorization).toBe('Basic YTpi');
    expect(p(`curl -G --data-urlencode "q=a b&c" h.test/s`).req).toMatchObject({ method: 'GET', query: { q: 'a b&c' } });
    expect(p('curl -d a=1 -d b=2 h.test').req.body).toBe('a=1&b=2');
    expect(() => p('curl -Z h.test')).toThrow('unknown option');
  });
  test('toCurl and parseCurl are inverse', () => {
    for (const [m, url, headers, body] of [
      ['GET', 'http://h.test/a?b=1&c=2', [], ''],
      ['POST', 'http://h.test/', [['x', "it's"]], '{"a": "b"}'],
      ['DELETE', "http://h.test/s?q=x' UNION --", [['cookie', 'a=b']], 'z'],
    ] as [string, string, [string, string][], string][]) {
      const { req } = parseCurl(args(toCurl(m, url, headers, body)));
      expect(req.method).toBe(m);
      expect(`http://${req.host}${req.target}`).toBe(url);
      expect(req.headers).toEqual(Object.fromEntries(headers));
      expect(req.body).toBe(body);
    }
  });
  test('variables survive toCurl', () => {
    const line = toCurl('GET', 'http://h.test/', [['authorization', 'Bearer $T']], '');
    expect(parseCurl(args(line, { T: 'abc' })).req.headers.authorization).toBe('Bearer abc');
  });
  test('-L follows a redirect', () => {
    const g = play(byId('detour'));
    const go = 'http://timetable.kremen.test/go?to=http://timetable.kremen.test/';
    expect(run(g, `curl "${go}"`)).toContain('302');
    expect(run(g, `curl -L "${go}"`)).toContain('Funicular');
  });
});

test('fuzz explains itself and has limits', () => {
  const g = game();
  expect(() => run(g, 'fuzz 1..2 echo hi')).toThrow('usage');
  expect(() => run(g, 'fuzz 0..99999 echo FUZZ')).toThrow('10000');
  expect(() => run(g, 'fuzz 5..1 echo FUZZ')).toThrow();
  expect(() => run(g, 'fuzz 1..3 nonsense FUZZ')).toThrow('unknown command');
  expect(run(g, 'fuzz a,b,c echo FUZZ')).toBe('3 x  a, 1 bytes\n     a, b, c');
});

test('small tools', () => {
  const g = game();
  expect(run(g, 'xor "a5 0c" "ff ff"')).toBe('5a f3');
  expect(() => run(g, 'xor a5 0c ff')).toThrow('quotes');
  expect(() => run(g, 'xor "a5" "0c ff"')).toThrow('same');
  expect(() => run(g, 'b64 decode ***')).toThrow('not base64');
  expect(run(g, "jwt crack $(jwt sign '{\"alg\":\"HS256\"}' '{}' dragon)")).toBe('key found: dragon');
  expect(() => run(g, "jwt crack $(jwt sign '{\"alg\":\"HS256\"}' '{}' 9f8e7d6c5b)")).toThrow('none of');
});
