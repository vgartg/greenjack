import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { driveway, layout } from '../src/city/places';

test.each(missions)('$id: every place has a plot and a drive to its street', (m) => {
  const places = layout(siteOf(m), m);
  expect(places.map((p) => p.letter).join('')).toBe('ABCDEF'.slice(0, places.length));
  for (const p of places) {
    expect(p.s).toBeGreaterThan(0);
    // Room to brake in front of the next junction.
    expect(p.lane.len - p.s).toBeGreaterThan(1.2);
    const [x, y] = driveway(p, 1, false);
    expect(Math.hypot(x - p.lane.x0 - p.lane.dx * p.s, y - p.lane.y0 - p.lane.dy * p.s)).toBeLessThan(1e-6);
    const [dx, dy] = driveway(p, 1, true);
    expect(dx > p.box[0] && dx < p.box[2] && dy > p.box[1] && dy < p.box[3]).toBe(true);
  }
});
