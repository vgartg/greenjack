import type { Run } from '../src/city/world';
import type { Tool } from '../src/city/gear';
import type { Game } from '../src/game';

const DT = 1 / 30;

/** `at` is a place on the route: 2.5 is the middle of the third street. Below zero: seconds before the start. */
export type Step = [at: number, tool: Exclude<Tool, 'light'>, id: string];

/** Follows a plan made in advance, the same one whatever the traffic does. `lead` above zero uses the lights too. */
export function follow(game: Game, plan: Step[], lead = 0): Run {
  const { world } = game;
  const lanes = game.map.routeLanes(game.mission.route);
  const todo = [...plan].sort((a, b) => a[0] - b[0]);
  const act = (now: number) => {
    // Somebody who is told "not now" tries again.
    const i = todo.findIndex(([at]) => at <= now);
    if (i < 0) return;
    if (game.fire(todo[i][1], todo[i][2]) !== 'busy') todo.splice(i, 1);
  };
  const early = Math.max(0, ...plan.map(([at]) => -at));
  for (let t = -early; t < 0; t += DT) {
    act(t - 0.001);
    world.step(DT);
  }
  let place = 0;
  return drive(game, lead, lead > 0, () => {
    const { car } = world;
    if (car) place = lanes.indexOf(car.lane) + (car.inTurn ? 1 : car.s / car.lane.len);
    if (world.run.state === 'driving') act(place);
  });
}

/**
 * Drives one attempt like a careful player would: looks `lead` seconds ahead
 * and gives green to the junctions the car is about to reach. In a chase it also
 * turns the lights against the patrols, which `block` can switch off.
 */
export function drive(game: Game, lead: number, block = true, each?: () => void): Run {
  const lanes = game.map.routeLanes(game.mission.route);
  const { world } = game;
  world.launch();
  for (let step = 0; world.running && step < 120 / DT; step++) {
    world.step(DT);
    if (step % 8) continue;
    each?.();
    if (!lead) continue;
    const busy = new Set<string>();
    const at = world.car ? lanes.indexOf(world.car.lane) : 0;
    let ahead = (world.run.state === 'countdown' ? world.run.t * 2.2 : 0) - (world.car?.inTurn ? 0 : (world.car?.s ?? 0));
    for (let i = at + (world.car?.inTurn ? 1 : 0); i < lanes.length - 1; i++) {
      ahead += lanes[i].len + (i > at ? 2 : 0);
      const eta = ahead / 2.2;
      if (eta > lead) break;
      const signal = world.signals.get(lanes[i].to)!;
      const { axis } = lanes[i];
      busy.add(lanes[i].to);
      if (signal.forced && signal.hold > eta && signal.light(axis) !== 'red') continue;
      game.aim(lanes[i].to, axis);
    }
    if (!block) continue;
    // Shut the road in front of every patrol, unless the car needs that light itself.
    for (const { lane, inTurn, s } of world.patrols) {
      const signal = world.signals.get(lane.to);
      if (!signal || inTurn || busy.has(lane.to) || lane.len - s < 1) continue;
      const across = lane.axis === 'NS' ? 'EW' : 'NS';
      if (signal.light(lane.axis) === 'red' && signal.forced && signal.hold > 2) continue;
      game.aim(lane.to, across);
    }
  }
  return world.run;
}
