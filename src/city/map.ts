export type Axis = 'NS' | 'EW';

export interface Node {
  id: string;
  x: number;
  y: number;
  gate: boolean;
}

/** One direction of a street, from stop box to stop box. */
export interface Lane {
  key: string;
  from: string;
  to: string;
  axis: Axis;
  dx: number;
  dy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  len: number;
}

/** The way through a junction from one lane into another. */
export interface Turn {
  len: number;
  at(s: number): [x: number, y: number, angle: number];
}

// All distances are in board tiles.
export const WIDTH = 51;
export const HEIGHT = 33;
export const COLS = [5, 12, 18, 25, 33, 39, 46];
export const ROWS = [4, 11, 16, 23, 29];
export const ROAD_HALF = 0.8;
export const BOX = 1;
const LANE = 0.4;

/** Streets that do not exist: two river crossings, the park, two dead ends. */
const MISSING = new Set(['J11-J12', 'J25-J26', 'J23-J24', 'J27-J34', 'J03-J10']);

export const nodes = new Map<string, Node>();
export const lanes = new Map<string, Lane>();
export const lanesFrom = new Map<string, Lane[]>();
export const streets: [Node, Node][] = [];

export const junctionId = (row: number, col: number) =>
  'J' + String(row * COLS.length + col + 1).padStart(2, '0');

function addNode(id: string, x: number, y: number, gate: boolean) {
  nodes.set(id, { id, x, y, gate });
  lanesFrom.set(id, []);
}

function addLane(a: Node, b: Node) {
  const dx = Math.sign(b.x - a.x);
  const dy = Math.sign(b.y - a.y);
  const cutA = a.gate ? 0 : BOX;
  const cutB = b.gate ? 0 : BOX;
  // Traffic keeps to the right.
  const ox = -dy * LANE;
  const oy = dx * LANE;
  const x0 = a.x + dx * cutA + ox;
  const y0 = a.y + dy * cutA + oy;
  const x1 = b.x - dx * cutB + ox;
  const y1 = b.y - dy * cutB + oy;
  const lane: Lane = {
    key: `${a.id}>${b.id}`,
    from: a.id,
    to: b.id,
    axis: dx === 0 ? 'NS' : 'EW',
    dx,
    dy,
    x0,
    y0,
    x1,
    y1,
    len: Math.abs(x1 - x0) + Math.abs(y1 - y0),
  };
  lanes.set(lane.key, lane);
  lanesFrom.get(a.id)!.push(lane);
}

function addStreet(from: string, to: string) {
  if (MISSING.has(`${from}-${to}`)) return;
  const a = nodes.get(from)!;
  const b = nodes.get(to)!;
  streets.push([a, b]);
  addLane(a, b);
  addLane(b, a);
}

ROWS.forEach((y, r) => COLS.forEach((x, c) => addNode(junctionId(r, c), x, y, false)));
ROWS.forEach((y, r) => {
  addNode(`W${r}`, 0, y, true);
  addNode(`E${r}`, WIDTH, y, true);
});
COLS.forEach((x, c) => {
  addNode(`N${c}`, x, 0, true);
  addNode(`S${c}`, x, HEIGHT, true);
});
ROWS.forEach((_, r) => {
  addStreet(`W${r}`, junctionId(r, 0));
  for (let c = 1; c < COLS.length; c++) addStreet(junctionId(r, c - 1), junctionId(r, c));
  addStreet(junctionId(r, COLS.length - 1), `E${r}`);
});
COLS.forEach((_, c) => {
  addStreet(`N${c}`, junctionId(0, c));
  for (let r = 1; r < ROWS.length; r++) addStreet(junctionId(r - 1, c), junctionId(r, c));
  addStreet(junctionId(ROWS.length - 1, c), `S${c}`);
});

export const junctions = [...nodes.values()].filter((n) => !n.gate);
export const gates = [...nodes.values()].filter((n) => n.gate);

/** West bank is everything left of the river. */
export const district = (id: string) => (nodes.get(id)!.x < 29 ? 'west' : 'east');

const turns = new Map<string, Turn>();

export function turn(a: Lane, b: Lane): Turn {
  const key = `${a.key}|${b.key}`;
  let t = turns.get(key);
  if (!t) turns.set(key, (t = makeTurn(a, b)));
  return t;
}

function makeTurn(a: Lane, b: Lane): Turn {
  const { x1: ax, y1: ay } = a;
  const { x0: bx, y0: by } = b;
  if (a.axis === b.axis) {
    const len = Math.hypot(bx - ax, by - ay);
    const angle = Math.atan2(a.dy, a.dx);
    return { len, at: (s) => [ax + a.dx * s, ay + a.dy * s, angle] };
  }
  const cx = a.axis === 'EW' ? bx : ax;
  const cy = a.axis === 'EW' ? ay : by;
  const point = (t: number): [number, number, number] => {
    const u = 1 - t;
    const tx = u * (cx - ax) + t * (bx - cx);
    const ty = u * (cy - ay) + t * (by - cy);
    return [
      u * u * ax + 2 * u * t * cx + t * t * bx,
      u * u * ay + 2 * u * t * cy + t * t * by,
      Math.atan2(ty, tx),
    ];
  };
  let len = 0;
  for (let i = 1, p = point(0); i <= 12; i++) {
    const q = point(i / 12);
    len += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  return { len, at: (s) => point(Math.min(1, s / len)) };
}

export function routeLanes(route: string[]): Lane[] {
  return route.slice(1).map((to, i) => {
    const lane = lanes.get(`${route[i]}>${to}`);
    if (!lane) throw new Error(`no street from ${route[i]} to ${to}`);
    return lane;
  });
}

/** Which axis each junction on the route has to show green for. */
export function routeNeeds(route: string[]): { id: string; axis: Axis }[] {
  return routeLanes(route)
    .slice(0, -1)
    .map((l) => ({ id: l.to, axis: l.axis }));
}
