import { nodes, routeLanes, type Axis } from '../city/map';
import type { Game } from '../game';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

/** The route pulled straight: one lamp per junction, as the orange car will see it. */
export class Strip {
  readonly el = h('div', { class: 'strip', role: 'group' });
  private car = h('span', { class: 'dot', 'aria-hidden': 'true' });
  private stops: HTMLButtonElement[] = [];
  private shown: string[] = [];
  private game!: Game;

  constructor(private onPick: (id: string, axis: Axis) => void) {}

  show(game: Game) {
    this.game = game;
    this.shown = [];
    this.stops = game.needs.map(({ id, axis }) => {
      const b = h('button', { type: 'button', onclick: () => this.onPick(id, axis) }, h('i', {}), h('span', {}, id));
      return b;
    });
    this.el.setAttribute('aria-label', t(S.route));
    this.el.replaceChildren(
      h('b', {}, 'A'),
      h('div', { class: 'line' }, ...this.stops, this.car),
      h('b', {}, t({ en: 'B', ru: 'Б' })),
    );
  }

  update() {
    const { world, needs, mission } = this.game;
    needs.forEach(({ id, axis }, i) => {
      const s = world.signals.get(id)!;
      const light = s.light(axis);
      const left = s.forced && s.stage === 'green' ? Math.ceil(s.hold) : 0;
      const key = `${light}${left}`;
      if (this.shown[i] === key) return;
      this.shown[i] = key;
      const b = this.stops[i];
      b.dataset.light = light;
      b.firstElementChild!.textContent = left ? String(left) : '';
      b.setAttribute('aria-label', fill(t(S.stop), { id, light: t(S[light]) }));
    });
    const { car } = world;
    this.car.hidden = !car;
    if (!car) return;
    // Lane n runs from stop n - 1 to stop n; stops sit in the middle of equal cells.
    const lanes = routeLanes(mission.route);
    const i = lanes.indexOf(car.lane);
    const at = car.inTurn ? 1 : car.s / car.lane.len;
    const cell = 100 / needs.length;
    const from = i === 0 ? 0 : (i - 0.5) * cell;
    const to = nodes.get(car.lane.to)!.gate ? 100 : (i + 0.5) * cell;
    this.car.style.left = `${from + (to - from) * at}%`;
  }
}
