import type { Run } from '../src/city/world';
import type { Tool } from '../src/city/gear';
import { inside } from '../src/city/nodes';
import type { Axis } from '../src/city/map';
import { greenAhead } from '../src/city/pilot';
import type { Game } from '../src/game';

const DT = 1 / 30;

/** A hand that gives an order, waits for the light to change, and does not hammer. */
export function hand(game: Game): (id: string, axis: Axis) => void {
  const last = new Map<string, [at: number, axis: Axis]>();
  return (id, axis) => {
    const was = last.get(id);
    if (was && was[1] === axis && game.now - was[0] < 76) return;
    // An order that was not taken is given again.
    if (game.fire('light', id, axis) === 'done') last.set(id, [game.now, axis]);
  };
}

/** `at` is a place on the route: 2.5 is the middle of the third street. Below zero: seconds before the start. */
export type Step = [at: number, tool: Exclude<Tool, 'light'>, id: string];

/** Follows a plan made in advance, the same one whatever the traffic does. `lead` above zero uses the lights too. In an ambush `lure` comes first, by the place of the others on their own way. */
export function follow(game: Game, plan: Step[], lead = 0, lure: Step[] = []): Run {
  const { world } = game;
  const lanes = game.map.routeLanes(game.route);
  const todo = [...plan].sort((a, b) => a[0] - b[0]);
  const act = (now: number) => {
    // Somebody who is told "not now" tries again.
    const i = todo.findIndex(([at]) => at <= now);
    if (i < 0) return;
    if (game.fire(todo[i][1], todo[i][2]) !== 'busy') todo.splice(i, 1);
  };
  const before = [...lure];
  const early = Math.max(0, ...plan.map(([at]) => -at));
  for (let t = -early; t < 0; t += DT) {
    act(t - 0.001);
    world.step(DT);
  }
  let place = 0;
  return drive(game, lead, lead > 0, () => {
    const { prey } = world;
    const [first] = prey?.cars ?? [];
    const there = first && world.run.state === 'luring' ? prey!.trail.length - 1 + (first.inTurn ? 1 : first.s / first.lane.len) : -1;
    const i = before.findIndex(([at]) => at <= there);
    if (i >= 0 && game.fire(before[i][1], before[i][2]) !== 'busy') before.splice(i, 1);
    const { car } = world;
    if (car) place = lanes.indexOf(car.lane) + (car.inTurn ? 1 : car.s / car.lane.len);
    if (world.run.state === 'driving') act(place);
  });
}

/** What anybody would do who reads what is on the map. */
function mind(game: Game) {
  const { watchers } = game.world;
  if (watchers.trace !== null && watchers.trace < 20) game.relay(watchers.nodes.find((n) => !inside(n.ip, watchers.nets))!.id);
  if (watchers.locked) game.again();
}

/**
 * Drives one attempt like a careful player would: looks `lead` seconds ahead
 * and gives green to the junctions the car is about to reach. In a chase it also
 * turns the lights against the patrols, which `block` can switch off.
 */
export function drive(game: Game, lead: number, block = true, each?: () => void): Run {
  const aim = hand(game);
  const lanes = game.map.routeLanes(game.route);
  const { world } = game;
  game.launch();
  for (let step = 0; world.running && step < 120 / DT; step++) {
    world.step(DT);
    if (step % 8) continue;
    mind(game);
    each?.();
    if (!lead || world.run.state === 'luring') continue;
    const busy = greenAhead(world, lanes, lead, aim);
    if (!block) continue;
    // Shut the road in front of every patrol, unless the car needs that light itself.
    for (const { lane, inTurn, s } of world.patrols) {
      const signal = world.signals.get(lane.to);
      if (!signal || inTurn || busy.has(lane.to) || lane.len - s < 1) continue;
      const across = lane.axis === 'NS' ? 'EW' : 'NS';
      if (signal.light(lane.axis) === 'red' && signal.forced && signal.hold > 2) continue;
      aim(lane.to, across);
    }
  }
  return world.run;
}
