import type { CityMap, Lane } from './map';
import type { Car } from './traffic';

const none = new Set<string>();

/** The first turn on the shortest way to a node, without turning round and without closed lanes. */
export function toward(map: CityMap, lane: Lane, goal: string, closed: ReadonlySet<string> = none): Lane | null {
  const gate = map.nodes.get(goal)?.gate;
  const usable = (l: Lane) => !closed.has(l.key) && (!map.nodes.get(l.to)!.gate || (gate && l.to === goal));
  const out = map.lanesFrom.get(lane.to)!.filter((l) => l.to !== lane.from && usable(l));
  const dist = new Map<string, number>([[lane.to, 0]]);
  const first = new Map<string, Lane>();
  const queue = [lane.to];
  const done = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => dist.get(a)! - dist.get(b)!);
    const at = queue.shift()!;
    if (at === goal) break;
    if (done.has(at)) continue;
    done.add(at);
    for (const l of at === lane.to ? out : map.lanesFrom.get(at)!.filter(usable)) {
      const d = dist.get(at)! + l.len + 2;
      if (d >= (dist.get(l.to) ?? Infinity)) continue;
      dist.set(l.to, d);
      first.set(l.to, at === lane.to ? l : first.get(at)!);
      queue.push(l.to);
    }
  }
  return first.get(goal) ?? out[0] ?? map.lanesFrom.get(lane.to)!.find((l) => l.to !== lane.from) ?? null;
}

/**
 * Where a patrol at the end of `lane` should turn to reach the car. It heads for the
 * junction in front of the car and comes at it from the other side, or follows behind it.
 */
export function hunt(map: CityMap, lane: Lane, target: Car, closed: ReadonlySet<string> = none): Lane | null {
  const on = target.inTurn && target.next ? target.next : target.lane;
  if (lane.to !== on.to) return toward(map, lane, on.to, closed);
  const headOn = map.lanes.get(`${on.to}>${on.from}`);
  // Coming from behind there is no turning round: go where the car goes.
  if (headOn && on.from !== lane.from && !closed.has(headOn.key)) return headOn;
  return (target.inTurn ? null : target.next) ?? toward(map, lane, on.to, closed);
}

/** The closest way off the map. */
export function exitFor(map: CityMap, x: number, y: number): string {
  return map.gates.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)).id;
}
