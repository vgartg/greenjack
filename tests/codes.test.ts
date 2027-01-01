import { describe, expect, it } from 'vitest';
import { missions } from '../src/cities';
import { CODE, consoleLine, RUNNABLE } from '../src/ui/dom';

const texts = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : []);
const codes = [...new Set(missions.flatMap((m) => texts([m.known, m.brief, m.hints, m.ways?.map((w) => w.hints), m.lesson, m.fix?.ask])).flatMap((s) => s.split(CODE).filter((_, i) => i % 2)))];

describe('codes in the text of a mission', () => {
  it('sends every command to the console, with or without something to fill in', () => {
    expect(consoleLine('bus send HEX')).toBe('bus send ');
    expect(consoleLine('crc HEX')).toBe('crc ');
    expect(consoleLine('xor "HEX" "HEX"')).toBe('xor ');
    expect(consoleLine('jwt decode ТОКЕН')).toBe('jwt decode ');
    expect(consoleLine('T=...')).toBe('T=');
    expect(consoleLine('sniff')).toBe('sniff');
    expect(consoleLine('http://a.test/b')).toBe('curl "http://a.test/b"');
  });

  it('copies what is only a part of a command', () => {
    for (const code of ['X-Api-Key: abc', '%0A', '/robots.txt', 'signalctl set M-25 NS', 'Authorization: Bearer TOKEN']) expect(consoleLine(code)).toBeNull();
  });

  it('treats the same kind of code alike in all missions', () => {
    expect(codes.length).toBeGreaterThan(200);
    const odd = codes.filter((c) => (RUNNABLE.test(c) || /^(curl|jwt|bus|crc|fuzz|together|each|b64|url|xor)\b/.test(c)) && consoleLine(c) === null);
    expect(odd).toEqual([]);
  });
});
