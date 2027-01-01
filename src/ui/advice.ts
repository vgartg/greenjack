import { toolsOf } from '../city/gear';
import type { RunState } from '../city/world';
import type { Game } from '../game';
import { S } from './strings';

/** What to do differently next time. It never names a thing that the mission does not let the player use. */
export function advice({ mission, world, access, owns }: Game, state: RunState, at = '') {
  const tools = toolsOf(mission);
  const lights = tools.includes('light');
  const helpless = mission.gear && !mission.gear.detour && !mission.gear.lights ? S.gearHelpless : S.stoppedLocked;
  switch (state) {
    case 'seen': {
      const camera = world.gear.cameras.find((c) => c.id === at);
      if (camera?.sealed) return S.seenAround;
      if (!owns('camera')) return mission.gear!.detour ? S.seenLocked : S.gearHelpless;
      return S.seenText;
    }
    case 'stopped':
      return access && owns('light') ? S.stoppedText : lights ? S.stoppedLocked : helpless;
    case 'caught':
      return !access ? helpless : mission.gear?.stunt?.kind === 'jump' ? S.jumpCaught : mission.gear?.stunt ? S.caughtText : mission.gear ? S.gearCaught : S.caughtText;
    case 'missed':
      return !access ? helpless : mission.gear?.stunt ? S.haulMissedText : S.missedText;
    case 'late':
      return !access ? helpless : mission.gear?.stunt ? S.towLate : tools.every((x) => x === 'camera') ? S.lateWaiting : S.lateText;
    case 'followed':
      return !access ? helpless : mission.gear?.stunt ? S.jumpFollowed : S.followedText;
    case 'crashed':
      return S.crashedText;
    case 'noticed':
      return lights ? S.noticedText : S.noticedGear;
    default:
      return access ? (lights ? S.luckyIdle : S.luckyIdleGear) : lights ? S.luckyText : S.luckyGear;
  }
}
