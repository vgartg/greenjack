import { expect, test } from 'vitest';
import { junctions, lanes, lanesFrom, turn } from '../src/city/map';
import { Signal } from '../src/city/signal';

const DT = 1 / 30;

test('every junction has at least three streets', () => {
  expect(junctions).toHaveLength(35);
  for (const j of junctions) expect(lanesFrom.get(j.id)!.length, j.id).toBeGreaterThanOrEqual(3);
});

test('turns start and end where the lanes do', () => {
  for (const a of lanes.values()) {
    for (const b of lanesFrom.get(a.to)!) {
      if (b.to === a.from) continue;
      const t = turn(a, b);
      const [x0, y0] = t.at(0);
      const [x1, y1] = t.at(t.len);
      expect(Math.hypot(x0 - a.x1, y0 - a.y1)).toBeLessThan(1e-6);
      expect(Math.hypot(x1 - b.x0, y1 - b.y0)).toBeLessThan(1e-6);
    }
  }
});

test('a signal never shows green to both streets, whatever it is told', () => {
  const s = new Signal(7, 3);
  let last = s.axis;
  let sinceGreen = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 17 === 0) s.force(i % 3 ? 'NS' : 'EW');
    if (i % 401 === 0) s.release();
    s.step(DT);
    expect(s.light('NS') !== 'red' && s.light('EW') !== 'red').toBe(false);
    if (s.stage === 'green' && s.axis !== last) {
      expect(sinceGreen).toBeGreaterThan(1.8);
      last = s.axis;
    }
    sinceGreen = s.stage === 'green' ? 0 : sinceGreen + DT;
  }
});
