import { FOOTPRINT, type Site } from '../cities/types';
import { shutLanes } from './gear';
import { halfOf, type Lane } from './map';
import { overlap, type Box, type Placed } from './places';
import { rng } from './rng';
import { inside } from './shapes';

/** A bay beside the street, a shelter and a board with a letter. */
export interface Stop {
  lane: Lane;
  /** Where on the lane the middle of the bus stands. */
  s: number;
  /** The middle of the bay and the shelter behind it. */
  x: number;
  y: number;
  box: Box;
  /** The same as it is painted: round the bus, which reaches further back than forward. */
  paint: { x: number; y: number; box: Box };
}

/** How long and how deep the bay is, and how much the shelter takes behind it. */
export const LONG = 2.3;
export const DEEP = 0.5;
const SHELTER = 0.4;
const MOST = 9;
/** From the middle of the chosen place to the middle of a bus that stands there. */
const BACK = 0.7;

const all = new WeakMap<Site, Stop[]>();

/** One bus stop in every sixth street or so, always the same ones. */
function every(site: Site): Stop[] {
  const known = all.get(site);
  if (known) return known;
  const { map, look } = site;
  const rnd = rng(look.seed * 7 + 3);
  const shut = shutLanes(site);
  const never = new Set([...shut.walks, ...shut.rails]);
  const closed = look.areas.filter((a) => a.kind === 'water' || a.kind === 'mountain').map((a) => a.shape);
  const built = look.landmarks.map((l): Box => {
    const [w, h] = (l.turn ?? 0) % 2 ? [...FOOTPRINT[l.kind]].reverse() : FOOTPRINT[l.kind];
    return [l.x - w / 2, l.y - h / 2, l.x + w / 2, l.y + h / 2];
  });
  const free: Stop[] = [];
  for (const lane of map.lanes.values()) {
    const [a, b] = [map.nodes.get(lane.from)!, map.nodes.get(lane.to)!];
    if (a.gate || b.gate || a.round || b.round || never.has(lane.key) || lane.len < 3.5) continue;
    const s = lane.len / 2 + 0.4;
    // From the middle of the street to the middle of bay and shelter.
    const off = halfOf(a, b) + (DEEP + SHELTER) / 2;
    const [x, y] = [lane.axis === 'EW' ? lane.x0 + lane.dx * s : a.x - lane.dy * off, lane.axis === 'EW' ? a.y + lane.dx * off : lane.y0 + lane.dy * s];
    const [w, h] = lane.axis === 'EW' ? [LONG, DEEP + SHELTER] : [DEEP + SHELTER, LONG];
    const box: Box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    if (built.some((b) => overlap(b, box))) continue;
    if (closed.some((z) => [0, 0.5, 1].some((u) => [0, 1].some((v) => inside(z, box[0] + w * u, box[1] + h * v))))) continue;
    const [bx, by] = [lane.dx * BACK, lane.dy * BACK];
    free.push({ lane, s: s - 0.3, x, y, box, paint: { x: x - bx, y: y - by, box: [box[0] - bx, box[1] - by, box[2] - bx, box[3] - by] } });
  }
  const out: Stop[] = [];
  while (free.length && out.length < MOST) {
    const [stop] = free.splice(Math.floor(rnd() * free.length), 1);
    if (out.every((o) => Math.abs(o.x - stop.x) + Math.abs(o.y - stop.y) > 8)) out.push(stop);
  }
  all.set(site, out);
  return out;
}

/** The stops of a town that no building of the mission stands on and that are not at the doors of the player. */
export const stopsOf = (site: Site, places: readonly Placed[] = []): Stop[] => every(site).filter((s) => !places.some((p) => p.lane === s.lane || overlap(p.box, s.box)));
