import { FOOTPRINT, type Site } from '../cities/types';
import type { Mission, Place } from '../missions/types';
import { edge, HEIGHT, halfOf, ROAD_HALF, WIDTH, type Lane } from './map';
import { inside } from './shapes';

/** Size of a building where the car starts, stops or hides: along the street and away from it. */
const ALONG = 2.5;
const DEEP = 2.4;
/** From the middle of the street to the fence. */
const FENCE = 1.32;

export type Box = [x0: number, y0: number, x1: number, y1: number];

export interface Placed {
  place: Place;
  /** A for the start, then in driving order. */
  letter: string;
  lane: Lane;
  /** Where on the lane the driveway is. */
  s: number;
  box: Box;
  /** Middle of the building and the way it faces, as a unit vector towards the street. */
  x: number;
  y: number;
  fx: number;
  fy: number;
}

export const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export interface Plots {
  places: Placed[];
  power: Placed | null;
  garage: Placed | null;
}

export const layout = (site: Site, mission: Mission): Placed[] => plots(site, mission).places;

/** Finds a free plot next to the right lane for every place and every building of a mission. */
export function plots(site: Site, mission: Mission): Plots {
  const lanes = site.map.routeLanes(mission.route);
  const wanted: [Place, Lane][] = [
    [mission.from, lanes[0]],
    ...(mission.via ?? []).map(({ after, place }): [Place, Lane] => {
      const lane = lanes.find((l) => l.from === after);
      if (!lane) throw new Error(`${mission.id}: ${after} is not on the route`);
      return [place, lane];
    }),
    [mission.to, lanes[lanes.length - 1]],
  ];
  const taken = obstacles(site);
  const signs = plates(site);
  const settle = (place: Place, lane: Lane, letter: string): Placed => {
    // Best a plot that hides no sign, but a building matters more than a sign.
    const plot = findPlot(site, lane, [...taken, ...signs], place.kind === 'pier') ?? findPlot(site, lane, taken, place.kind === 'pier');
    if (!plot) throw new Error(`${mission.id}: no room for ${place.name.en} at ${lane.key}`);
    taken.push(plot.box);
    return { place, lane, letter, ...plot };
  };
  const { power, garage } = mission.gear ?? {};
  // The hideout goes first: on its street the driveway has to be on the route.
  const hideout = garage && settle({ kind: 'hideout', name: garage.name }, lanes.find((l) => l.from === garage.after)!, garage.id);
  return {
    places: wanted.map(([place, lane], i) => settle(place, lane, String.fromCharCode(65 + i))),
    power: power ? settle({ kind: 'substation', name: { en: 'Substation', ru: 'Подстанция' } }, site.map.lanes.get(power.street.replace(':', '>'))!, power.id) : null,
    garage: hideout ?? null,
  };
}

function obstacles({ map, look }: Site): Box[] {
  const out: Box[] = [];
  for (const [a, b] of map.streets) {
    const half = halfOf(a, b) + 0.45;
    out.push([a.x - half, a.y - half, b.x + half, b.y + half]);
  }
  for (const j of map.junctions) if (j.round) out.push([j.x - 2.35, j.y - 2.35, j.x + 2.35, j.y + 2.35]);
  for (const l of look.landmarks) {
    const [w, h] = (l.turn ?? 0) % 2 ? [...FOOTPRINT[l.kind]].reverse() : FOOTPRINT[l.kind];
    out.push([l.x - w / 2 + 0.2, l.y - h / 2 + 0.2, l.x + w / 2 - 0.2, l.y + h / 2 - 0.2]);
  }
  return out;
}

const labelBox = ({ x, y }: { x: number; y: number }): Box => [x - 2.4, y - 0.6, x + 2.4, y + 0.6];

/** The number of a junction, at its upper left corner. */
export const PLATE = 1.7;
export const plateBox = (n: Corner): Box => {
  const [x, y] = plateAt(n);
  return [x - PLATE - 0.1, y - 0.1, x + 0.15, y + 0.95];
};
type Corner = { x: number; y: number; ns?: number; ew?: number };
/** Its upper right corner. Wider streets push it away. */
export const plateAt = ({ x, y, ns = ROAD_HALF, ew = ROAD_HALF }: Corner): [number, number] => [x - 0.35 - ns, y - 1.15 - ew];

const plates = ({ map, look }: Site): Box[] => [
  ...map.junctions.filter((j) => !j.round).map(plateBox),
  ...look.labels.map(labelBox),
];

/** Names of quarters that no building of the mission covers. */
export const freeLabels = (site: Site, places: Placed[]) =>
  site.look.labels.filter(
    (l) =>
      !places.some(({ box: [x0, y0, x1, y1], fy }) => {
        // The name of the place hangs behind it.
        const middle = (x0 + x1) / 2;
        const name: Box = fy >= 0 ? [middle - 3, y0 - 1.1, middle + 3, y0] : [middle - 3, y1, middle + 3, y1 + 1.1];
        return overlap([x0, y0, x1, y1], labelBox(l)) || overlap(name, labelBox(l));
      }),
  );

function findPlot({ map, look }: Site, lane: Lane, taken: Box[], pier = false) {
  const a = map.nodes.get(lane.from)!;
  const b = map.nodes.get(lane.to)!;
  const wet = look.areas.filter((z) => z.kind === 'water' || z.kind === 'mountain');
  const margin = (n: typeof a) => (n.gate ? 0.05 : edge(n, lane.axis) + 0.4);
  const first = margin(a) + ALONG / 2;
  const last = Math.abs(b.x - a.x) + Math.abs(b.y - a.y) - margin(b) - ALONG / 2;
  const middle = (first + last) / 2;
  const spots = [middle];
  for (let d = 0.25; middle + d <= last; d += 0.25) spots.push(middle + d, middle - d);
  // The right side first: nobody likes to cross the oncoming lane.
  for (const side of [1, -1]) {
    const [nx, ny] = [-lane.dy * side, lane.dx * side];
    for (const at of spots) {
      if (at < first - 1e-6) continue;
      const off = FENCE - ROAD_HALF + halfOf(a, b) + DEEP / 2;
      const x = a.x + lane.dx * at + nx * off;
      const y = a.y + lane.dy * at + ny * off;
      const [w, h] = lane.axis === 'EW' ? [ALONG, DEEP] : [DEEP, ALONG];
      const box: Box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (box[0] < 0 || box[1] < 0 || box[2] > WIDTH || box[3] > HEIGHT) continue;
      if (taken.some((t) => overlap(t, box))) continue;
      // All of it on dry land, but for a pier. Ships sail close to the bank.
      const parts = [0, 0.25, 0.5, 0.75, 1];
      if (parts.some((u) => parts.some((v) => wet.some((z) => inside(z.shape, box[0] + w * u, box[1] + h * v)))) !== pier) continue;
      // The water is behind it and not beside it.
      if (pier && !wet.some((z) => inside(z.shape, x + nx * DEEP * 0.45, y + ny * DEEP * 0.45))) continue;
      return { s: at - edge(a, lane.axis), box, x, y, fx: -nx, fy: -ny };
    }
  }
  return null;
}

/** The way from the door to the lane, 0 to 1, for a car that leaves or, backwards, arrives. */
export function driveway({ lane, s, x, y, fx, fy }: Placed, t: number, arriving: boolean): [number, number, number] {
  const [lx, ly] = [lane.x0 + lane.dx * s, lane.y0 + lane.dy * s];
  const k = arriving ? t : 1 - t;
  // A quarter circle between the lane and the drive, then straight to the door.
  const deep = Math.abs(lx - x) + Math.abs(ly - y);
  const bend = 0.9;
  const way = arriving ? 1 : -1;
  const p = (u: number): [number, number] => {
    const d = u * (deep + bend * 0.6);
    if (d < bend * 1.6) {
      const v = d / (bend * 1.6);
      const along = way * (1 - (1 - v) ** 2) * bend;
      const away = v * v * bend;
      return [lx + lane.dx * along - fx * away, ly + lane.dy * along - fy * away];
    }
    const away = d - bend * 0.6;
    return [lx + lane.dx * way * bend - fx * away, ly + lane.dy * way * bend - fy * away];
  };
  const [px, py] = p(k);
  const [qx, qy] = p(Math.min(1, k + 0.02));
  const [rx, ry] = p(Math.max(0, k - 0.02));
  const angle = Math.atan2(qy - ry, qx - rx);
  return [px, py, arriving ? angle : angle + Math.PI];
}
