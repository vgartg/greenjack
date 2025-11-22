import { Game } from '../game';
import { missions } from '../missions';
import { Board } from './board';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

const STEP = 1 / 30;

export class App {
  private game = new Game(missions[0]);
  private clock = 0;
  private last = 0;
  private board: Board;
  private launch = h('button', { type: 'button', class: 'launch', onclick: () => this.game.world.launch() });
  private status = h('p', { class: 'status' });

  constructor(root: HTMLElement) {
    this.board = new Board((id, axis) => {
      if (this.game.aim(id, axis)) this.board.ping(id);
    }, t(S.board));
    this.board.show(this.game);
    this.launch.textContent = t(S.launch);
    root.append(
      h('header', {}, h('div', { class: 'name' }, h('h1', {}, t(S.title)), h('p', {}, t(S.subtitle)))),
      h(
        'main',
        {},
        h(
          'section',
          { class: 'panel' },
          h('div', { class: 'frame' }, this.board.el),
          h('div', { class: 'controls' }, this.launch, this.status),
        ),
      ),
    );
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
  }

  private frame(now: number) {
    // A background tab must not fast-forward the city when it comes back.
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt;
    while (this.clock >= STEP) {
      this.game.world.step(STEP);
      this.clock -= STEP;
    }
    this.board.draw(dt, now / 1000);
    const { run, car, running } = this.game.world;
    this.launch.disabled = running;
    this.status.textContent =
      run.state === 'countdown'
        ? fill(t(S.countdown), { n: Math.ceil(run.t) })
        : car
          ? fill(t(S.driving), { id: car.lane.to })
          : '';
    requestAnimationFrame((next) => this.frame(next));
  }
}
