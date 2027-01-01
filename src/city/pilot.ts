import type { Axis, Lane } from './map';
import type { World } from './world';

/** Gives green to the junctions the car will reach within `lead` seconds, and to no others. Returns them. */
export function greenAhead(world: World, lanes: Lane[], lead: number, aim: (id: string, axis: Axis) => void): Set<string> {
  const busy = new Set<string>();
  const { car } = world;
  const at = car ? lanes.indexOf(car.lane) : 0;
  let ahead = (world.run.state === 'countdown' ? world.run.t * 2.2 : 0) - (car?.inTurn ? 0 : (car?.s ?? 0));
  for (let i = at + (car?.inTurn ? 1 : 0); i < lanes.length - 1; i++) {
    ahead += lanes[i].len + (i > at ? 2 : 0);
    const eta = ahead / 2.2;
    if (eta > lead) break;
    const { to, axis } = lanes[i];
    const signal = world.signals.get(to);
    if (!signal) continue;
    busy.add(to);
    if (signal.forced && signal.hold > eta && signal.light(axis) !== 'red') continue;
    aim(to, axis);
  }
  return busy;
}
