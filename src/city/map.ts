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

export interface Plan {
  cols: number[];
  rows: number[];
  /** Streets that do not exist, as pairs of neighbours: `M-11:M-12`. */
  missing?: string[];
  /** Junctions that do not exist. The streets run on to the next one. */
  gone?: string[];
  /** Gates that do not exist, for a side closed by the sea or a mountain. */
  closed?: string[];
}

// All distances are in board tiles. Every city fills the same board.
export const WIDTH = 51;
export const HEIGHT = 33;
export const ROAD_HALF = 0.8;
export const BOX = 1;
const LANE = 0.4;

export class CityMap {
  readonly nodes = new Map<string, Node>();
  readonly lanes = new Map<string, Lane>();
  readonly lanesFrom = new Map<string, Lane[]>();
  readonly streets: [Node, Node][] = [];
  readonly junctions: Node[];
  readonly gates: Node[];
  private missing: Set<string>;

  constructor(readonly plan: Plan) {
    const { cols, rows } = plan;
    const gone = new Set([...(plan.gone ?? []), ...(plan.closed ?? [])]);
    this.missing = new Set(plan.missing);
    const id = (r: number, c: number) => 'M-' + String(r * cols.length + c + 1).padStart(2, '0');
    const add = (name: string, x: number, y: number, gate: boolean) => {
      if (gone.has(name)) return;
      this.nodes.set(name, { id: name, x, y, gate });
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
    this.addLane(a, b);
    this.addLane(b, a);
  }

  private addLane(a: Node, b: Node) {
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

  /** Which axis each junction on the route has to show green for. */
  routeNeeds(route: string[]): { id: string; axis: Axis }[] {
    return this.routeLanes(route)
      .slice(0, -1)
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

function makeTurn(a: Lane, b: Lane): Turn {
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
  for (let i = 1, p = point(0); i <= 12; i++) {
    const q = point(i / 12);
    len += dist(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  return { len, at: (s) => point(Math.min(1, s / len)) };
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
