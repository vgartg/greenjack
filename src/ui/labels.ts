import type { Site } from '../cities/types';
import { HEIGHT, halfOf, WIDTH } from '../city/map';
import { overlap, plateBox, type Box } from '../city/places';

export const LABEL_HEIGHT = 1.2;

export interface Label {
  text: string;
  x: number;
  y: number;
  w: number;
  /** Below 1 if the quarter is too small for the name. */
  scale: number;
}

/** Moves the names of quarters to where they hide neither a street, nor the number of a junction, nor each other. */
export function placeLabels(names: { x: number; y: number; text: string }[], { map }: Site, width: (text: string) => number): Label[] {
  const busy: Box[] = [
    ...map.junctions.map(plateBox),
    ...map.streets.map(([a, b]): Box => {
      const half = halfOf(a, b) + 0.05;
      return [a.x - half, a.y - half, b.x + half, b.y + half];
    }),
  ];
  return names.map(({ x, y, text }) => {
    const full = width(text) + 0.8;
    const box = ([dx, dy]: readonly number[], scale: number): Box => {
      const [w, h] = [(full * scale) / 2, (LABEL_HEIGHT * scale) / 2];
      return [x + dx - w, y + dy - h, x + dx + w, y + dy + h];
    };
    const free = (b: Box) => b[0] >= 0.1 && b[1] >= 0.1 && b[2] <= WIDTH - 0.1 && b[3] <= HEIGHT - 0.1 && !busy.some((r) => overlap(r, b));
    // Rather a little smaller than in the neighbours' quarter.
    const tries = [NEAR, MOVES].flatMap((moves) => SCALES.map((scale) => [moves, scale] as const));
    for (const [moves, scale] of tries) {
      const move = moves.find((m) => free(box(m, scale)));
      if (!move) continue;
      busy.push(box(move, scale));
      return { text, x: x + move[0], y: y + move[1], w: full * scale, scale };
    }
    return { text, x, y, w: full, scale: 1 };
  });
}

/** Nearest first. */
const MOVES = Array.from({ length: 41 }, (_, i) => (i - 20) / 4)
  .flatMap((dy, _, all) => all.map((dx) => [dx, dy] as const))
  .sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
const NEAR = MOVES.filter((m) => Math.hypot(...m) <= 2.5);
const SCALES = [1, 0.92, 0.84, 0.76];
