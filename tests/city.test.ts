import { expect, test } from 'vitest';
import { junctions, lanes, lanesFrom, turn } from '../src/city/map';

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
