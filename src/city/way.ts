import type { CityMap } from './map';

/** Both directions of a street have one name here. */
export const streetOf = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/**
 * The shortest way from the first street to the last one that keeps away from some streets. The ends stay where they are:
 * the car leaves its door and arrives at its door. Null if there is no such way.
 */
export function wayRound(map: CityMap, route: string[], closed: ReadonlySet<string>): string[] | null {
  const [first, from] = route;
  const [to, last] = route.slice(-2);
  const cost = new Map<string, number>([[from, 0]]);
  const back = new Map<string, string>();
  const open = new Set([from]);
  const done = new Set<string>();
  while (open.size) {
    const at = [...open].reduce((a, b) => (cost.get(b)! < cost.get(a)! ? b : a));
    open.delete(at);
    done.add(at);
    if (at === to) break;
    for (const lane of map.lanesFrom.get(at)!) {
      if (lane.to === first || lane.to === last || done.has(lane.to) || map.nodes.get(lane.to)!.gate || closed.has(streetOf(lane.from, lane.to))) continue;
      const total = cost.get(at)! + lane.len + 2;
      if (total >= (cost.get(lane.to) ?? Infinity)) continue;
      cost.set(lane.to, total);
      back.set(lane.to, at);
      open.add(lane.to);
    }
  }
  if (!cost.has(to)) return null;
  const out = [to];
  while (out[0] !== from) out.unshift(back.get(out[0])!);
  return [first, ...out, last];
}

/** Could the car drive this instead? The same doors, real streets, no junction twice. */
export function fits(map: CityMap, route: string[], other: string[]): boolean {
  const n = other.length;
  return (
    n >= 4 && other[0] === route[0] && other[1] === route[1] && other[n - 2] === route[route.length - 2] && other[n - 1] === route[route.length - 1] &&
    new Set(other).size === n && other.slice(1, -1).every((id) => map.nodes.get(id)?.gate === false) && other.slice(1).every((to, i) => map.lanes.has(`${other[i]}>${to}`))
  );
}
