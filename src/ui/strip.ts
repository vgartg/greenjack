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
  private shown: string[] = [];
  private game!: Game;

  constructor(private onPick: (hit: Hit) => void) {}

  show(game: Game) {
    this.game = game;
    this.shown = [];
    this.stops = game.needs.map(({ id, axis }) => {
      const b = h('button', { type: 'button', 'data-ref': id, onclick: () => this.onPick({ tool: 'light', id, axis }) }, h('i', {}), h('span', {}, id));
      return b;
    });
    this.el.setAttribute('aria-label', t(S.route));
    const [first, ...rest] = game.places;
    const last = rest.pop()!;
    const stops = rest.map((p) => {
      const b = badge(p);
      b.style.left = `${this.percent(game.map.routeLanes(game.mission.route).indexOf(p.lane), p.s / p.lane.len)}%`;
      return b;
    });
    this.el.replaceChildren(
      badge(first),
      h('div', { class: 'line' }, ...this.stops, ...stops, this.car),
      badge(last),
    );
  }

  update() {
    const { world, needs, mission, map } = this.game;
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
    const i = map.routeLanes(mission.route).indexOf(car.lane);
    this.car.style.left = `${this.percent(i, car.inTurn ? 1 : car.s / car.lane.len)}%`;
  }

  /** Lane n runs from stop n - 1 to stop n; stops sit in the middle of equal cells. */
  private percent(i: number, at: number): number {
    const cell = 100 / this.game.needs.length;
    const from = i === 0 ? 0 : (i - 0.5) * cell;
    const to = i === this.game.needs.length ? 100 : (i + 0.5) * cell;
    return from + (to - from) * at;
  }
}
