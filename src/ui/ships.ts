import type { Ship, Site } from '../cities/types';
import { halfOf, HEIGHT, WIDTH } from '../city/map';
import { overlap, type Box } from '../city/places';
import type { Point } from '../city/shapes';
import type { Ctx } from './aerial';
import { drawLandmark, drawWake } from './landmarks';

/** Tiles per second: slow enough not to distract from the cars. */
const SPEED = 0.45;
/** Half the length and half the width of a picture, with the wake and the shadow. */
const ROOM = { ship: [3.7, 1.5], boat: [2.1, 0.8] } as const;

interface Track {
  ship: Ship;
  length: number;
  at: (distance: number) => [number, number, number];
  picture: HTMLCanvasElement;
}

/** Where a ship is, that far along its line, and which way it points. */
export function along(line: Point[]): { length: number; at: Track['at'] } {
  const legs = line.slice(1).map(([x, y], i) => ({ x0: line[i][0], y0: line[i][1], dx: x - line[i][0], dy: y - line[i][1] }));
  const sizes = legs.map((l) => Math.hypot(l.dx, l.dy));
  const length = sizes.reduce((a, b) => a + b, 0);
  const point = (d: number): [number, number] => {
    let left = Math.max(0, Math.min(length, d));
    let i = 0;
    while (i < legs.length - 1 && left > sizes[i]) left -= sizes[i++];
    const k = left / sizes[i];
    return [legs[i].x0 + legs[i].dx * k, legs[i].y0 + legs[i].dy * k];
  };
  return {
    length,
    at: (d) => {
      const [ax, ay] = point(d - 1.5);
      const [bx, by] = point(d + 1.5);
      // Between the two ends, so the turn at a bend is gradual.
      return [(ax + bx) / 2, (ay + by) / 2, Math.atan2(by - ay, bx - ax)];
    },
  };
}

/** Ships that sail across the board again and again and pass under the bridges. */
export class Fleet {
  private tracks: Track[];
  private bridges: Box[];

  constructor({ look, map }: Site, unit: number) {
    this.tracks = (look.ships ?? []).map((ship) => {
      const picture = document.createElement('canvas');
      const [l, w] = ROOM[ship.kind];
      picture.width = Math.ceil(l * 2 * unit);
      picture.height = Math.ceil(w * 2 * unit);
      const g = picture.getContext('2d')!;
      g.scale(unit, unit);
      const mark = { kind: ship.kind, x: l, y: w, paint: ship.paint };
      drawWake(g, mark);
      drawLandmark(g, mark);
      return { ship, picture, ...along(ship.line) };
    });
    this.bridges = map.streets.map(([a, b]) => {
      const half = halfOf(a, b) + 0.42;
      return a.y === b.y ? [a.x, a.y - half, b.x, b.y + half] : [a.x - half, a.y, b.x + half, b.y];
    });
  }

  /** All the water, or only what an open bridge uncovers. */
  draw(g: Ctx, time: number, gap?: Box) {
    for (const { ship, length, at, picture } of this.tracks) {
      const [x, y, angle] = at((ship.start * length + time * SPEED) % length);
      const [l, w] = ROOM[ship.kind];
      const reach = Math.hypot(l, w);
      const box: Box = [x - reach, y - reach, x + reach, y + reach];
      if (!overlap(box, gap ?? [0, 0, WIDTH, HEIGHT])) continue;
      const over = gap ? [] : this.bridges.filter((b) => overlap(box, b));
      g.save();
      if (gap) {
        g.beginPath();
        g.rect(gap[0], gap[1], gap[2] - gap[0], gap[3] - gap[1]);
        g.clip();
      }
      // Streets lie above the water, so nothing is drawn there. One cut at a time:
      // where two streets meet, holes in a single outline would cancel each other.
      for (const [x0, y0, x1, y1] of over) {
        g.beginPath();
        g.rect(box[0], box[1], reach * 2, reach * 2);
        g.rect(x0, y0, x1 - x0, y1 - y0);
        g.clip('evenodd');
      }
      g.translate(x, y);
      g.rotate(angle);
      g.drawImage(picture, -l, -w, l * 2, w * 2);
      g.restore();
    }
  }
}
