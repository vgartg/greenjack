import type { Axis } from '../city/map';
import { greenAhead } from '../city/pilot';
import type { Game } from '../game';
import { CARS, towns, waysOf, type Setup } from '../sandbox';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

/** Orders for the whole town that go on until they are taken back. */
export interface Orders {
  wave: boolean;
  jam: boolean;
  off: boolean;
}

export const noOrders = (): Orders => ({ wave: false, jam: false, off: false });

/** Carried out again and again: a light forgets an order after some seconds. */
export function carryOut(game: Game, orders: Orders) {
  const { world } = game;
  world.off = orders.off;
  // The wave comes first, or the two would switch the same light to and fro.
  const busy = orders.wave && world.running ? greenAhead(world, game.map.routeLanes(game.route), 7, (id: string, axis: Axis) => void world.force(id, axis)) : null;
  if (orders.jam) for (const [id, s] of world.signals) if (!busy?.has(id) && (s.hold < 2 || s.light('NS') === 'red')) world.force(id, 'NS');
}

interface Acts {
  onSetup: (change: Partial<Setup>) => void;
  onOrder: (order: keyof Orders) => void;
  onBack: () => void;
}

/** What can be set up, in place of the task. */
export function freeView(setup: Setup, orders: Orders, { onSetup, onOrder, onBack }: Acts): HTMLElement {
  const choice = <T>(name: string, now: T, list: readonly (readonly [T, string])[], pick: (v: T) => void) =>
    h(
      'div',
      { class: 'setup', role: 'group', 'aria-label': name },
      h('span', {}, name),
      h('div', {}, ...list.map(([v, text], i) => h('button', { type: 'button', 'data-key': `${name}-${i}`, 'aria-pressed': String(v === now), onclick: () => pick(v) }, text))),
    );
  const order = (key: keyof Orders, name: string, text: string) => h('button', { type: 'button', class: 'order', 'data-key': key, 'aria-pressed': String(orders[key]), onclick: () => onOrder(key) }, h('b', {}, name), h('small', {}, text));
  const city = towns.find((c) => c.id === setup.city)!;
  return h(
    'div',
    { class: 'task free' },
    h('h2', {}, t(S.free)),
    h('p', { class: 'brief' }, t(S.freeText)),
    choice(t(S.freeTown), setup.city, towns.map((c) => [c.id, t(c.name)] as const), (city) => onSetup({ city })),
    choice(t(S.freeLight), setup.light, [['day', t(S.freeDay)], ['dusk', t(S.freeDusk)], ['night', t(S.freeNight)]] as const, (light) => onSetup({ light })),
    choice(t(S.freeCars), setup.traffic, [[CARS[0], t(S.freeFew)], [CARS[1], t(S.freeUsual)], [CARS[2], t(S.freeMany)]] as [number, string][], (traffic) => onSetup({ traffic })),
    choice(t(S.freePatrols), setup.patrols, [[0, t(S.freeNone)], [1, '1'], [2, '2'], [3, '3']] as [number, string][], (patrols) => onSetup({ patrols })),
    h('h3', {}, t(S.freeOrders)),
    h('div', { class: 'orders' }, order('wave', t(S.freeWave), t(S.freeWaveText)), order('jam', t(S.freeJam), t(S.freeJamText)), order('off', t(S.freeOff), t(S.freeOffText))),
    h('p', { class: 'note' }, t(S.freeHow)),
    h(
      'p',
      { class: 'keys-row' },
      h('button', { type: 'button', class: 'key', 'data-key': 'way', onclick: () => onSetup({ way: (setup.way + 1) % waysOf(city) }) }, `${t(S.freeWay)} (${setup.way + 1}/${waysOf(city)})`),
      h('button', { type: 'button', class: 'mini', onclick: onBack }, t(S.freeBack)),
    ),
  );
}
