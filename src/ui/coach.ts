import type { Game } from '../game';
import type { Axis } from '../city/map';
import { h, refs } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';
import { paint } from './field';

/** Where a newcomer is in the first minute. */
export type Stage = 'send' | 'drive' | 'road' | 'home';

export const FIRST = `curl -H "X-Api-Key: day-shift" -d '{"phase":"EW"}' http://signals.veresk.test/api/signals/M-15`;

/** The junction that needs a click now: red for the car, and close enough for the order to hold until it is there. */
export function nextClick(game: Game): { id: string; axis: Axis } | null {
  const { world, needs, map, route } = game;
  const { run, car } = world;
  if (!world.running) return null;
  const lanes = map.routeLanes(route);
  const at = car ? lanes.indexOf(car.lane) : 0;
  let ahead = (run.state === 'countdown' ? run.t * 2.2 : 0) - (car && !car.inTurn ? car.s : 0);
  for (let i = at + (car?.inTurn ? 1 : 0); i < lanes.length - 1; i++) {
    ahead += lanes[i].len + (i > at ? 2 : 0);
    const eta = ahead / 2.2;
    if (eta > 9) return null;
    const signal = world.signals.get(lanes[i].to)!;
    if (signal.forced && signal.hold > eta && signal.light(lanes[i].axis) !== 'red') continue;
    // Already on its way to green after a click.
    if (signal.forced && signal.hold > 8) continue;
    return needs.find((n) => n.id === lanes[i].to)!;
  }
  return null;
}

interface Acts {
  onSend: () => void;
  onDrive: () => void;
  onSkip: () => void;
  /** Somebody with experience picks a town. */
  onChoose: () => void;
}

/** One thing to do at a time. What it was is told at the end. */
export function coachView(stage: Stage, failed: boolean, { onSend, onDrive, onSkip, onChoose }: Acts): HTMLElement {
  const skip = h('button', { type: 'button', class: 'mini', onclick: onSkip }, t(S.coachSkip));
  if (stage === 'send') {
    return h('div', { class: 'task coach' }, h('h2', {}, t(S.coach1)), h('p', { class: 'brief' }, ...refs(t(S.coach1Text))), h('pre', { class: 'order-line' }, ...paint(FIRST)), h('p', { class: 'keys-row' }, h('button', { type: 'button', class: 'key big', onclick: onSend }, t(S.coachSend)), skip), h('p', { class: 'versed' }, `${t(S.coachVersed)} `, h('button', { type: 'button', class: 'mini', onclick: onChoose }, t(S.coachChoose))));
  }
  if (stage === 'drive') {
    return h('div', { class: 'task coach' }, h('h2', {}, t(failed ? S.coachStopped : S.coach2)), h('p', { class: 'brief' }, t(failed ? S.coachAgain : S.coach2Text)), h('p', { class: 'keys-row' }, h('button', { type: 'button', class: 'key big', onclick: onDrive }, t(S.launch)), skip));
  }
  if (stage === 'road') return h('div', { class: 'task coach' }, h('h2', {}, t(S.coach3)), h('p', { class: 'brief now', role: 'status' }), h('p', { class: 'keys-row' }, skip));
  return h('div', { class: 'task coach' }, h('h2', {}, t(S.coach4)), h('p', { class: 'brief' }, t(S.coach4Text)), h('pre', { class: 'order-line' }, ...paint(FIRST)), h('p', { class: 'keys-row' }, h('button', { type: 'button', class: 'key', onclick: onSkip }, t(S.coachMore))));
}

/** The one line that changes while the car is on the road. */
export function coachLine(pane: HTMLElement, game: Game, click: { id: string } | null) {
  const line = pane.querySelector('.coach .now');
  if (!line) return;
  const ahead = game.world.ahead || game.route[1];
  const text = click ? fill(t(S.coachNow), { id: click.id }) : ahead.startsWith('M-') ? fill(t(S.coachWait), { id: ahead }) : '';
  if (line.textContent !== text) line.textContent = text;
  line.classList.toggle('hot', !!click);
}
