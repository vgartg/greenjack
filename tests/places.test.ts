import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { driveway, layout, overlap, plots, type Box } from '../src/city/places';
import { inside } from '../src/city/shapes';
import { shiftOf } from '../src/daily/shift';
import { along } from '../src/ui/ships';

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

/** Half the width of a hull. */
const BEAM = { ship: 0.75, boat: 0.4 };

test.each([...missions, ...Array.from({ length: 100 }, (_, i) => shiftOf(20800 + i))])('$id: buildings are on dry land and no ship runs into them', (m) => {
  const site = siteOf(m);
  const { places, power, garage } = plots(site, m);
  for (const { box, letter, place } of [...places, power, garage].filter((p) => !!p)) {
    const [x0, y0, x1, y1] = box;
    // A pier stands in the water, that is what it is for.
    if (place.kind !== 'pier') for (let x = x0; x <= x1; x += 0.2) {
      for (let y = y0; y <= y1; y += 0.2) expect(site.look.areas.some((z) => z.kind === 'water' && inside(z.shape, x, y)), `${letter} in the water`).toBe(false);
    }
    for (const { kind, line } of site.look.ships ?? []) {
      const { length, at } = along(line);
      for (let d = 0; d < length; d += 0.25) {
        const [x, y] = at(d);
        const hull: Box = [x - BEAM[kind], y - BEAM[kind], x + BEAM[kind], y + BEAM[kind]];
        expect(overlap(hull, place.kind === 'pier' ? [x0, y0 + 0.2, x1, y1] : box), `${kind} against ${letter}`).toBe(false);
      }
    }
  }
});
