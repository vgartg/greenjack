export type Axis = 'NS' | 'EW';

export interface Node {
  id: string;
  x: number;
  y: number;
  gate: boolean;
  /** A roundabout: no lights, whoever is on it goes first. */
  round?: boolean;
  /** Half the width of the street from top to bottom and of the one from left to right, where it is an avenue. */
  ns?: number;
  ew?: number;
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
  /** The middle of the junction it leads to, and whether that is a roundabout. */
  x: number;
  y: number;
  round: boolean;
  /** How many cars go side by side. Row 0 is at the kerb and is the one the points above belong to. */
  rows: number;
}

/** The way through a junction from one lane into another. */
export interface Turn {
  len: number;
  /** On a roundabout: where the ring begins and ends, in sixteenths of it, and how far along the way that is. */
  ring?: { from: number; to: number; start: number };
  at(s: number): [x: number, y: number, angle: number];
  /** What to ask `at` for, so that equal steps are equally long. Only for pictures: the town itself is used to the other way. */
  even?(s: number): number;
}

export interface Plan {
  cols: number[];
  rows: number[];
  /** Streets that do not exist, as pairs of neighbours: `M-11:M-12`. */
  missing?: string[];
  /** Junctions that do not exist. The streets run on to the next one. */
  gone?: string[];
  /** Gates that do not exist, for a side closed by the sea or a mountain. */
  closed?: string[];
  /** Junctions with a round island in the middle and no lights. */
  rounds?: string[];
  /** Long lorries come through. Elsewhere they are vans. */
  lorries?: boolean;
  /** Streets with one direction, from the first junction to the second: `M-08:M-09`. */
  oneway?: string[];
  /** Streets from edge to edge with more than one lane each way: the first of their gates and how many, `W4: 2`. */
  avenues?: Record<string, number>;
  /** Cars break down and bump into each other here. */
  mishaps?: boolean;
}

// All distances are in board tiles. Every city fills the same board.
export const WIDTH = 51;
export const HEIGHT = 33;
export const ROAD_HALF = 0.8;
export const BOX = 1;
const LANE = 0.4;
/** From one row of an avenue to the next. */
export const ROW = 0.6;
/** A roundabout needs more room: where the streets end, and how far from the middle the cars go. */
export const RIM = 2.1;
export const RING = 1.3;
/** Where a street along this axis ends at a junction: wider streets across need more room. */
export const edge = (n: Node, axis: Axis) => (n.gate ? 0 : n.round ? RIM : BOX + ((axis === 'EW' ? n.ns : n.ew) ?? ROAD_HALF) - ROAD_HALF);
/** Half the width of a street. */
export const halfOf = (a: Node, b: Node) => (a.y === b.y ? a.ew : a.ns) ?? ROAD_HALF;

export class CityMap {
  readonly nodes = new Map<string, Node>();
  readonly lanes = new Map<string, Lane>();
  readonly lanesFrom = new Map<string, Lane[]>();
  readonly streets: [Node, Node][] = [];
  readonly junctions: Node[];
  readonly gates: Node[];
  private missing: Set<string>;
  private oneway: Set<string>;

  constructor(readonly plan: Plan) {
    const { cols, rows } = plan;
    const gone = new Set([...(plan.gone ?? []), ...(plan.closed ?? [])]);
    this.missing = new Set(plan.missing);
    this.oneway = new Set(plan.oneway);
    const rounds = new Set(plan.rounds);
    const half = (gate: string) => {
      const lanes = plan.avenues?.[gate] ?? 1;
      return lanes > 1 ? ROAD_HALF + ROW * (lanes - 1) : undefined;
    };
    const id = (r: number, c: number) => 'M-' + String(r * cols.length + c + 1).padStart(2, '0');
    const add = (name: string, x: number, y: number, gate: boolean) => {
      if (gone.has(name)) return;
      const [ns, ew] = [half(`N${cols.indexOf(x)}`), half(`W${rows.indexOf(y)}`)];
      this.nodes.set(name, { id: name, x, y, gate, ...(rounds.has(name) && { round: true }), ...(ns && { ns }), ...(ew && { ew }) });
      this.lanesFrom.set(name, []);
    };
    rows.forEach((y, r) => cols.forEach((x, c) => add(id(r, c), x, y, false)));
    rows.forEach((y, r) => {
      add(`W${r}`, 0, y, true);
      add(`E${r}`, WIDTH, y, true);
    });
    cols.forEach((x, c) => {
      add(`N${c}`, x, 0, true);
      add(`S${c}`, x, HEIGHT, true);
    });
    rows.forEach((_, r) => this.addLine([`W${r}`, ...cols.map((_, c) => id(r, c)), `E${r}`]));
    cols.forEach((_, c) => this.addLine([`N${c}`, ...rows.map((_, r) => id(r, c)), `S${c}`]));
    const all = [...this.nodes.values()];
    this.junctions = all.filter((n) => !n.gate);
    // A gate without a street is just the edge of the board.
    this.gates = all.filter((n) => n.gate && this.lanesFrom.get(n.id)!.length);
  }

  private addLine(ids: string[]) {
    const real = ids.filter((id) => this.nodes.has(id));
    for (let i = 1; i < real.length; i++) this.addStreet(real[i - 1], real[i]);
  }

  private addStreet(from: string, to: string) {
    if (this.missing.has(`${from}:${to}`)) return;
    const a = this.nodes.get(from)!;
    const b = this.nodes.get(to)!;
    this.streets.push([a, b]);
    if (!this.oneway.has(`${to}:${from}`)) this.addLane(a, b);
    if (!this.oneway.has(`${from}:${to}`)) this.addLane(b, a);
  }

  private addLane(a: Node, b: Node) {
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    const axis = dx === 0 ? 'NS' : 'EW';
    const cutA = edge(a, axis);
    const cutB = edge(b, axis);
    // Traffic keeps to the right. With nobody coming it has both halves of the street.
    const many = Math.round((halfOf(a, b) - ROAD_HALF) / ROW) + 1;
    const alone = many < 2 && this.isOneway(a.id, b.id);
    const side = alone ? ROW / 2 : LANE + ROW * (many - 1);
    const ox = -dy * side;
    const oy = dx * side;
    const x0 = a.x + dx * cutA + ox;
    const y0 = a.y + dy * cutA + oy;
    const x1 = b.x - dx * cutB + ox;
    const y1 = b.y - dy * cutB + oy;
    const lane: Lane = {
      key: `${a.id}>${b.id}`,
      from: a.id,
      to: b.id,
      axis,
      dx,
      dy,
      x0,
      y0,
      x1,
      y1,
      len: Math.abs(x1 - x0) + Math.abs(y1 - y0),
      x: b.x,
      y: b.y,
      round: !!b.round,
      rows: alone ? 2 : many,
    };
    this.lanes.set(lane.key, lane);
    this.lanesFrom.get(a.id)!.push(lane);
  }

  routeLanes(route: string[]): Lane[] {
    return route.slice(1).map((to, i) => {
      const lane = this.lanes.get(`${route[i]}>${to}`);
      if (!lane) throw new Error(`no street from ${route[i]} to ${to}`);
      return lane;
    });
  }

  /** Has this street only one direction? */
  isOneway(a: string, b: string) {
    return this.oneway.has(`${a}:${b}`) || this.oneway.has(`${b}:${a}`);
  }

  /** Which axis each junction on the route has to show green for. A roundabout shows nothing. */
  routeNeeds(route: string[]): { id: string; axis: Axis }[] {
    return this.routeLanes(route)
      .slice(0, -1)
      .filter((l) => !l.round)
      .map((l) => ({ id: l.to, axis: l.axis }));
  }
}

/** Unlike Math.hypot, a square root is rounded the same way everywhere: a run can be repeated on the server to the last step. */
export const dist = (x: number, y: number) => Math.sqrt(x * x + y * y);

const turns = new WeakMap<Lane, Map<Lane, Turn>>();

export function turn(a: Lane, b: Lane): Turn {
  let from = turns.get(a);
  if (!from) turns.set(a, (from = new Map()));
  let t = from.get(b);
  if (!t) from.set(b, (t = makeTurn(a, b)));
  return t;
}

/** Sixteen directions from the middle, the first one to the east and then clockwise. Written out, so that every machine has the same. */
const [C1, C2, C3] = [0.9238795325112867, 0.7071067811865476, 0.3826834323650898];
const ROSE = [[1, 0], [C1, C3], [C2, C2], [C3, C1], [0, 1], [-C3, C1], [-C2, C2], [-C1, C3], [-1, 0], [-C1, -C3], [-C2, -C2], [-C3, -C1], [0, -1], [C3, -C1], [C2, -C2], [C1, -C3]];
/** Length of a sixteenth of the ring. */
export const STEP = RING * 2 * 0.19509032201612825;
const quarter = (dx: number, dy: number) => (dx > 0 ? 0 : dy > 0 ? 4 : dx < 0 ? 8 : 12);

/** A way made of points, with its heading smoothed between them. */
function along(points: [number, number][]): Turn {
  const ends = [0];
  for (let i = 1; i < points.length; i++) ends.push(ends[i - 1] + dist(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const len = ends[ends.length - 1];
  const point = (s: number): [number, number] => {
    const i = Math.min(points.length - 1, Math.max(1, ends.findIndex((e) => e >= s)));
    const k = s >= len ? 1 : (s - ends[i - 1]) / (ends[i] - ends[i - 1]);
    const [p, q] = [points[i - 1], points[i]];
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  return {
    len,
    at: (s) => {
      const [x, y] = point(Math.min(len, Math.max(0, s)));
      const [p, q] = [point(Math.max(0, s - 0.3)), point(Math.min(len, s + 0.3))];
      return [x, y, Math.atan2(q[1] - p[1], q[0] - p[0])];
    },
  };
}

/** Round the island, against the clock, as everywhere where people drive on the right. */
function makeRing(a: Lane, b: Lane): Turn {
  const from = quarter(-a.dx, -a.dy) - 1;
  let to = quarter(b.dx, b.dy) + 1;
  while (to >= from) to -= 16;
  const ring = Array.from({ length: from - to + 1 }, (_, i): [number, number] => {
    const [x, y] = ROSE[(from - i + 32) % 16];
    return [a.x + x * RING, a.y + y * RING];
  });
  const way = along([[a.x1, a.y1], ...ring, [b.x0, b.y0]]);
  return { ...way, ring: { from, to, start: dist(ring[0][0] - a.x1, ring[0][1] - a.y1) } };
}

function makeTurn(a: Lane, b: Lane): Turn {
  if (a.round) return makeRing(a, b);
  const { x1: ax, y1: ay } = a;
  const { x0: bx, y0: by } = b;
  if (a.axis === b.axis) {
    const len = dist(bx - ax, by - ay);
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
  const ends = [0];
  for (let i = 1, p = point(0); i <= 12; i++) {
    const q = point(i / 12);
    len += dist(q[0] - p[0], q[1] - p[1]);
    ends.push(len);
    p = q;
  }
  const even = (s: number) => {
    const i = Math.max(1, ends.findIndex((e) => e >= s));
    return s >= len ? len : ((i - 1 + (s - ends[i - 1]) / (ends[i] - ends[i - 1])) / 12) * len;
  };
  return { len, at: (s) => point(Math.min(1, s / len)), even };
}

/** Where two ways over one junction come together, as distances from the start of each street. Null when they never do. */
export function crossing(a: Lane, aNext: Lane, b: Lane, bNext: Lane): [number, number] | null {
  const [ta, tb] = [turn(a, aNext), turn(b, bNext)];
  const steps = 16;
  let near = 0.3;
  let at: [number, number] | null = null;
  for (let i = 0; i <= steps; i++) {
    const [ax, ay] = ta.at((ta.len * i) / steps);
    for (let k = 0; k <= steps; k++) {
      const [bx, by] = tb.at((tb.len * k) / steps);
      const d = dist(ax - bx, ay - by);
      if (d >= near) continue;
      near = d;
      at = [a.len + (ta.len * i) / steps, b.len + (tb.len * k) / steps];
    }
  }
  return at;
}
