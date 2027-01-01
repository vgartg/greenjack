import type { Hit } from './devices';
import type { Game } from '../game';
import { h } from './dom';
import { t } from './i18n';
import type { Placed } from '../city/places';
import { fill, S } from './strings';

const badge = ({ letter, place }: Placed) => h('b', { title: t(place.name) }, letter);

/** The route pulled straight: one lamp per junction, as the orange car will see it. */
export class Strip {
  readonly el = h('div', { class: 'strip', role: 'group' });
  private car = h('span', { class: 'dot', 'aria-hidden': 'true' });
  private stops: HTMLButtonElement[] = [];
  private eyes: [el: HTMLElement, id: string][] = [];
  private shown: string[] = [];
  /** Every junction on the way. A roundabout has a place here too, but no light. */
  private nodes: string[] = [];
  private game!: Game;

  constructor(private onPick: (hit: Hit) => void) {}

  show(game: Game) {
    this.game = game;
    this.shown = [];
    this.nodes = game.route.slice(1, -1);
    this.stops = game.needs.map(({ id, axis }) => {
      const b = h('button', { type: 'button', 'data-ref': id, onclick: () => this.onPick({ tool: 'light', id, axis }) }, h('i', {}), h('span', {}, id));
      return b;
    });
    this.el.setAttribute('aria-label', t(S.route));
    const [first, ...rest] = game.places;
    const last = rest.pop()!;
    const stops = rest.map((p) => {
      const b = badge(p);
      b.style.left = `${this.percent(game.map.routeLanes(game.route).indexOf(p.lane), p.s / p.lane.len)}%`;
      return b;
    });
    this.eyes = this.cameras().map(([id, at]) => {
      const e = h('em', { title: fill(t(S.eyeHere), { id }) }, id);
      e.style.left = `${at}%`;
      return [e, id];
    });
    this.el.replaceChildren(
      badge(first),
      h('div', { class: 'line' }, ...this.nodes.map((id) => this.stops[game.needs.findIndex((n) => n.id === id)] ?? h('span', { class: 'ring', role: 'img', 'aria-label': t(S.roundabout), title: t(S.roundabout) })), ...stops, ...this.eyes.map(([e]) => e), this.car),
      badge(last),
    );
  }

  /** Cameras that look at the way, and where on it. Those nobody has on the plan are left out. */
  private cameras(): [id: string, at: number][] {
    const { mission, world, route } = this.game;
    if (mission.gear?.unmarked) return [];
    return world.gear.cameras.flatMap(({ id, at }): [string, number][] => {
      const [a, b = a] = at.split(':');
      const i = route.findIndex((n, k) => (a === b ? n === a : [a, b].includes(n) && [a, b].includes(route[k + 1])));
      return i < 0 ? [] : [[id, this.percent(i, a === b ? 0 : 0.5)]];
    });
  }

  update() {
    const { world, needs, route, map } = this.game;
    for (const [el, id] of this.eyes) el.classList.toggle('blind', !!world.gear.cameras.find((c) => c.id === id)?.left);
    needs.forEach(({ id, axis }, i) => {
      const s = world.signals.get(id)!;
      const dark = world.traffic.dark.has(id);
      const light = dark ? 'dark' : s.light(axis);
      const left = s.forced && s.stage === 'green' ? Math.ceil(s.hold) : 0;
      const key = `${light}${left}`;
      if (this.shown[i] === key) return;
      this.shown[i] = key;
      const b = this.stops[i];
      b.dataset.light = light;
      b.firstElementChild!.textContent = left ? String(left) : '';
      b.setAttribute('aria-label', fill(t(S.stop), { id, light: t(dark ? S.off : S[light as 'red']) }));
    });
    const { car } = world;
    this.car.hidden = !car;
    if (!car) return;
    const i = map.routeLanes(route).indexOf(car.lane);
    this.car.style.left = `${this.percent(i, car.inTurn ? 1 : car.s / car.lane.len)}%`;
  }

  /** Lane n runs from stop n - 1 to stop n; stops sit in the middle of equal cells. */
  private percent(i: number, at: number): number {
    const cell = 100 / this.nodes.length;
    const from = i === 0 ? 0 : (i - 0.5) * cell;
    const to = i === this.nodes.length ? 100 : (i + 0.5) * cell;
    return from + (to - from) * at;
  }
}
