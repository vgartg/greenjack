import { routeLanes } from '../src/city/map';
import type { Run } from '../src/city/world';
import type { Game } from '../src/game';

const DT = 1 / 30;

/**
 * Drives one attempt like a careful player would: looks `lead` seconds ahead
 * and gives green to the junctions the car is about to reach.
 */
export function drive(game: Game, lead: number): Run {
  const lanes = routeLanes(game.mission.route);
  const { world } = game;
  world.launch();
  for (let step = 0; world.running && step < 120 / DT; step++) {
    world.step(DT);
    if (step % 8) continue;
    const at = world.car ? lanes.indexOf(world.car.lane) : 0;
    let ahead = (world.run.state === 'countdown' ? world.run.t * 2.2 : 0) - (world.car?.inTurn ? 0 : (world.car?.s ?? 0));
    for (let i = at + (world.car?.inTurn ? 1 : 0); i < lanes.length - 1; i++) {
      ahead += lanes[i].len + (i > at ? 2 : 0);
      const eta = ahead / 2.2;
      if (eta > lead) break;
      const signal = world.signals.get(lanes[i].to)!;
      const { axis } = lanes[i];
      if (signal.forced && signal.hold > eta) continue;
      game.aim(lanes[i].to, axis);
    }
  }
  return world.run;
}
