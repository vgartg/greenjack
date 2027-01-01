import { greenAhead } from '../city/pilot';
import type { Game } from '../game';
import type { Night } from './night';

/** How far ahead the attacker looks, in seconds. */
const LEAD = 7;
const EVERY = 8;

/** The attacker comes back: his requests go to the patched servers, and the lights do what the servers let him. */
export class Replay {
  private steps = 0;
  private lanes;

  constructor(
    private game: Game,
    private raid: Night['raid'],
  ) {
    this.lanes = game.map.routeLanes(game.mission.route);
    if (raid) raid.stage.onLight = (id, axis) => void game.world.force(id, axis);
    game.world.launch();
  }

  /** Before every step of the world. */
  step() {
    const { world } = this.game;
    if (this.raid && world.running && this.steps++ % EVERY === 0) greenAhead(world, this.lanes, LEAD, this.raid.turn);
  }
}
