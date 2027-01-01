import type { Camera } from '../city/gear';
import { seat } from './motion';
import { LASTS, TAPE } from '../city/world';
import type { Game } from '../game';
import type { Board } from './board';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

/** What one camera sees, in tiles: the circle on the map with a little around it. */
const WIDE = 8.4;
const HIGH = 5.25;
/** Pictures per second, like the cheap cameras they are. */
const RATE = 8;
const FRAMES = TAPE * RATE;
const SIZE = [480, 300] as const;
/** What is kept of a recording is smaller. */
const KEPT = [320, 200] as const;

interface Monitor {
  camera: Camera;
  el: HTMLButtonElement;
  screen: HTMLCanvasElement;
  state: HTMLElement;
  /** The last seconds, one after another in a ring. */
  tape: HTMLCanvasElement[];
  at: number;
  kept: number;
  /** Where the recording has got to. */
  play: number;
  shown: string;
  /** The picture with the car on it stays until the next start. */
  frozen: boolean;
}

/** The wall of monitors the operators sit in front of. */
export class Wall {
  readonly el = h('div', { class: 'wall' });
  private grid = h('div', { class: 'screens' });
  private note = h('p', {});
  private monitors: Monitor[] = [];
  private game!: Game;
  private since = 0;
  private last: HTMLCanvasElement | null = null;

  constructor(
    private board: Board,
    private onFire: (id: string) => void,
  ) {
    this.el.append(this.grid, this.note);
  }

  /** Any cameras in this mission? */
  get used() {
    return this.monitors.length > 0;
  }

  show(game: Game, keep = false) {
    this.game = game;
    const { cameras } = game.world.gear;
    const before = this.monitors;
    this.monitors = cameras.map((camera) => this.monitor(camera, (keep && before.find((m) => m.camera.id === camera.id)) || null));
    // The wall has four monitors, whatever hangs in the town.
    this.grid.replaceChildren(...this.monitors.map((m) => m.el), ...Array.from({ length: Math.max(0, 4 - cameras.length) }, () => h('i', {})));
  }

  private monitor(camera: Camera, old: Monitor | null): Monitor {
    const screen = old?.screen ?? h('canvas', { width: SIZE[0], height: SIZE[1], 'aria-hidden': 'true' });
    const state = h('span', {});
    const unmarked = !!this.game.mission.gear?.unmarked;
    const label = fill(t(unmarked ? S.wallNowhere : S.wallPlace), { id: camera.id, at: camera.at });
    const el = h('button', { type: 'button', 'aria-label': label, title: label, onclick: () => this.onFire(camera.id) }, screen, h('b', {}, camera.id, h('small', {}, unmarked ? '?' : camera.at)), state);
    const tape = old?.tape ?? Array.from({ length: FRAMES }, () => h('canvas', { width: KEPT[0], height: KEPT[1] }));
    return { camera, el, screen, state, tape, at: old?.at ?? 0, kept: old?.kept ?? 0, play: 0, shown: '', frozen: old?.frozen ?? false };
  }

  /** Somebody has looked at the picture and knows the car. */
  freeze(id: string) {
    for (const m of this.monitors) m.frozen = m.camera.id === id;
  }

  thaw() {
    for (const m of this.monitors) m.frozen = false;
  }

  /** Every frame, seen or not: a recording is made of what was there before. */
  update(dt: number, time: number, visible: boolean) {
    if (!this.used) return;
    // The world may have started again with cameras of its own.
    const { cameras } = this.game.world.gear;
    this.monitors.forEach((m, i) => (m.camera = cameras[i]));
    this.since += dt;
    if (this.since >= 1 / RATE) {
      this.since %= 1 / RATE;
      for (const m of this.monitors) this.tick(m, time, visible);
    }
    if (!visible) return;
    const text = t(this.game.owns('camera') ? S.wallNote : this.game.world.gear.cameras.every((c) => c.sealed) ? S.wallSealed : S.wallLocked);
    if (this.note.textContent !== text) this.note.textContent = text;
  }

  private tick(m: Monitor, time: number, visible: boolean) {
    const { camera } = m;
    if (m.frozen) return this.label(m, 'spotted', t(S.spotted));
    const g = m.screen.getContext('2d')!;
    if (camera.left) {
      // Round and round from the oldest picture on.
      const from = m.kept < FRAMES ? 0 : m.at;
      const n = m.play++ % Math.max(1, m.kept);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (m.kept) g.drawImage(m.tape[(from + n) % FRAMES], 0, 0, SIZE[0], SIZE[1]);
      if (visible) this.overlay(g, m, time, n === 0);
      return this.label(m, 'tape', `${t(S.tape)} ${Math.ceil(camera.left)}`);
    }
    m.play = 0;
    const { x, y } = camera;
    this.board.glimpse(g, x, y, WIDE, HIGH, SIZE[0] / WIDE, time);
    const copy = m.tape[m.at].getContext('2d')!;
    copy.drawImage(m.screen, 0, 0, KEPT[0], KEPT[1]);
    m.at = (m.at + 1) % FRAMES;
    m.kept = Math.min(FRAMES, m.kept + 1);
    if (visible) this.overlay(g, m, time, false);
    this.label(m, camera.seen ? 'spotted' : '', t(camera.seen ? S.spotted : S.live));
  }

  private label(m: Monitor, kind: string, text: string) {
    const shown = `${kind}|${text}`;
    if (shown === m.shown) return;
    m.shown = shown;
    m.el.className = kind;
    m.state.textContent = text;
    m.el.style.setProperty('--left', String(m.camera.left / LASTS.camera));
  }

  /** What the tube and the cable add: a tint, lines, a dark rim, the time. */
  private overlay(g: CanvasRenderingContext2D, { camera }: Monitor, time: number, jump: boolean) {
    const [w, high] = SIZE;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.last) this.last = glass();
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = 'rgba(128, 128, 128, .45)';
    g.fillRect(0, 0, w, high);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = camera.left ? 'rgba(90, 170, 230, .13)' : 'rgba(120, 210, 150, .1)';
    g.fillRect(0, 0, w, high);
    g.drawImage(this.last, 0, 0);
    const band = ((time * 46) % (high + 80)) - 80;
    g.fillStyle = 'rgba(255, 255, 255, .045)';
    g.fillRect(0, band, w, 60);
    if (jump) {
      // Where the end of the tape meets its beginning.
      g.drawImage(g.canvas, 0, 90, w, 26, 14, 90, w, 26);
      g.fillStyle = 'rgba(255, 255, 255, .16)';
      g.fillRect(0, 90, w, 26);
    }
    const { car } = this.game.world;
    if (!camera.seen || !car) return;
    const [cx, cy] = seat(car);
    const k = w / WIDE;
    const [x, y] = [(cx - camera.x + WIDE / 2) * k, (cy - camera.y + HIGH / 2) * k];
    g.strokeStyle = '#ff4a36';
    g.lineWidth = 4;
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      g.beginPath();
      g.moveTo(x + sx * 46, y + sy * 26);
      g.lineTo(x + sx * 46, y + sy * 46);
      g.lineTo(x + sx * 26, y + sy * 46);
      g.stroke();
    }
  }
}

function glass() {
  const [w, high] = SIZE;
  const c = h('canvas', { width: w, height: high });
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(4, 10, 10, .2)';
  for (let y = 0; y < high; y += 4) g.fillRect(0, y, w, 1.6);
  const rim = g.createRadialGradient(w / 2, high / 2, high * 0.45, w / 2, high / 2, w * 0.62);
  rim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rim.addColorStop(1, 'rgba(0, 0, 0, .62)');
  g.fillStyle = rim;
  g.fillRect(0, 0, w, high);
  return c;
}
