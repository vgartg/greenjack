import type { Wear } from '../garage';
import type { Ctx } from './aerial';
import { GLOW, PAINT } from './car';

/** The things from the garage on the car seen from above. The car stands at 0, 0 and looks along x. */

const CREAM = '#f1f2e6';
const oval = (g: Ctx, x: number, y: number, rx: number, ry: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};
const box = (g: Ctx, x: number, y: number, w: number, h: number, fill: string) => {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
};

/** Light on the street around the car. */
export function drawGlow(g: Ctx, { glow }: Wear, l: number, time: number) {
  if (!glow) return;
  const all = GLOW[glow];
  const light = g.createRadialGradient(0, 0, 0.2, 0, 0, l * 1.15);
  const color = all[Math.floor(time * 1.5) % all.length];
  light.addColorStop(0, `${color}d0`);
  light.addColorStop(1, `${color}00`);
  oval(g, 0, 0, l * 1.15, l * 0.85, '');
  g.fillStyle = light;
  g.fill();
}

export function bodyPaint(g: Ctx, { paint }: Wear, l: number, time: number): string | CanvasGradient {
  if (paint === 'chrome' || paint === 'gold') {
    const shine = g.createLinearGradient(0, -0.28, 0, 0.28);
    const [dark, mid, light] = paint === 'gold' ? ['#a8741a', '#e3ad2f', '#fff0b0'] : ['#74858e', '#c9d3d8', '#ffffff'];
    [dark, light, mid, light, dark].forEach((c, i) => shine.addColorStop(i / 4, c));
    return shine;
  }
  if (paint === 'chameleon') {
    const shine = g.createLinearGradient(-l / 2, 0, l / 2, 0);
    [0, 50, 100].forEach((d, i) => shine.addColorStop(i / 2, `hsl(${(time * 40 + d) % 360} 62% 52%)`));
    return shine;
  }
  return PAINT[paint ?? 'orange'];
}

/** On the body, under the windows. */
export function drawStripe(g: Ctx, { stripe, paint }: Wear, l: number, w: number) {
  if (paint === 'odd') box(g, -l * 0.02, 0, l * 0.26, w / 2, '#4f7f96');
  switch (stripe) {
    case 'twin':
      box(g, -l / 2 + 0.03, -0.1, l - 0.06, 0.07, CREAM);
      box(g, -l / 2 + 0.03, 0.03, l - 0.06, 0.07, CREAM);
      break;
    case 'checks':
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) box(g, -l / 2 + 0.06 + i * ((l - 0.12) / 9), s * (w / 2 - 0.05) - 0.05, (l - 0.12) / 9, 0.1, (i + (s + 1) / 2) % 2 ? '#171d1f' : CREAM);
      break;
    case 'number':
      oval(g, l * 0.34, 0, 0.13, 0.13, CREAM);
      box(g, l * 0.34 - 0.04, -0.07, 0.03, 0.14, '#171d1f');
      box(g, l * 0.34 + 0.02, -0.07, 0.03, 0.14, '#171d1f');
      break;
    case 'lights':
      ['#ff4a36', '#ffc531', '#39e288'].forEach((c, i) => oval(g, l * 0.34, (i - 1) * 0.15, 0.06, 0.06, c));
      break;
    case 'wave':
      g.strokeStyle = '#22b267';
      g.lineWidth = 0.13;
      g.beginPath();
      for (let i = 0; i <= 12; i++) g[i ? 'lineTo' : 'moveTo'](-l / 2 + 0.05 + (i / 12) * (l - 0.1), Math.sin(i * 1.05) * 0.14);
      g.stroke();
      break;
    case 'flames':
      for (const [y, d, c] of [
        [-0.17, 0.62, '#ffcf3f'],
        [0, 0.8, '#ffcf3f'],
        [0.17, 0.62, '#ffcf3f'],
        [-0.09, 0.45, '#f2502c'],
        [0.09, 0.45, '#f2502c'],
      ] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(l / 2 - 0.02, y - 0.08);
        g.lineTo(l / 2 - 0.02, y + 0.08);
        g.lineTo(l / 2 - d, y);
        g.fill();
      }
  }
}

/** On the roof, above everything. */
export function drawRoof(g: Ctx, { roof }: Wear, l: number, time: number) {
  const x = -l * 0.12;
  switch (roof) {
    case 'case':
      box(g, x - 0.16, -0.14, 0.32, 0.28, '#5d361c');
      box(g, x - 0.13, -0.11, 0.26, 0.22, '#b87443');
      break;
    case 'ladder':
      g.strokeStyle = '#d9a060';
      g.lineWidth = 0.045;
      g.beginPath();
      for (const y of [-0.1, 0.1]) (g.moveTo(-l / 2 - 0.1, y), g.lineTo(l / 2 - 0.15, y));
      for (let i = 0; i < 6; i++) (g.moveTo(-l / 2 + i * 0.2, -0.1), g.lineTo(-l / 2 + i * 0.2, 0.1));
      g.stroke();
      break;
    case 'duck':
      oval(g, x - 0.03, 0, 0.22, 0.17, '#e0ad1f');
      oval(g, x - 0.03, 0, 0.19, 0.14, '#ffd23c');
      oval(g, x + 0.13, 0, 0.11, 0.11, '#ffe27a');
      oval(g, x + 0.26, 0, 0.05, 0.07, '#f07a26');
      break;
    case 'melon':
      oval(g, x, 0, 0.23, 0.17, '#b88f25');
      oval(g, x, 0, 0.2, 0.14, '#e9c64e');
      break;
    case 'pizza':
      box(g, x - 0.1, -0.24, 0.2, 0.48, '#171d1f');
      box(g, x - 0.075, -0.215, 0.15, 0.43, CREAM);
      box(g, x - 0.02, -0.16, 0.04, 0.32, '#c8402c');
      break;
    case 'boat':
      for (const [s, c] of [
        [1, '#3f6f8f'],
        [0.78, CREAM],
        [0.6, '#c9693f'],
      ] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x + 0.62 * s, 0);
        g.quadraticCurveTo(x + 0.3 * s, 0.24 * s, x - 0.42 * s, 0.17 * s);
        g.lineTo(x - 0.42 * s, -0.17 * s);
        g.quadraticCurveTo(x + 0.3 * s, -0.24 * s, x + 0.62 * s, 0);
        g.fill();
      }
      break;
    case 'ball':
      oval(g, x, 0, 0.19, 0.19, '#6f828b');
      oval(g, x, 0, 0.165, 0.165, '#c9d6dc');
      for (let i = 0; i < 5; i++) {
        const a = time * 2 + i * 1.256;
        oval(g, x + Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.025, 0.025, '#fff');
        oval(g, x + Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.06, 0.06, 'rgba(255, 255, 255, .55)');
      }
      break;
    case 'crown':
      g.fillStyle = '#8f6214';
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 0.14 : 0.24;
        g[i ? 'lineTo' : 'moveTo'](x + Math.cos((i * Math.PI) / 8) * r, Math.sin((i * Math.PI) / 8) * r);
      }
      g.fill();
      oval(g, x, 0, 0.15, 0.15, '#f6cf62');
      oval(g, x, 0, 0.08, 0.08, '#a3213a');
  }
}

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  t: number;
}
const LIVES: Record<string, number> = { smoke: 1.1, petals: 1.8, bubbles: 1.6, sparks: 0.45, bills: 2 };
const EVERY: Record<string, number> = { smoke: 0.09, petals: 0.13, bubbles: 0.15, sparks: 0.04, bills: 0.2 };

/** What the car leaves behind while it drives. */
export class Trail {
  private puffs: Puff[] = [];
  private wait = 0;
  private last: [number, number] | null = null;

  /** Where the car is now, or null. Nothing flies while it waits. */
  move(kind: string | undefined, pose: [number, number, number] | null, l: number, dt: number) {
    for (const p of this.puffs) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.puffs = this.puffs.filter((p) => p.t < (LIVES[kind ?? ''] ?? 0));
    const went = pose && this.last ? Math.hypot(pose[0] - this.last[0], pose[1] - this.last[1]) : 0;
    this.last = pose && [pose[0], pose[1]];
    // Farther than any car can go: it has been put somewhere else.
    if (!kind || !pose || went < 0.002 || went > 3 || (this.wait -= dt) > 0) return;
    this.wait = EVERY[kind];
    const [x, y, a] = pose;
    const fast = kind === 'sparks' ? 1.6 : 0.35;
    this.puffs.push({ x: x - Math.cos(a) * l * 0.55, y: y - Math.sin(a) * l * 0.55, vx: (Math.random() - 0.5) * fast, vy: (Math.random() - 0.5) * fast, a: Math.random() * 6, t: 0 });
  }

  draw(g: Ctx, kind: string | undefined) {
    if (!kind) return;
    for (const { x, y, a, t } of this.puffs) {
      const old = t / LIVES[kind];
      g.globalAlpha = Math.max(0, 1 - old);
      g.save();
      g.translate(x, y);
      g.rotate(a + (kind === 'bills' || kind === 'petals' ? t * 2 : 0));
      if (kind === 'smoke') oval(g, 0, 0, 0.12 + old * 0.3, 0.12 + old * 0.3, 'rgba(150, 160, 164, .7)');
      else if (kind === 'petals') oval(g, 0, 0, 0.12, 0.06, '#f19bb4');
      else if (kind === 'sparks') box(g, -0.08, -0.02, 0.16, 0.04, '#ffd75e');
      else if (kind === 'bills') {
        box(g, -0.16, -0.08, 0.32, 0.16, '#8fc79b');
        oval(g, 0, 0, 0.045, 0.045, '#3f7a50');
      } else {
        g.strokeStyle = '#bfe6f2';
        g.lineWidth = 0.03;
        g.beginPath();
        g.arc(0, 0, 0.07 + old * 0.09, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    g.globalAlpha = 1;
  }
}
