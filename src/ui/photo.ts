import { rng } from '../city/rng';
import type { Subject } from '../story/types';
import { getLang, t } from './i18n';
import { S } from './strings';

export interface Shot {
  subject: Subject;
  light: 'day' | 'dusk' | 'night';
  snow: boolean;
  seed: number;
  /** Printed into the corner, if the caption speaks of a time. */
  time?: string;
}

type G = CanvasRenderingContext2D;
type P = [x: number, y: number];
type View = 'street' | 'window' | 'balcony' | 'car';

export const SIZE: P = [960, 640];
const [W, H] = SIZE;
/** Half of the road and where the houses begin, in metres from the middle. */
const ROAD = 4.2;
const WALL = 7.4;
const FAR = 110;

const TONES = {
  day: { sky: ['#8fb0c4', '#dfe5e0'], road: '#6d7271', walk: '#a6a59b', dim: 1, lit: 0.04, shade: 'rgba(40, 46, 52, .3)' },
  dusk: { sky: ['#4b5074', '#e9a273'], road: '#4d4a54', walk: '#756c70', dim: 0.62, lit: 0.34, shade: 'rgba(26, 20, 44, .34)' },
  night: { sky: ['#0b1020', '#242a3e'], road: '#2b2f39', walk: '#3a3d47', dim: 0.38, lit: 0.26, shade: 'rgba(4, 6, 16, .4)' },
} as const;
const WALLS = ['#c9b79a', '#b98f6f', '#d4c9b4', '#9fa69b', '#b7a3a0', '#c4a35f', '#8f9ba6', '#d9d2c2', '#a87460'];
const PAINTS = ['#dfe2dd', '#3d4a58', '#8b2f28', '#6b7a6c', '#b9b3a4', '#2f5468'];

/** A colour under another light. */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * k)));
  // What is dark is a little blue.
  return `rgb(${r}, ${g}, ${Math.min(255, Math.round(b + (1 - Math.min(1, k)) * 14))})`;
}

/**
 * The picture a resident has sent to the paper: taken in a hurry, from a window, a balcony, a car or the pavement.
 * Everything is drawn in perspective from the eye of the one who holds the phone.
 */
export function paintPhoto(canvas: HTMLCanvasElement, shot: Shot) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const rnd = rng(shot.seed);
  const near = ['screen', 'door', 'garage', 'cabinet'].includes(shot.subject);
  const views: View[] = near || shot.subject === 'bridge' ? ['street'] : shot.subject === 'crowd' ? ['street', 'balcony'] : ['window', 'balcony', 'street', 'car', 'street'];
  const view = views[Math.floor(rnd() * views.length)];
  g.save();
  // Nobody holds a phone straight.
  g.translate(W / 2, H / 2);
  g.rotate((rnd() - 0.5) * 0.085);
  g.scale(1.1, 1.1);
  g.translate(-W / 2, -H / 2);
  new Scene(g, shot, view, rnd).paint();
  g.restore();
  finish(g, shot, rnd);
}

class Scene {
  private tone: (typeof TONES)['day' | 'dusk' | 'night'];
  private k: number;
  private f = W * 0.82;
  private hy: number;
  private vx: number;
  private eye: number;
  private cx: number;
  private glows: [x: number, y: number, r: number, colour: string, a: number][] = [];

  constructor(
    private g: G,
    private shot: Shot,
    private view: View,
    private rnd: () => number,
  ) {
    this.tone = TONES[shot.light];
    this.k = this.tone.dim;
    this.hy = H * { street: 0.47, window: 0.25, balcony: 0.29, car: 0.44 }[view];
    this.vx = W * (0.4 + rnd() * 0.2);
    this.eye = { street: 1.65, window: 8.5, balcony: 6.2, car: 1.25 }[view];
    this.cx = { street: 2.6, window: 5.2, balcony: 4.6, car: 2 }[view] * (rnd() < 0.3 && view !== 'car' ? -1 : 1);
  }

  private at(x: number, y: number, z: number): P {
    return [this.vx + (this.f * (x - this.cx)) / z, this.hy - (this.f * (y - this.eye)) / z];
  }

  private poly(points: P[], fill: string) {
    const { g } = this;
    g.fillStyle = fill;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }

  /** From above, what stands close is out of the picture. */
  private get high() {
    return this.view === 'window' || this.view === 'balcony';
  }

  private glow(x: number, y: number, r: number, colour: string, a = 1) {
    this.glows.push([x, y, r, colour, a]);
  }

  paint() {
    const { subject } = this.shot;
    if (subject === 'screen') return this.screen();
    this.sky();
    if (subject === 'door' || subject === 'garage') this.facade(subject === 'garage');
    else {
      if (subject === 'bridge') this.river();
      else this.street(subject === 'dark');
      this[subject]();
    }
    this.shine();
    this.foreground();
  }

  private sky() {
    const { g, tone } = this;
    const s = g.createLinearGradient(0, -60, 0, this.hy + 20);
    s.addColorStop(0, tone.sky[0]);
    s.addColorStop(1, tone.sky[1]);
    g.fillStyle = s;
    g.fillRect(-80, -80, W + 160, H + 160);
    if (this.shot.light === 'night') return;
    for (let i = 0; i < 7; i++) {
      const [x, y, r] = [this.rnd() * W, this.rnd() * this.hy * 0.7, 60 + this.rnd() * 120];
      g.fillStyle = this.shot.light === 'day' ? 'rgba(255, 255, 255, .16)' : 'rgba(255, 190, 150, .1)';
      g.beginPath();
      g.ellipse(x, y, r * 1.8, r * 0.28, 0, 0, 7);
      g.fill();
    }
  }

  private ground() {
    const { tone, shot } = this;
    const walk = shot.snow ? shade('#e8edf2', 0.35 + this.k * 0.6) : tone.walk;
    const z = 1.2;
    this.poly([this.at(-60, 0, z), this.at(60, 0, z), this.at(60, 0, 400), this.at(-60, 0, 400)], walk);
    this.poly([this.at(-ROAD, 0, z), this.at(ROAD, 0, z), this.at(ROAD, 0, 400), this.at(-ROAD, 0, 400)], tone.road);
    for (const side of [-1, 1]) this.poly([this.at(side * ROAD, 0, z), this.at(side * (ROAD + 0.25), 0, z), this.at(side * (ROAD + 0.25), 0, 400), this.at(side * ROAD, 0, 400)], shade('#c7c5bb', this.k));
    const mark = shade('#e9e8df', Math.max(0.4, this.k));
    for (let d = 2; d < 80; d += 4.5) this.poly([this.at(-0.07, 0, d), this.at(0.07, 0, d), this.at(0.07, 0, d + 2.2), this.at(-0.07, 0, d + 2.2)], mark);
  }

  private zebra(z: number) {
    const mark = shade('#eeede4', Math.max(0.4, this.k));
    for (let x = -ROAD + 0.5; x < ROAD - 0.3; x += 0.95) this.poly([this.at(x, 0, z), this.at(x + 0.5, 0, z), this.at(x + 0.5, 0, z + 2.4), this.at(x, 0, z + 2.4)], mark);
  }

  /** Houses on both sides, the far ones first. */
  private street(dark = false) {
    this.ground();
    this.poly([this.at(-WALL, 0, FAR), this.at(WALL, 0, FAR), this.at(WALL, 13, FAR), this.at(-WALL, 13, FAR)], shade('#a59a88', this.k * 1.05));
    for (let i = 0; i < 24; i++) {
      const [x, y] = this.at(-6 + (i % 6) * 2.2, 2 + Math.floor(i / 6) * 2.8, FAR);
      this.g.fillStyle = !dark && this.rnd() < this.tone.lit ? '#f3cf85' : shade('#5d6b74', this.k);
      this.g.fillRect(x, y, 6, 9);
    }
    for (const side of [-1, 1] as const) {
      const row: [number, number, number, string][] = [];
      for (let z = 2.2; z < FAR; ) {
        const len = 9 + this.rnd() * 10;
        row.push([z, Math.min(FAR, z + len), 7 + Math.floor(this.rnd() * 4) * 2.9, WALLS[Math.floor(this.rnd() * WALLS.length)]]);
        z += len;
        // A side street now and then.
        if (this.rnd() < 0.25) z += 7;
      }
      for (const [z0, z1, high, paint] of row.reverse()) this.house(side, z0, z1, high, paint, dark);
    }
    this.zebra(7.5);
    for (let z = 52; z > 12; z -= 13) this.tree((this.rnd() < 0.5 ? -1 : 1) * 5.9, z + this.rnd() * 6);
  }

  private house(side: 1 | -1, z0: number, z1: number, high: number, paint: string, dark: boolean) {
    const { shot, g } = this;
    const x = side * WALL;
    const haze = Math.min(0.55, z0 / 150);
    const wall = shade(paint, this.k * (side > 0 ? 1 : 0.8));
    this.poly([this.at(x, 0, z0), this.at(x, 0, z1), this.at(x, high, z1), this.at(x, high, z0)], wall);
    // The side that looks at us, where the street has a gap.
    this.poly([this.at(x, 0, z0), this.at(x + side * 12, 0, z0), this.at(x + side * 12, high, z0), this.at(x, high, z0)], shade(paint, this.k * 0.68));
    const edge = shot.snow ? shade('#eef2f6', 0.4 + this.k * 0.6) : shade('#6c5a50', this.k);
    this.poly([this.at(x - side * 0.3, high, z0), this.at(x - side * 0.3, high, z1), this.at(x - side * 0.3, high + 0.45, z1), this.at(x - side * 0.3, high + 0.45, z0)], edge);
    const floors = Math.floor((high - 1) / 2.9);
    const wide = (z1 - z0) / Math.max(2, Math.round((z1 - z0) / 2.7));
    for (let fl = 0; fl < floors; fl++) {
      for (let z = z0 + wide * 0.3; z + wide * 0.45 < z1; z += wide) {
        const y = 1 + fl * 2.9;
        const shop = fl === 0;
        const on = !dark && this.rnd() < this.tone.lit * (shop ? 2 : 1);
        const candle = dark && this.rnd() < 0.05;
        const [a, b] = [z, z + wide * (shop ? 0.6 : 0.45)];
        this.poly([this.at(x, y - 0.12, a - 0.1), this.at(x, y - 0.12, b + 0.1), this.at(x, y + 1.72, b + 0.1), this.at(x, y + 1.72, a - 0.1)], shade(paint, this.k * 1.18));
        this.poly([this.at(x, y, a), this.at(x, y, b), this.at(x, y + 1.6, b), this.at(x, y + 1.6, a)], on ? '#f3cf85' : candle ? '#a8692c' : shade('#4a5a66', this.k * (0.8 + this.rnd() * 0.5)));
        if (on && this.shot.light !== 'day' && z < 40) {
          const [gx, gy] = this.at(x, y + 0.8, (a + b) / 2);
          this.glow(gx, gy, (this.f * 1.3) / a, '255, 200, 110', 0.16);
        }
      }
    }
    // Far away everything takes the colour of the sky.
    g.globalAlpha = haze;
    this.poly([this.at(x, 0, z0), this.at(x, 0, z1), this.at(x, high, z1), this.at(x, high, z0)], this.tone.sky[1]);
    g.globalAlpha = 1;
  }

  private tree(x: number, z: number) {
    const { g } = this;
    const [bx, by] = this.at(x, 0, z);
    const m = this.f / z;
    g.strokeStyle = shade('#4b3f35', this.k);
    g.lineWidth = Math.max(1, m * 0.16);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, by - m * 2.6);
    g.stroke();
    if (this.shot.snow) {
      g.lineWidth = Math.max(1, m * 0.05);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.27;
        g.beginPath();
        g.moveTo(bx, by - m * 2);
        g.lineTo(bx + Math.cos(a) * m * 1.7, by - m * 2.2 + Math.sin(a) * m * 1.7);
        g.stroke();
      }
      return;
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = shade(['#5e7048', '#6f7d4b', '#4f6242'][i % 3], this.k * (0.8 + this.rnd() * 0.45));
      g.beginPath();
      g.arc(bx + (this.rnd() - 0.5) * m * 2.4, by - m * (3.3 + (this.rnd() - 0.5) * 1.9), m * (0.28 + this.rnd() * 0.3), 0, 7);
      g.fill();
    }
  }

  private lamp(x: number, z: number, state: 'red' | 'green' | 'off') {
    const { g } = this;
    const m = this.f / z;
    const [bx, by] = this.at(x, 0, z);
    g.fillStyle = shade('#3b4144', Math.max(0.4, this.k));
    g.fillRect(bx - m * 0.06, by - m * 3.3, m * 0.12, m * 3.3);
    g.fillRect(bx - m * 0.24, by - m * 4.2, m * 0.48, m * 1.2);
    const lights = ['red', 'yellow', 'green'] as const;
    lights.forEach((l, i) => {
      const on = l === state;
      const y = by - m * (4 - i * 0.39);
      g.fillStyle = on ? (l === 'red' ? '#ff5a45' : '#4dffa0') : '#1d2222';
      g.beginPath();
      g.arc(bx, y, m * 0.14, 0, 7);
      g.fill();
      if (on) {
        this.glow(bx, y, m * (this.shot.light === 'day' ? 0.5 : 1.1), l === 'red' ? '255, 80, 60' : '70, 255, 160', this.shot.light === 'day' ? 0.5 : 0.8);
        if (this.shot.light === 'night') this.glow(bx, by + m * 0.5, m * 0.9, l === 'red' ? '255, 80, 60' : '70, 255, 160', 0.25);
      }
    });
  }

  /** A car seen from behind or from the front. */
  private car(x: number, z: number, paint: string, { front = false, patrol = false, blur = 0, brake = false } = {}) {
    const { g } = this;
    const m = this.f / z;
    const draw = (dx: number, alpha: number) => {
      const [bx, by] = this.at(x, 0, z);
      g.save();
      g.translate(bx + dx, by);
      g.scale(m, m);
      g.globalAlpha = alpha;
      const p = shade(paint, Math.max(0.34, this.k));
      g.fillStyle = 'rgba(0, 0, 0, .35)';
      g.beginPath();
      g.ellipse(0, 0, 1.15, 0.2, 0, 0, 7);
      g.fill();
      g.fillStyle = '#15181a';
      g.fillRect(-0.85, -0.38, 0.3, 0.38);
      g.fillRect(0.55, -0.38, 0.3, 0.38);
      g.fillStyle = p;
      g.beginPath();
      g.roundRect(-0.94, -0.95, 1.88, 0.72, 0.14);
      g.fill();
      g.beginPath();
      g.moveTo(-0.82, -0.9);
      g.lineTo(-0.62, -1.48);
      g.quadraticCurveTo(0, -1.58, 0.62, -1.48);
      g.lineTo(0.82, -0.9);
      g.fill();
      g.fillStyle = shade('#51626c', Math.max(0.4, this.k));
      g.beginPath();
      g.moveTo(-0.68, -0.93);
      g.lineTo(-0.54, -1.4);
      g.lineTo(0.54, -1.4);
      g.lineTo(0.68, -0.93);
      g.fill();
      if (patrol) {
        g.fillStyle = '#e9ecec';
        g.fillRect(-0.94, -0.78, 1.88, 0.2);
        g.fillStyle = '#2f5fd0';
        g.fillRect(-0.45, -1.68, 0.42, 0.16);
        g.fillStyle = '#d8392b';
        g.fillRect(0.03, -1.68, 0.42, 0.16);
      }
      g.fillStyle = front ? '#fff3cf' : brake ? '#ff4733' : '#a62a20';
      g.fillRect(-0.88, -0.76, 0.3, 0.16);
      g.fillRect(0.58, -0.76, 0.3, 0.16);
      g.fillStyle = '#e4e4da';
      g.fillRect(-0.28, -0.5, 0.56, 0.14);
      g.restore();
    };
    if (blur) for (let i = 6; i > 0; i--) draw((i - 3) * blur, 0.2);
    draw(0, blur ? 0.72 : 1);
    const [bx, by] = this.at(x, 0.68, z);
    if (this.shot.light !== 'day' || brake) for (const s of [-1, 1]) this.glow(bx + s * m * 0.73, by, m * (front ? 1 : 0.45), front ? '255, 240, 200' : '255, 60, 40', front ? 0.6 : 0.45);
    if (patrol) {
      const [lx, ly] = this.at(x, 1.6, z);
      this.glow(lx - m * 0.25, ly, m * 2.1, '70, 120, 255', 0.75);
      this.glow(lx + m * 0.25, ly, m * 1.3, '255, 70, 60', 0.45);
    }
  }

  /** A car that crosses the picture, smeared as a phone does it. */
  private passing(x: number, z: number, paint: string) {
    const { g } = this;
    const m = this.f / z;
    const [bx, by] = this.at(x, 0, z);
    const body = (dx: number, alpha: number) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(bx + dx, by);
      g.scale(m, m);
      g.fillStyle = 'rgba(0, 0, 0, .4)';
      g.fillRect(-2, -0.12, 4, 0.16);
      g.fillStyle = shade(paint, Math.max(0.45, this.k));
      g.beginPath();
      g.moveTo(-2, -0.3);
      g.lineTo(-1.95, -0.82);
      g.lineTo(-1.2, -0.92);
      g.lineTo(-0.75, -1.42);
      g.lineTo(0.75, -1.42);
      g.lineTo(1.3, -0.9);
      g.lineTo(2, -0.78);
      g.lineTo(2, -0.3);
      g.fill();
      g.fillStyle = shade('#3c4a52', Math.max(0.5, this.k));
      g.beginPath();
      g.moveTo(-1, -0.94);
      g.lineTo(-0.66, -1.32);
      g.lineTo(0.66, -1.32);
      g.lineTo(1.06, -0.94);
      g.fill();
      g.fillStyle = '#17191a';
      for (const w of [-1.2, 1.2]) {
        g.beginPath();
        g.arc(w, -0.3, 0.32, 0, 7);
        g.fill();
      }
      g.restore();
    };
    for (let i = 9; i > 0; i--) body(-i * m * 0.16, 0.13);
    body(0, 0.86);
    const [lx, ly] = this.at(x + 2, 0.7, z);
    this.glow(lx, ly, m * 0.9, '255, 240, 200', this.shot.light === 'day' ? 0.2 : 0.7);
  }

  private person(x: number, z: number, { phone = false, paint = '', back = true } = {}) {
    const { g } = this;
    const [bx, by] = this.at(x, 0, z);
    const size = 0.92 + this.rnd() * 0.16;
    const m = (this.f / z) * size;
    const coat = shade(paint || ['#5b4a44', '#3f5160', '#77524a', '#58604b', '#8a7a5f', '#3c3c46'][Math.floor(this.rnd() * 6)], Math.max(0.36, this.k * 0.95));
    g.save();
    g.translate(bx, by);
    g.scale(m, m);
    g.fillStyle = 'rgba(0, 0, 0, .25)';
    g.beginPath();
    g.ellipse(0, 0, 0.4, 0.07, 0, 0, 7);
    g.fill();
    g.fillStyle = shade('#33353c', Math.max(0.4, this.k));
    g.fillRect(-0.17, -0.85, 0.15, 0.85);
    g.fillRect(0.03, -0.85, 0.15, 0.85);
    g.fillStyle = coat;
    g.beginPath();
    g.roundRect(-0.27, -1.45, 0.54, 0.78, [0.2, 0.2, 0.08, 0.08]);
    g.fill();
    if (phone) {
      g.strokeStyle = coat;
      g.lineWidth = 0.13;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0.2, -1.32);
      g.lineTo(0.34, -1.72);
      g.stroke();
      g.fillStyle = '#10151a';
      g.fillRect(0.25, -1.98, 0.3, 0.19);
      g.fillStyle = '#9fc4d8';
      g.fillRect(0.27, -1.96, 0.26, 0.15);
    } else {
      g.fillRect(-0.36, -1.38, 0.13, 0.62);
      g.fillRect(0.23, -1.38, 0.13, 0.62);
    }
    g.fillStyle = back ? shade(['#4a382c', '#2d2826', '#8a7a6a', '#70503a'][Math.floor(this.rnd() * 4)], Math.max(0.45, this.k)) : shade('#d9a988', Math.max(0.5, this.k));
    g.beginPath();
    g.ellipse(0, -1.62, 0.125, 0.155, 0, 0, 7);
    g.fill();
    if (this.shot.snow) {
      g.fillStyle = coat;
      g.beginPath();
      g.arc(0, -1.67, 0.14, Math.PI, 0);
      g.fill();
    }
    g.restore();
  }

  private cone(x: number, z: number) {
    const { g } = this;
    const [bx, by] = this.at(x, 0, z);
    const m = this.f / z;
    const p = (dx: number, dy: number): P => [bx + dx * m, by - dy * m];
    this.poly([p(-0.22, 0), p(0.22, 0), p(0.05, 0.7), p(-0.05, 0.7)], shade('#d8572a', Math.max(0.45, this.k)));
    this.poly([p(-0.15, 0.25), p(0.15, 0.25), p(0.1, 0.44), p(-0.1, 0.44)], shade('#ecebe4', Math.max(0.45, this.k)));
    g.globalAlpha = 1;
  }

  // What the picture is about

  private green() {
    for (const z of [58, 40, 26, 16]) for (const s of [-1, 1]) this.lamp(s * 4.8, z, 'green');
    if (this.rnd() < 0.5) this.car(-2, 46, PAINTS[1], { front: true });
    this.person(5.9, 15);
    this.person(-5.8, 20 + this.rnd() * 6);
    this.person(-6.2, 21 + this.rnd() * 6);
  }

  private queue() {
    this.lamp(4.8, 47, 'red');
    this.lamp(-4.8, 47, 'red');
    for (let z = 42, i = 0; z > 9; z -= 6.1, i++) this.car(1.9 + (this.rnd() - 0.5) * 0.3, z, PAINTS[i % PAINTS.length], { brake: true });
    this.person(5.9, 17);
    this.person(5.4, 11, { phone: true });
  }

  private orange() {
    this.lamp(4.8, 24, 'green');
    this.lamp(-4.8, 24, 'green');
    this.passing(-0.6 + this.rnd() * 1.6, this.high ? 23 : 12, '#ff7a1a');
    this.person(-5.9, this.high ? 27 : 19);
  }

  private empty() {
    for (const z of [50, 30, 17]) this.lamp(z === 30 ? -4.8 : 4.8, z, 'green');
    if (!this.shot.snow) {
      // A wet street.
      const { g } = this;
      for (let i = 0; i < 26; i++) {
        const [x, y] = this.at((this.rnd() - 0.5) * 7, 0, 5 + this.rnd() * 22);
        g.fillStyle = `rgba(150, 190, 200, ${0.05 + this.rnd() * 0.08})`;
        g.fillRect(x - 30 - this.rnd() * 60, y, 60 + this.rnd() * 120, 2 + this.rnd() * 3);
      }
    }
    this.car(1.9, 38 + this.rnd() * 10, '#ff7a1a');
  }

  private police() {
    this.lamp(4.8, 30, 'red');
    this.lamp(-4.8, 30, 'red');
    this.car(1.9, 24, '#3a62b8', { patrol: true, brake: true });
    this.car(-2, 13, '#3a62b8', { patrol: true, front: true });
    this.person(-5.7, 11, { paint: '#2c3f66', back: false });
    this.person(-5.2, 11.6, { paint: '#2c3f66' });
    this.person(5.8, 16, { phone: true });
  }

  private dark() {
    for (const z of [40, 24, 14]) for (const s of [-1, 1]) this.lamp(s * 4.8, z, 'off');
    const { g } = this;
    g.fillStyle = 'rgba(5, 8, 20, .16)';
    g.fillRect(-80, -80, W + 160, H + 160);
    this.car(-2, 30, PAINTS[0], { front: true });
    for (const [px, pz] of [[5.5, this.high ? 19 : 9], [-5.6, this.high ? 24 : 15]] as P[]) {
      this.person(px, pz);
      const [x, y] = this.at(px + 0.25, 1.15, pz);
      this.glow(x, y, 1100 / pz, '255, 190, 90', 0.65);
    }
  }

  private truck() {
    const { g } = this;
    const z = 15;
    const m = this.f / z;
    const [bx, by] = this.at(0.6, 0, z);
    const r = (x: number, y: number, w: number, h: number, c: string) => {
      g.fillStyle = shade(c, Math.max(0.4, this.k));
      g.fillRect(bx + x * m, by - (y + h) * m, w * m, h * m);
    };
    r(-1.3, 0, 0.5, 0.8, '#15181a');
    r(0.8, 0, 0.5, 0.8, '#15181a');
    r(-1.45, 0.6, 2.9, 3, '#5f7d4a');
    r(-1.25, 0.8, 2.5, 1.5, '#2b3328');
    r(-1.45, 2.5, 2.9, 0.18, '#d8c34a');
    r(-1.35, 0.62, 0.3, 0.2, '#ff5340');
    r(1.05, 0.62, 0.3, 0.2, '#ff5340');
    for (const s of [-1, 1]) this.glow(bx + s * 1.2 * m, by - 3.75 * m, m * 1.6, '255, 170, 40', 0.7);
    this.person(-2, 13.4, { paint: '#d07a2a' });
    // Somebody has taken the chance to get rid of a sofa.
    const [sx, sy] = this.at(5.6, 0, 11);
    const k = this.f / 11;
    g.fillStyle = shade('#7c3f4a', Math.max(0.45, this.k));
    g.beginPath();
    g.roundRect(sx - k * 0.95, sy - k * 0.85, k * 1.9, k * 0.5, k * 0.12);
    g.roundRect(sx - k * 1.05, sy - k * 0.55, k * 2.1, k * 0.45, k * 0.1);
    g.fill();
    this.car(-2, 24, '#3a62b8', { patrol: true, front: true });
  }

  private tram() {
    const { g } = this;
    const z = 17;
    const m = this.f / z;
    const [bx, by] = this.at(0.4, 0, z);
    g.save();
    g.translate(bx, by);
    g.scale(m, m);
    const c = (hex: string) => shade(hex, Math.max(0.42, this.k));
    g.fillStyle = 'rgba(0, 0, 0, .4)';
    g.fillRect(-7, -0.15, 14, 0.25);
    g.fillStyle = c('#a8352a');
    g.beginPath();
    g.roundRect(-7, -3.3, 14, 3, 0.35);
    g.fill();
    g.fillStyle = c('#e8dcc0');
    g.fillRect(-7, -2.55, 14, 1.15);
    for (let x = -6.6; x < 6.4; x += 1.5) {
      g.fillStyle = this.shot.light === 'day' ? c('#4c5c66') : '#f0cd8a';
      g.fillRect(x, -2.45, 1.2, 0.95);
      if (this.rnd() < 0.5) {
        g.fillStyle = 'rgba(40, 34, 36, .8)';
        g.beginPath();
        g.arc(x + 0.6, -1.9, 0.17, 0, 7);
        g.fill();
        g.fillRect(x + 0.35, -1.75, 0.5, 0.25);
      }
    }
    g.fillStyle = c('#f1ead6');
    g.fillRect(-3.4, -1.2, 6.8, 0.6);
    g.fillStyle = c('#8a2a20');
    g.font = "700 0.46px 'Overpass', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(getLang() === 'ru' ? 'СВЕЖИЙ ХЛЕБ КАЖДЫЙ ДЕНЬ' : 'FRESH BREAD DAILY', 0, -0.88, 6.4);
    g.strokeStyle = c('#33383a');
    g.lineWidth = 0.07;
    g.beginPath();
    g.moveTo(-0.8, -3.3);
    g.lineTo(0, -4.3);
    g.lineTo(0.8, -3.3);
    g.stroke();
    g.restore();
    this.car(1.9, 11.5, '#3a62b8', { patrol: true, brake: true });
    this.person(-5.6, 12);
    this.person(5.8, 13);
  }

  private posts() {
    const { g } = this;
    for (const [i, x] of [-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3].entries()) {
      const z = this.high ? 21 : 10.5;
      const m = this.f / z;
      const [bx, by] = this.at(x, 0, z);
      const high = this.shot.seed % 2 ? 0.9 : 0.16;
      g.fillStyle = shade('#80888a', Math.max(0.45, this.k));
      g.beginPath();
      g.roundRect(bx - m * 0.13, by - m * high, m * 0.26, m * high, m * 0.06);
      g.fill();
      g.fillStyle = '#e9c63c';
      g.fillRect(bx - m * 0.13, by - m * (high - 0.05), m * 0.26, m * 0.09);
      if (i === 3) this.glow(bx, by - m * high, m * 0.5, '255, 90, 60', 0.6);
    }
    const more = this.high ? 10 : 0;
    this.person(-5.9, 11.5 + more, { back: false });
    this.person(2.5, 16 + more);
    this.person(1.6, 16.4 + more);
    this.person(-2.5, 24);
    this.car(0.4, 30, '#ff7a1a');
  }

  private board() {
    const { g } = this;
    // The board hangs in front of them when seen from above.
    for (let d = 34, i = 1; d > 12; d -= 7, i++) this.car(1.9, d, PAINTS[i], { brake: d < 20 });
    const z = 15;
    const m = this.f / z;
    const [x0, y0] = this.at(-5, 0, z);
    const [x1] = this.at(5, 0, z);
    g.fillStyle = shade('#50585a', Math.max(0.4, this.k));
    g.fillRect(x0 - m * 0.12, y0 - m * 6.4, m * 0.24, m * 6.4);
    g.fillRect(x1 - m * 0.12, y0 - m * 6.4, m * 0.24, m * 6.4);
    g.fillRect(x0, y0 - m * 6.5, x1 - x0, m * 0.2);
    const [bw, bh] = [m * 6.4, m * 1.7];
    const [bx, by] = [(x0 + x1) / 2 - bw / 2, y0 - m * 6.3];
    g.fillStyle = '#0d1010';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#ffb52e';
    g.font = `700 ${m * 0.95}px 'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t(S.boardClosed).toUpperCase(), bx + bw / 2, by + bh * 0.54, bw * 0.92);
    // Lamps, not paint.
    g.fillStyle = 'rgba(13, 16, 16, .55)';
    for (let x = bx; x < bx + bw; x += 4) g.fillRect(x, by, 1.3, bh);
    for (let y = by; y < by + bh; y += 4) g.fillRect(bx, y, bw, 1.3);
    this.glow(bx + bw / 2, by + bh / 2, bw * 0.5, '255, 180, 50', 0.22);
    this.person(-5.9, 14);
  }

  private cabinet() {
    const { g } = this;
    this.lamp(4.8, 20, 'green');
    this.lamp(-4.8, 28, 'red');
    const z = 5.2;
    const m = this.f / z;
    const [bx, by] = this.at(this.cx + 1, 0, z);
    const c = (hex: string) => shade(hex, Math.max(0.42, this.k));
    const r = (x: number, y: number, w: number, h: number, hex: string) => {
      g.fillStyle = c(hex);
      g.fillRect(bx + x * m, by - (y + h) * m, w * m, h * m);
    };
    g.fillStyle = 'rgba(0, 0, 0, .3)';
    g.fillRect(bx - m * 0.65, by - m * 0.05, m * 1.5, m * 0.12);
    r(-0.55, 0.1, 1.1, 1.45, '#8f989a');
    r(-0.49, 0.16, 0.98, 1.32, '#23292b');
    for (let i = 0; i < 3; i++) {
      r(-0.42, 1.14 - i * 0.34, 0.84, 0.24, '#454f52');
      for (let k = 0; k < 7; k++) {
        g.fillStyle = this.rnd() < 0.5 ? '#48e08c' : '#ffb52e';
        g.fillRect(bx + (-0.36 + k * 0.08) * m, by - (1.3 - i * 0.34) * m, m * 0.03, m * 0.03);
      }
    }
    g.lineWidth = m * 0.022;
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = c(['#c8423a', '#3f74b8', '#d5b23c', '#dcdcd2'][i % 4]);
      g.beginPath();
      g.moveTo(bx + (-0.38 + i * 0.09) * m, by - 0.46 * m);
      g.bezierCurveTo(bx + (-0.5 + this.rnd()) * m, by - 0.1 * m, bx + (-0.4 + this.rnd() * 0.8) * m, by - 0.5 * m, bx + (-0.3 + this.rnd() * 0.6) * m, by - 0.18 * m);
      g.stroke();
    }
    // The open door.
    this.poly([[bx + 0.55 * m, by - 0.1 * m], [bx + 1.06 * m, by + 0.06 * m], [bx + 1.06 * m, by - 1.72 * m], [bx + 0.55 * m, by - 1.55 * m]], c('#a5adae'));
    // Somebody’s lunch.
    r(-0.3, 1.55, 0.3, 0.04, '#e9e6da');
    r(-0.26, 1.59, 0.22, 0.07, '#c69b5a');
    r(-0.27, 1.62, 0.24, 0.02, '#7ba04e');
    this.person(this.cx - 0.5, 6.6, { paint: '#c9772c' });
    if (this.rnd() < 0.6) this.cone(this.cx + 2.2, 6);
  }

  private crowd() {
    this.lamp(4.8, 30, 'green');
    for (const [x, z] of [[-3, 26], [2, 30], [0, 22]]) this.car(x, z, PAINTS[Math.floor(this.rnd() * 6)], { front: x < 0 });
    for (let z = 15; z > 4.4; z -= 1.1) {
      const n = 2 + Math.floor(this.rnd() * 3);
      for (let i = 0; i < n; i++) this.person(this.cx - 4.5 + this.rnd() * 9, z + this.rnd(), { phone: this.rnd() < 0.35 });
    }
  }

  private river() {
    const { g, k } = this;
    const sea = shade('#56757f', k * 1.05);
    for (const s of [-1, 1]) for (let z = 130; z > 30; z -= 14) {
      const paint = WALLS[Math.floor(this.rnd() * WALLS.length)];
      const [x0, x1] = [s * (22 + z * 0.28), s * (36 + z * 0.3)];
      this.poly([this.at(x0, 0, z), this.at(x1, 0, z), this.at(x1, 9 + this.rnd() * 5, z), this.at(x0, 9 + this.rnd() * 2, z)], shade(paint, k * 0.85));
      for (let i = 0; i < 8; i++) if (this.rnd() < 0.2 + this.tone.lit) {
        const [x, y] = this.at(x0 + (x1 - x0) * this.rnd(), 1.5 + this.rnd() * 6, z);
        g.fillStyle = this.shot.light === 'day' ? shade('#53636c', 1) : '#f2c978';
        g.fillRect(x, y, this.f / z, (this.f / z) * 1.4);
      }
    }
    this.poly([this.at(-90, -3, 3), this.at(90, -3, 3), this.at(90, -3, 400), this.at(-90, -3, 400)], sea);
    for (let i = 0; i < 90; i++) {
      const z = 6 + this.rnd() * this.rnd() * 120;
      const [x, y] = this.at((this.rnd() - 0.5) * z * 1.5, -3, z);
      g.fillStyle = `rgba(230, 240, 240, ${0.05 + this.rnd() * 0.16})`;
      g.fillRect(x, y, (this.f / z) * (0.5 + this.rnd() * 2), Math.max(1, 30 / z));
    }
  }

  private bridge() {
    const { g } = this;
    const z = 34;
    const c = (hex: string) => shade(hex, Math.max(0.4, this.k));
    const m = this.f / z;
    const beam = (a: P, b: P, w: number, hex: string) => {
      g.strokeStyle = c(hex);
      g.lineWidth = w * m;
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
    };
    for (const s of [-1, 1]) {
      beam(this.at(s * 40, 0.6, z), this.at(s * 7.5, 0.6, z), 1.1, '#6f7674');
      beam(this.at(s * 40, 1.6, z), this.at(s * 7.5, 1.6, z), 0.14, '#3d4547');
      const [px, py] = this.at(s * 7.5, 0, z);
      g.fillStyle = c('#a69c8a');
      g.fillRect(px - m * 1.2, py - m * 4.2, m * 2.4, m * 7.4);
      g.fillStyle = c('#7c4a3c');
      this.poly([[px - m * 1.5, py - m * 4.2], [px + m * 1.5, py - m * 4.2], [px, py - m * 5.6]], c('#7c4a3c'));
      g.fillStyle = this.shot.light === 'day' ? c('#46545c') : '#f2c978';
      g.fillRect(px - m * 0.35, py - m * 3.4, m * 0.7, m * 0.9);
      // The leaf stands in the air.
      const foot = this.at(s * 6.3, 0.9, z);
      const top = this.at(s * 2.6, 7.2, z);
      beam(foot, top, 0.8, '#59625f');
      for (let i = 0; i < 6; i++) {
        const [x, y] = [foot[0] + ((top[0] - foot[0]) * i) / 6, foot[1] + ((top[1] - foot[1]) * i) / 6];
        beam([x, y], [x - s * m * 0.75, y - m * 0.45], 0.1, '#3d4547');
      }
      this.glow(px, py - m * 5.9, m * 1.4, '255, 70, 50', 0.75);
      // Everybody waits.
      for (let i = 0; i < 4; i++) {
        const [x, y] = this.at(s * (10.5 + i * 4.3), 1.15, z);
        g.fillStyle = c(i === 1 && s > 0 ? '#3a62b8' : PAINTS[(i + (s > 0 ? 2 : 0)) % 6]);
        g.beginPath();
        g.roundRect(x - m * 1.8, y - m * 1, m * 3.6, m, m * 0.3);
        g.fill();
        g.fillRect(x - m, y - m * 1.5, m * 2, m * 0.7);
      }
    }
    if (this.shot.seed % 2) {
      const [x, y] = this.at(-1.5, -3, 19);
      const k = this.f / 19;
      this.poly([[x - k * 1.6, y - k * 0.5], [x + k * 1.7, y - k * 0.5], [x + k * 1.1, y + k * 0.1], [x - k * 1.2, y + k * 0.1]], c('#b4432f'));
      g.fillStyle = c('#e8e4d6');
      g.fillRect(x - k * 0.7, y - k * 1.1, k * 1.1, k * 0.6);
    }
    // The railing one leans on.
    g.fillStyle = c('#2f3638');
    g.fillRect(-80, H * 0.84, W + 160, 15);
    for (let x = -60; x < W + 80; x += 58) g.fillRect(x, H * 0.84, 9, 200);
  }

  /** One house from across the street, with its door or its garage. */
  private facade(garage: boolean) {
    const { g, k } = this;
    const c = (hex: string) => shade(hex, Math.max(0.3, k));
    const paint = WALLS[Math.floor(this.rnd() * WALLS.length)];
    const base = H * 0.78;
    g.fillStyle = c(paint);
    g.fillRect(-80, -80, W + 160, base + 80);
    // Plaster is never even.
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${this.rnd() < 0.5 ? '255, 255, 255' : '30, 24, 20'}, .035)`;
      g.beginPath();
      g.ellipse(this.rnd() * W, this.rnd() * base, 30 + this.rnd() * 130, 12 + this.rnd() * 60, this.rnd(), 0, 7);
      g.fill();
    }
    g.fillStyle = c('#7d7568');
    g.fillRect(-80, base - 46, W + 160, 46);
    g.fillStyle = this.shot.snow ? shade('#e8edf2', 0.35 + k * 0.6) : this.tone.walk;
    g.fillRect(-80, base, W + 160, H);
    for (let x = -60; x < W + 60; x += 92) this.poly([[x, base], [x + 3, base], [x + (x - W / 2) * 0.55 + 3, H + 60], [x + (x - W / 2) * 0.55 - 3, H + 60]], 'rgba(0, 0, 0, .13)');
    const on = this.shot.light !== 'day';
    const left = W * (0.28 + this.rnd() * 0.14);
    const window = (x: number, y: number) => {
      g.fillStyle = c('#e9e3d2');
      g.fillRect(x - 9, y - 9, 128, 168);
      const lit = on && this.rnd() < 0.6;
      g.fillStyle = lit ? '#edc377' : c('#44525c');
      g.fillRect(x, y, 110, 150);
      g.fillStyle = lit ? 'rgba(250, 236, 205, .75)' : 'rgba(225, 228, 220, .3)';
      this.poly([[x, y], [x + 46, y], [x + 18, y + 150], [x, y + 150]], g.fillStyle);
      g.fillStyle = c('#e9e3d2');
      g.fillRect(x + 52, y, 6, 150);
      g.fillRect(x, y + 48, 110, 5);
      if (lit) this.glow(x + 55, y + 75, 150, '255, 200, 110', 0.25);
    };
    if (garage) {
      const [x, y, w] = [left - 70, base - 330, 430];
      g.fillStyle = c('#d8d0be');
      g.fillRect(x - 18, y - 18, w + 36, 348);
      g.fillStyle = '#0c0f10';
      g.fillRect(x, y, w, 330);
      // Half open, and there is somebody in there.
      const lift = 130 + this.rnd() * 50;
      g.fillStyle = 'rgba(255, 196, 110, .25)';
      g.fillRect(x, y + lift, w, 330 - lift);
      g.fillStyle = shade('#ff7a1a', 0.75);
      g.beginPath();
      g.roundRect(x + 96, base - 112, 238, 76, 16);
      g.fill();
      g.fillStyle = '#1a1d1f';
      g.fillRect(x + 108, base - 44, 42, 44);
      g.fillRect(x + 280, base - 44, 42, 44);
      g.fillStyle = '#ff5340';
      g.fillRect(x + 106, base - 96, 34, 15);
      g.fillRect(x + 290, base - 96, 34, 15);
      for (let i = 0; i * 32 < lift; i++) {
        g.fillStyle = c(i % 2 ? '#7f8a88' : '#8b9694');
        g.fillRect(x, y + lift - (i + 1) * 32, w, 31);
      }
      g.fillStyle = c('#d8d0be');
      g.fillRect(x - 18, y - 60, w + 36, 60);
      this.glow(x + w / 2, base - 60, 300, '255, 190, 100', 0.3);
      window(x + w + 70, base - 330);
      // Lilac, which is bare in winter
      for (let i = 0; i < (this.shot.snow ? 0 : 150); i++) {
        g.fillStyle = c(i % 4 ? ['#5b7046', '#6a7f50', '#4b6040'][i % 3] : '#a58bbd');
        g.beginPath();
        g.arc(-60 + this.rnd() * 190, base - 20 - this.rnd() * 300, 10 + this.rnd() * 18, 0, 7);
        g.fill();
      }
      return;
    }
    const [x, y] = [left, base - 340];
    window(x - 210, base - 300);
    window(x + 300, base - 300);
    if (this.rnd() < 0.6) window(x + 480, base - 300);
    g.fillStyle = c('#dcd4c2');
    g.fillRect(x - 24, y - 26, 218, 366);
    const door = c(['#5c3a2a', '#35523f', '#3a4c60', '#7a2f2a'][Math.floor(this.rnd() * 4)]);
    g.fillStyle = door;
    g.fillRect(x, y, 170, 340);
    g.fillStyle = 'rgba(0, 0, 0, .2)';
    for (const [dx, dy, w, h] of [[14, 130, 62, 84], [94, 130, 62, 84], [14, 232, 62, 90], [94, 232, 62, 90]]) g.fillRect(x + dx, y + dy, w, h);
    g.fillStyle = on ? '#f0c67c' : c('#56656e');
    g.fillRect(x + 14, y + 16, 142, 84);
    g.fillStyle = door;
    g.fillRect(x + 82, y, 6, 340);
    g.fillStyle = c('#d8b44a');
    g.beginPath();
    g.arc(x + 100, y + 190, 6, 0, 7);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = c(i % 2 ? '#9b968a' : '#b0aa9c');
      g.fillRect(x - 40 - i * 16, base + i * 18, 250 + i * 32, 18);
    }
    // A plate, a lamp, and what the paper has come for.
    g.fillStyle = c('#c8a85a');
    g.fillRect(x + 208, y + 96, 70, 44);
    g.fillStyle = 'rgba(0, 0, 0, .45)';
    for (let i = 0; i < 3; i++) g.fillRect(x + 216, y + 105 + i * 11, 54 - i * 12, 4);
    g.fillStyle = '#2b2f30';
    g.fillRect(x + 72, y - 62, 26, 34);
    this.glow(x + 85, y - 42, 210, '255, 214, 140', on ? 0.55 : 0.12);
    const figure = this.rnd();
    this.f = 760;
    this.hy = base - 250;
    this.eye = 1.65;
    this.vx = W / 2;
    this.cx = 0;
    const z = 760 / (250 / 1.65);
    if (figure < 0.75) this.person((x + 262 - W / 2) / (760 / z), z, { paint: '#2f3a44', back: false });
    if (figure > 0.4) this.person((x - 120 - W / 2) / (760 / z), z - 0.5, { phone: figure > 0.6 });
    if (figure > 0.55) this.cone((x + 400 - W / 2) / (760 / z), z - 0.4);
  }

  /** A picture of a monitor, as people send it. */
  private screen() {
    const { g } = this;
    const c = (hex: string) => shade(hex, 0.34 + this.k * 0.5);
    g.fillStyle = c('#6a5c4e');
    g.fillRect(-80, -80, W + 160, H + 160);
    // A window behind, out of focus.
    const s = g.createRadialGradient(W * 0.86, 90, 20, W * 0.86, 90, 330);
    s.addColorStop(0, this.shot.light === 'night' ? 'rgba(90, 110, 160, .5)' : 'rgba(255, 244, 220, .6)');
    s.addColorStop(1, 'rgba(255, 244, 220, 0)');
    g.fillStyle = s;
    g.fillRect(-80, -80, W + 160, H + 160);
    g.fillStyle = c('#a07a52');
    g.fillRect(-80, H * 0.8, W + 160, 300);
    g.transform(1, 0.035, -0.05, 1, 30, -14);
    g.fillStyle = '#16191b';
    g.beginPath();
    g.roundRect(150, 60, 650, 452, 16);
    g.fill();
    g.fillRect(430, 500, 90, 70);
    g.fillRect(340, 560, 270, 18);
    const [x, y, w, h] = [170, 80, 610, 400];
    g.fillStyle = '#e6ebea';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#46565f';
    g.fillRect(x, y, w, 30);
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(x + 76, y + 7, 380, 16, 8);
    g.fill();
    const kind = this.shot.seed % 3;
    if (kind === 0) {
      // Six small pictures
      for (let i = 0; i < 6; i++) {
        const [px, py] = [x + 24 + (i % 3) * 190, y + 54 + Math.floor(i / 3) * 168];
        g.fillStyle = ['#8fa3a8', '#7f8b7a', '#a59a88'][i % 3];
        g.fillRect(px, py, 172, 128);
        g.fillStyle = '#50575a';
        this.poly([[px, py + 128], [px + 70, py + 62], [px + 100, py + 62], [px + 172, py + 128]], '#565c5e');
        g.fillStyle = i === 4 ? '#ff7a1a' : '#33393b';
        g.fillRect(px + 78, py + 78, 20, 14);
        g.fillStyle = '#5d696d';
        g.fillRect(px, py + 136, 90, 6);
      }
    } else if (kind === 1) {
      // A talk with somebody who is not there
      let at = y + 52;
      for (let i = 0; i < 6; i++) {
        const mine = i % 2;
        const wide = 170 + this.rnd() * 200;
        g.fillStyle = mine ? '#2f6f8f' : '#cfd7d6';
        g.beginPath();
        g.roundRect(mine ? x + w - wide - 26 : x + 26, at, wide, 42, 12);
        g.fill();
        g.fillStyle = mine ? '#e3f0f5' : '#58666a';
        g.fillRect((mine ? x + w - wide - 26 : x + 26) + 16, at + 12, wide - 50, 6);
        g.fillRect((mine ? x + w - wide - 26 : x + 26) + 16, at + 25, (wide - 40) * 0.6, 6);
        at += 56;
      }
    } else {
      g.fillStyle = '#26302c';
      g.fillRect(x + 28, y + 52, 260, 20);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i === 6 ? '#c8281c' : '#7a888b';
        g.fillRect(x + 28, y + 96 + i * 30, 180 + this.rnd() * 330, i === 6 ? 11 : 8);
      }
      g.strokeStyle = '#c8281c';
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(x + 250, y + 281, 250, 25, -0.03, 0, 7);
      g.stroke();
    }
    // The stripes a phone sees on a screen.
    for (let i = 0; i < h; i += 5) {
      g.fillStyle = `rgba(30, 60, 90, ${0.05 + 0.05 * Math.sin(i / 21)})`;
      g.fillRect(x, y + i, w, 2);
    }
    const shine = g.createLinearGradient(x, y, x + w, y + h);
    shine.addColorStop(0.3, 'rgba(255, 255, 255, 0)');
    shine.addColorStop(0.42, 'rgba(255, 255, 255, .22)');
    shine.addColorStop(0.52, 'rgba(255, 255, 255, 0)');
    g.fillStyle = shine;
    g.fillRect(x, y, w, h);
    // A cup, as always.
    g.fillStyle = c('#d8d2c2');
    g.fillRect(800, 455, 74, 88);
    g.lineWidth = 11;
    g.strokeStyle = c('#d8d2c2');
    g.beginPath();
    g.arc(880, 496, 24, -1.3, 1.3);
    g.stroke();
    g.fillStyle = c('#4a2f20');
    g.beginPath();
    g.ellipse(837, 457, 34, 8, 0, 0, 7);
    g.fill();
  }

  private shine() {
    const { g } = this;
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, colour, a] of this.glows) {
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(${colour}, ${a})`);
      s.addColorStop(0.3, `rgba(${colour}, ${a * 0.35})`);
      s.addColorStop(1, `rgba(${colour}, 0)`);
      g.fillStyle = s;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    if (!this.shot.snow) return;
    for (let i = 0; i < 240; i++) {
      const r = 1 + this.rnd() * this.rnd() * 7;
      g.fillStyle = `rgba(255, 255, 255, ${r > 4 ? 0.25 : 0.65})`;
      g.beginPath();
      g.arc(this.rnd() * W, this.rnd() * H, r, 0, 7);
      g.fill();
    }
  }

  /** Where the picture was taken from. Close things are out of focus. */
  private foreground() {
    const { g, view, rnd } = this;
    const c = (hex: string) => shade(hex, Math.max(0.3, this.k * 0.75));
    g.save();
    if (view === 'window') {
      g.filter = 'blur(5px)';
      const left = rnd() < 0.5;
      g.fillStyle = c('#e3ddcf');
      g.fillRect(-80, H - 46, W + 160, 120);
      g.fillRect(left ? -80 : W - 42, -80, 122, H + 160);
      g.fillStyle = c('#9c5a3c');
      const px = left ? W * 0.76 : W * 0.16;
      this.poly([[px - 50, H - 130], [px + 50, H - 130], [px + 36, H - 30], [px - 36, H - 30]], c('#9c5a3c'));
      g.strokeStyle = c('#4d6b3f');
      g.lineWidth = 15;
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.moveTo(px, H - 130);
        g.quadraticCurveTo(px + (i - 4) * 14, H - 210, px + (i - 4) * 32, H - 190 - rnd() * 70);
        g.stroke();
      }
      g.fillStyle = `rgba(${this.shot.light === 'day' ? '245, 240, 226' : '120, 110, 120'}, .35)`;
      g.beginPath();
      if (left) {
        g.moveTo(30, -80);
        g.quadraticCurveTo(150, H * 0.4, 70, H);
        g.lineTo(30, H);
      } else {
        g.moveTo(W - 30, -80);
        g.quadraticCurveTo(W - 160, H * 0.4, W - 70, H);
        g.lineTo(W - 30, H);
      }
      g.fill();
    } else if (view === 'balcony') {
      g.filter = 'blur(4px)';
      g.fillStyle = c('#2d3336');
      g.fillRect(-80, H - 148, W + 160, 20);
      for (let x = -70; x < W + 80; x += 76) g.fillRect(x, H - 148, 11, 300);
      if (rnd() < 0.6) {
        // The washing
        g.fillStyle = c('#c9d3d8');
        g.fillRect(W * 0.72, -80, 150, 240);
        g.fillStyle = c('#b2574a');
        g.fillRect(W * 0.72 + 160, -80, 120, 190);
      }
    } else if (view === 'car') {
      g.filter = 'blur(4px)';
      g.fillStyle = '#121517';
      g.beginPath();
      g.moveTo(-80, H + 80);
      g.lineTo(-80, H - 70);
      g.quadraticCurveTo(W / 2, H - 150, W + 80, H - 70);
      g.lineTo(W + 80, H + 80);
      g.fill();
      g.beginPath();
      g.roundRect(W * 0.62, -40, 230, 92, 20);
      g.fill();
      g.fillStyle = c('#7f8f98');
      g.beginPath();
      g.roundRect(W * 0.62 + 12, -40, 206, 78, 14);
      g.fill();
    } else if (rnd() < 0.25) {
      // A thumb
      g.filter = 'blur(9px)';
      g.fillStyle = shade('#c98d72', Math.max(0.4, this.k * 0.85));
      g.beginPath();
      g.ellipse(rnd() < 0.5 ? 14 : W - 14, H - 8, 128, 92, 0.5, 0, 7);
      g.fill();
    }
    g.restore();
  }
}

/** What the phone and the post do to a picture. */
function finish(g: G, { light, time }: Shot, rnd: () => number) {
  const d = g.getImageData(0, 0, W, H);
  const noise = light === 'day' ? 15 : light === 'dusk' ? 24 : 32;
  const px = d.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = (rnd() - 0.5) * noise;
      const far = ((x / W - 0.5) ** 2 + (y / H - 0.5) ** 2) * 0.72;
      // Washed out in the dark parts, a little warm, darker in the corners.
      px[i] = (px[i] * 0.93 + 13 + n) * (1 - far);
      px[i + 1] = (px[i + 1] * 0.92 + 11 + n) * (1 - far);
      px[i + 2] = (px[i + 2] * 0.87 + 13 + n) * (1 - far);
    }
  }
  g.putImageData(d, 0, 0);
  if (!time) return;
  g.font = "600 25px 'Martian Mono Variable', monospace";
  g.textAlign = 'right';
  g.fillStyle = 'rgba(255, 158, 60, .85)';
  g.fillText(time, W - 30, H - 28);
}
