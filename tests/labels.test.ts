import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { freeLabels, overlap, plateBox, plots, type Box } from '../src/city/places';
import { LABEL_HEIGHT, placeLabels } from '../src/ui/labels';

/** A little wider than the font really is. */
const width = (s: string) => s.length * 0.4;

test.each(['en', 'ru'] as const)('names of quarters cover no number, no street and no other name: %s', (lang) => {
  for (const m of missions) {
    const site = siteOf(m);
    const { places, power, garage } = plots(site, m);
    const names = freeLabels(site, [...places, power, garage].filter((p) => !!p)).map((l) => ({ ...l, text: l.text[lang] }));
    const boxes = placeLabels(names, site, width).map((l): [string, Box] => {
      const h = LABEL_HEIGHT * l.scale;
      return [l.text, [l.x - l.w / 2, l.y - h / 2, l.x + l.w / 2, l.y + h / 2]];
    });
    boxes.forEach(([text, b], i) => {
      for (const j of site.map.junctions) expect(overlap(plateBox(j), b), `${m.id}: ${text} and ${j.id}`).toBe(false);
      for (const [p, q] of site.map.streets) expect(overlap([p.x - 0.8, p.y - 0.8, q.x + 0.8, q.y + 0.8], b), `${m.id}: ${text} on a street`).toBe(false);
      for (const [other, o] of boxes.slice(i + 1)) expect(overlap(b, o), `${m.id}: ${text} and ${other}`).toBe(false);
    });
  }
});
