import type { Landmark, LandmarkKind } from '../cities/types';
import { disc, type Ctx } from './aerial';

const SHADE = 'rgba(28, 34, 44, .38)';

function shadowed(g: Ctx, offset: number, shape: () => void, fill: string) {
  g.save();
  g.translate(offset, offset);
  g.fillStyle = SHADE;
  shape();
  g.restore();
  g.fillStyle = fill;
  shape();
}

const slab = (g: Ctx, x: number, y: number, w: number, h: number, tall: number, colour: string) => {
  shadowed(g, tall * 0.16, () => g.fillRect(x, y, w, h), colour);
  g.strokeStyle = 'rgba(255, 255, 255, .35)';
  g.lineWidth = 0.07;
  g.strokeRect(x + 0.06, y + 0.06, w - 0.12, h - 0.12);
};

/** A pitched roof with the ridge along x. */
function pitched(g: Ctx, x: number, y: number, w: number, h: number, light: string, dark: string, tall = 2) {
  shadowed(g, tall * 0.16, () => g.fillRect(x, y, w, h), light);
  g.fillStyle = dark;
  g.fillRect(x, y + h / 2, w, h / 2);
}

const DRAW: Record<LandmarkKind, (g: Ctx, paint?: string) => void> = {
  stadium(g) {
    // It has to fit between four streets.
    g.scale(0.86, 0.86);
    const ring = (rx: number, ry: number) => () => {
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, 7);
      g.fill();
    };
    shadowed(g, 0.4, ring(3, 2.2), '#d9d6c8');
    // Stands, sector by sector.
    for (let i = 0; i < 28; i++) {
      g.fillStyle = i % 2 ? '#7e93a5' : '#93a6b4';
      const a = (i / 28) * Math.PI * 2;
      const b = ((i + 0.9) / 28) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 2.8, Math.sin(a) * 2.02);
      g.lineTo(Math.cos(b) * 2.8, Math.sin(b) * 2.02);
      g.lineTo(Math.cos(b) * 2.1, Math.sin(b) * 1.36);
      g.lineTo(Math.cos(a) * 2.1, Math.sin(a) * 1.36);
      g.fill();
    }
    g.fillStyle = '#b4573f';
    ring(2.02, 1.3)();
    g.fillStyle = '#5f9a4c';
    g.fillRect(-1.45, -0.85, 2.9, 1.7);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(255, 255, 255, .09)';
      g.fillRect(-1.45 + i * 0.6, -0.85, 0.3, 1.7);
    }
    g.strokeStyle = '#f0f0e6';
    g.lineWidth = 0.05;
    g.strokeRect(-1.35, -0.75, 2.7, 1.5);
    g.beginPath();
    g.moveTo(0, -0.75);
    g.lineTo(0, 0.75);
    g.moveTo(0.3, 0);
    g.arc(0, 0, 0.3, 0, 7);
    g.stroke();
  },
  church(g) {
    pitched(g, -0.6, -0.45, 1.9, 0.9, '#a0705c', '#7c5144', 3);
    pitched(g, 0, -0.85, 0.6, 1.7, '#a0705c', '#8a5c4c', 3);
    shadowed(g, 0.7, () => g.fillRect(-1.25, -0.4, 0.8, 0.8), '#e6e0cf');
    g.fillStyle = '#5b8a7a';
    g.beginPath();
    g.moveTo(-1.25, -0.4);
    g.lineTo(-0.45, -0.4);
    g.lineTo(-0.85, 0);
    g.fill();
    g.fillStyle = '#79a896';
    g.beginPath();
    g.moveTo(-1.25, -0.4);
    g.lineTo(-0.85, 0);
    g.lineTo(-1.25, 0.4);
    g.fill();
    g.fillStyle = '#e8c55a';
    disc(g, -0.85, 0, 0.1);
  },
  bank(g) {
    slab(g, -2, -1.05, 4, 2.1, 4, '#ddd6c2');
    g.fillStyle = '#c9c0a8';
    g.fillRect(-1.4, -0.7, 2.8, 1.4);
    // A glass dome over the hall.
    shadowed(g, 0.14, () => disc(g, 0, 0, 0.62), '#8fb7bd');
    g.strokeStyle = '#eef5f2';
    g.lineWidth = 0.05;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      g.moveTo(Math.cos(a) * 0.62, Math.sin(a) * 0.62);
      g.lineTo(-Math.cos(a) * 0.62, -Math.sin(a) * 0.62);
    }
    g.stroke();
    g.fillStyle = '#e8c55a';
    disc(g, 0, 0, 0.16);
    // Columns at the entrance.
    g.fillStyle = '#fbf7ea';
    for (let i = 0; i < 7; i++) disc(g, -1.5 + i * 0.5, 1.12, 0.1);
  },
  theatre(g, paint = '#a5583f') {
    slab(g, -1.6, -1, 3.2, 1.6, 4, paint);
    g.fillStyle = 'rgba(255, 255, 255, .14)';
    g.fillRect(-0.7, -0.85, 1.4, 1.2);
    shadowed(
      g,
      0.2,
      () => {
        g.beginPath();
        g.arc(0, 0.6, 1.1, 0, Math.PI);
        g.fill();
      },
      '#e2d5b6',
    );
    g.strokeStyle = '#a98d58';
    g.lineWidth = 0.05;
    for (const r of [0.45, 0.78]) {
      g.beginPath();
      g.arc(0, 0.6, r, 0, Math.PI);
      g.stroke();
    }
  },
  station(g) {
    g.scale(0.74, 0.86);
    // Tracks, two trains and a glass hall.
    for (const y of [-0.85, -0.35, 0.95]) {
      g.strokeStyle = '#7d6b57';
      g.lineWidth = 0.34;
      g.setLineDash([0.07, 0.11]);
      line(g, -3, y, 3, y);
      g.setLineDash([]);
      g.strokeStyle = '#c4c2b8';
      g.lineWidth = 0.04;
      line(g, -3, y - 0.1, 3, y - 0.1);
      line(g, -3, y + 0.1, 3, y + 0.1);
    }
    for (const [x, y, c] of [[-2.8, -0.85, '#b4432f'], [0.6, 0.95, '#2f5a6d']] as const) {
      for (let i = 0; i < 3; i++) shadowed(g, 0.1, () => g.fillRect(x + i * 0.78, y - 0.15, 0.72, 0.3), c);
    }
    shadowed(g, 0.45, () => g.fillRect(-1.9, -0.18, 3.8, 0.88), '#9dbcc0');
    g.fillStyle = 'rgba(255, 255, 255, .22)';
    g.fillRect(-1.9, -0.18, 3.8, 0.44);
    g.strokeStyle = '#eef3ee';
    g.lineWidth = 0.05;
    for (let i = 0; i <= 8; i++) line(g, -1.9 + i * 0.475, -0.18, -1.9 + i * 0.475, 0.7);
  },
  ferris(g) {
    // A wheel seen from above is a line, so here it lies in its own long shadow.
    g.strokeStyle = SHADE;
    g.lineWidth = 0.09;
    g.beginPath();
    g.ellipse(0.55, 0.5, 1.15, 0.8, 0.6, 0, 7);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI;
      g.moveTo(0.55 + Math.cos(a) * 1, 0.5 + Math.sin(a) * 0.9);
      g.lineTo(0.55 - Math.cos(a) * 1, 0.5 - Math.sin(a) * 0.9);
    }
    g.stroke();
    g.strokeStyle = '#f2eee0';
    g.lineWidth = 0.13;
    line(g, -1.2, -0.6, 0.5, -0.6);
    ['#d9553c', '#e8b93f', '#4b9aa8', '#d9553c', '#e8b93f'].forEach((c, i) => {
      g.fillStyle = c;
      disc(g, -1.2 + i * 0.42, -0.6, 0.15);
    });
    for (const [x, y, c] of [[-0.9, 0.7, '#d9553c'], [1.05, -0.8, '#4b9aa8']] as const) {
      shadowed(g, 0.12, () => disc(g, x, y, 0.42), c);
      g.fillStyle = '#f6f0df';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, 0.42, a, a + 0.75);
        g.fill();
      }
    }
  },
  crane(g) {
    g.strokeStyle = SHADE;
    g.lineWidth = 0.3;
    line(g, -0.4, 0.45, 2.9, 0.45);
    g.fillStyle = '#c0672a';
    g.fillRect(-0.55, -0.6, 0.16, 1.2);
    g.fillRect(0.4, -0.6, 0.16, 1.2);
    g.fillStyle = '#e88a3a';
    g.fillRect(-0.9, -0.16, 3.6, 0.32);
    g.strokeStyle = '#8f4716';
    g.lineWidth = 0.04;
    for (let x = -0.8; x < 2.6; x += 0.3) (line(g, x, -0.16, x + 0.3, 0.16), line(g, x, 0.16, x + 0.3, -0.16));
    g.fillStyle = '#f3efe2';
    g.fillRect(1.3, -0.22, 0.4, 0.44);
  },
  ship(g, paint = '#2f5a6d') {
    const hull = () => {
      g.beginPath();
      g.moveTo(-2.7, -0.62);
      g.lineTo(1.7, -0.7);
      g.quadraticCurveTo(2.8, -0.45, 3.2, 0);
      g.quadraticCurveTo(2.8, 0.45, 1.7, 0.7);
      g.lineTo(-2.7, 0.62);
      g.quadraticCurveTo(-2.95, 0, -2.7, -0.62);
      g.fill();
    };
    shadowed(g, 0.24, hull, paint);
    g.save();
    g.scale(0.92, 0.84);
    g.fillStyle = '#a9665a';
    hull();
    g.restore();
    const colours = ['#c99a35', '#d8d5c8', '#5b86a0', '#b4472f', '#5f7f58'];
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 3; k++) {
        g.fillStyle = colours[(i * 2 + k) % 5];
        g.fillRect(-1.45 + i * 0.62, -0.5 + k * 0.34, 0.57, 0.31);
      }
    }
    shadowed(g, 0.18, () => g.fillRect(-2.45, -0.5, 0.7, 1), '#f1efe4');
    g.fillStyle = '#b4432f';
    g.fillRect(-2.3, -0.16, 0.3, 0.32);
  },
  boat(g, paint = '#e9e4d4') {
    const hull = () => {
      g.beginPath();
      g.moveTo(-0.7, -0.24);
      g.quadraticCurveTo(0.4, -0.34, 0.85, 0);
      g.quadraticCurveTo(0.4, 0.34, -0.7, 0.24);
      g.fill();
    };
    shadowed(g, 0.1, hull, paint);
    g.fillStyle = '#f8f6ec';
    g.fillRect(-0.4, -0.13, 0.55, 0.26);
  },
  tanks(g) {
    for (const [x, r] of [[-1, 0.7], [0.55, 0.6], [1.4, 0.36]] as const) {
      shadowed(g, 0.32, () => disc(g, x, 0, r), '#d9d9d0');
      const shine = g.createRadialGradient(x - r * 0.4, -r * 0.4, 0, x, 0, r);
      shine.addColorStop(0, 'rgba(255, 255, 255, .7)');
      shine.addColorStop(1, 'rgba(120, 130, 135, .35)');
      g.fillStyle = shine;
      disc(g, x, 0, r);
      g.strokeStyle = '#8c918e';
      g.lineWidth = 0.05;
      line(g, x, 0, x + r * 0.7, r * 0.7);
    }
  },
  chimney(g) {
    g.strokeStyle = SHADE;
    g.lineWidth = 0.42;
    line(g, 0, 0, 1.7, 1.7);
    g.fillStyle = '#c9574a';
    disc(g, 0, 0, 0.36);
    g.fillStyle = '#efe9da';
    disc(g, 0, 0, 0.27);
    g.fillStyle = '#2b2826';
    disc(g, 0, 0, 0.17);
    [[0.35, -0.35, 0.3], [0.85, -0.75, 0.45], [1.5, -1.15, 0.6]].forEach(([x, y, r], i) => {
      g.fillStyle = `rgba(235, 235, 235, ${0.5 - i * 0.12})`;
      disc(g, x, y, r);
    });
  },
  shaft(g) {
    slab(g, -1.3, 0.1, 1.5, 0.9, 2, '#7f8a8c');
    g.strokeStyle = SHADE;
    g.lineWidth = 0.14;
    line(g, 0.5, 0, 1.5, 1.1);
    g.strokeStyle = '#c0672a';
    g.lineWidth = 0.1;
    line(g, -0.4, -0.9, 0.9, 0.3);
    line(g, 0.9, -0.9, -0.4, 0.3);
    g.lineWidth = 0.12;
    g.beginPath();
    g.arc(0.25, -0.3, 0.42, 0, 7);
    g.stroke();
    // Spoil heap.
    for (const [r, c] of [[0.7, '#6a6560'], [0.46, '#7d7771'], [0.22, '#948d86']] as const) {
      g.fillStyle = c;
      disc(g, -0.95 - r * 0.1, -0.6 - r * 0.1, r * 0.8);
    }
  },
  plane(g, paint = '#3f7f95') {
    const body = () => {
      g.beginPath();
      g.ellipse(0, 0, 1.35, 0.17, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(0.35, 0);
      g.lineTo(-0.35, -1.25);
      g.lineTo(-0.62, -1.25);
      g.lineTo(-0.25, 0);
      g.lineTo(-0.62, 1.25);
      g.lineTo(-0.35, 1.25);
      g.fill();
      g.beginPath();
      g.moveTo(-0.95, 0);
      g.lineTo(-1.3, -0.5);
      g.lineTo(-1.45, -0.5);
      g.lineTo(-1.25, 0);
      g.lineTo(-1.45, 0.5);
      g.lineTo(-1.3, 0.5);
      g.fill();
    };
    shadowed(g, 0.18, body, '#f4f3ec');
    g.fillStyle = paint;
    g.fillRect(-1.42, -0.05, 0.6, 0.1);
    g.fillStyle = '#3a444a';
    g.fillRect(1.02, -0.07, 0.12, 0.14);
    g.fillStyle = '#b9bcb6';
    for (const y of [-0.55, 0.55]) g.fillRect(-0.12, y - 0.08, 0.36, 0.16);
  },
  runway(g) {
    g.fillStyle = '#55595b';
    g.fillRect(-10, -1.1, 20, 2.2);
    g.fillStyle = '#e8e7dc';
    g.fillRect(-10, -1, 20, 0.07);
    g.fillRect(-10, 0.93, 20, 0.07);
    for (let x = -6.6; x < 6.4; x += 1.3) g.fillRect(x, -0.05, 0.75, 0.1);
    for (const x of [-9.7, 8.5]) for (let i = 0; i < 6; i++) g.fillRect(x, -0.82 + i * 0.29, 1.2, 0.15);
    // Taxiways to the apron.
    g.fillStyle = '#5f6365';
    for (const x of [-7.6, 5.4]) g.fillRect(x, -3.7, 0.9, 2.62);
    g.fillStyle = '#d8b23f';
    for (const x of [-7.18, 5.82]) g.fillRect(x, -3.7, 0.06, 2.6);
  },
  terminal(g) {
    shadowed(
      g,
      0.5,
      () => {
        g.beginPath();
        g.moveTo(-4.8, 0.35);
        g.quadraticCurveTo(0, -1.5, 4.8, 0.35);
        g.lineTo(4.8, 0.75);
        g.quadraticCurveTo(0, 0.2, -4.8, 0.75);
        g.fill();
      },
      '#dcdcd2',
    );
    g.strokeStyle = '#8fb1ba';
    g.lineWidth = 0.14;
    g.beginPath();
    g.moveTo(-4.4, 0.46);
    g.quadraticCurveTo(0, -0.7, 4.4, 0.46);
    g.stroke();
    // Gates.
    g.fillStyle = '#c3c4ba';
    for (const x of [-2.6, 2.4]) g.fillRect(x - 0.1, 0.4, 0.2, 0.9);
  },
  fountain(g) {
    g.fillStyle = '#d8ccab';
    disc(g, 0, 0, 0.95);
    g.fillStyle = '#efe9da';
    disc(g, 0, 0, 0.62);
    g.fillStyle = '#6fb0c2';
    disc(g, 0, 0, 0.5);
    g.fillStyle = 'rgba(255, 255, 255, .75)';
    for (let i = 0; i < 8; i++) disc(g, Math.cos(i * 0.785) * 0.28, Math.sin(i * 0.785) * 0.28, 0.06);
    g.fillStyle = '#efe9da';
    disc(g, 0, 0, 0.13);
  },
  hospital(g) {
    slab(g, -1.5, -0.95, 3, 0.7, 5, '#e9e8de');
    slab(g, -1.5, 0.25, 3, 0.7, 5, '#e9e8de');
    slab(g, -0.4, -0.95, 0.8, 1.9, 5, '#dfded3');
    g.fillStyle = '#c9413a';
    g.fillRect(-0.11, -0.36, 0.22, 0.72);
    g.fillRect(-0.36, -0.11, 0.72, 0.22);
  },
  salt(g) {
    // Evaporation ponds, each a little further than the last.
    const colours = ['#8fb9b4', '#a9c6b8', '#d9b8ac', '#e6cfc2', '#eee7de', '#f7f5ef'];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#c9b68c';
        g.fillRect(-2.4 + i * 1.6, -1.8 + r * 1.6, 1.58, 1.58);
        g.fillStyle = colours[r * 3 + i];
        g.fillRect(-2.3 + i * 1.6, -1.7 + r * 1.6, 1.38, 1.38);
      }
    }
    g.fillStyle = '#fbfaf5';
    for (const [x, y] of [[1.2, 0.25], [1.75, 0.5], [1.3, 0.85]]) {
      g.beginPath();
      g.arc(x, y, 0.24, 0, 7);
      g.fill();
    }
  },
  lighthouse(g) {
    g.fillStyle = '#8f897c';
    disc(g, 0, 0, 0.7);
    g.strokeStyle = SHADE;
    g.lineWidth = 0.4;
    line(g, 0, 0, 1.2, 1.2);
    for (const [r, c] of [[0.42, '#f4f0e4'], [0.32, '#c9413a'], [0.2, '#f4f0e4'], [0.1, '#ffd35c']] as const) {
      g.fillStyle = c;
      disc(g, 0, 0, r);
    }
  },
  skyscraper(g) {
    // Three steps, each narrower and higher than the last, and a mast.
    g.strokeStyle = SHADE;
    g.lineWidth = 0.14;
    line(g, 0.6, 0.6, 2.5, 2.5);
    slab(g, -1.5, -1.5, 3, 3, 4, '#5b6b78');
    slab(g, -1.1, -1.1, 2.2, 2.2, 3, '#71828f');
    slab(g, -0.7, -0.7, 1.4, 1.4, 3, '#90a1ab');
    g.strokeStyle = 'rgba(20, 28, 34, .4)';
    g.lineWidth = 0.05;
    for (const d of [-0.35, 0, 0.35]) {
      line(g, d, -0.7, d, 0.7);
      line(g, -0.7, d, 0.7, d);
    }
    g.fillStyle = '#d8dcd6';
    disc(g, 0, 0, 0.3);
    g.fillStyle = '#c9413a';
    disc(g, 0, 0, 0.14);
  },
  police(g) {
    slab(g, -1.5, -0.9, 3, 1.3, 4, '#8194a8');
    g.fillStyle = '#6b7f94';
    g.fillRect(-1.2, -0.65, 1.4, 0.8);
    g.fillStyle = '#e8c55a';
    disc(g, 0.85, -0.25, 0.26);
    // Cars in the yard.
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#f0f0ea';
      g.fillRect(-1.3 + i * 0.7, 0.62, 0.32, 0.5);
      g.fillStyle = '#2f5fd0';
      g.fillRect(-1.3 + i * 0.7, 0.82, 0.32, 0.12);
    }
  },
};

function line(g: Ctx, x0: number, y0: number, x1: number, y1: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/** What a ship under way leaves behind. One at the quay has none. */
export function drawWake(g: Ctx, { kind, x, y }: Landmark) {
  g.save();
  g.translate(x, y);
  if (kind === 'ship') {
    g.strokeStyle = 'rgba(255, 255, 255, .3)';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(3.2, 0);
    g.quadraticCurveTo(0, -1.2, -3.4, -1.15);
    g.moveTo(3.2, 0);
    g.quadraticCurveTo(0, 1.2, -3.4, 1.15);
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(255, 255, 255, .35)';
    g.lineWidth = 0.06;
    line(g, -0.7, -0.24, -1.9, -0.5);
    line(g, -0.7, 0.24, -1.9, 0.5);
  }
  g.restore();
}

export function drawLandmark(g: Ctx, { kind, x, y, turn = 0, paint }: Landmark) {
  g.save();
  g.translate(x, y);
  g.rotate((turn * Math.PI) / 2);
  DRAW[kind](g, paint);
  g.restore();
}

type Light = [x: number, y: number, radius: number, alpha: number, colour?: string];

/** Lights that stay on after dark. */
export function landmarkLights({ kind, x, y }: Landmark): Light[] {
  switch (kind) {
    case 'bank':
    case 'theatre':
      return [[x, y + 1.2, 2.6, 0.5], [x, y, 1.4, 0.35]];
    case 'station':
      return [[x - 1, y + 0.2, 2, 0.45], [x + 1, y + 0.2, 2, 0.45]];
    case 'ferris':
      return [[x - 0.6, y - 0.6, 1.5, 0.6, '255, 120, 90'], [x + 0.9, y - 0.7, 1.2, 0.5, '110, 210, 230'], [x - 0.9, y + 0.7, 1.1, 0.5, '255, 210, 90']];
    case 'terminal':
      return [-3.6, -1.2, 1.2, 3.6].map((d): Light => [x + d, y + 0.5, 1.9, 0.45]);
    case 'runway':
      return Array.from({ length: 22 }, (_, i): Light => [x - 9.9 + Math.floor(i / 2) * 1.98, y + (i % 2 ? 1.05 : -1.05), 0.42, 0.95, i < 2 || i > 19 ? '120, 255, 160' : '255, 244, 210']);
    case 'chimney':
      return [[x, y, 0.9, 0.8, '255, 80, 60']];
    case 'skyscraper':
      return [[x, y, 0.9, 0.9, '255, 80, 60'], [x - 1.3, y + 1.3, 1.5, 0.45], [x + 1.3, y - 1.3, 1.5, 0.45], [x + 1.3, y + 1.3, 1.5, 0.45]];
    case 'police':
      return [[x - 0.4, y, 1.6, 0.5, '90, 130, 255'], [x + 1, y + 0.9, 1.6, 0.35]];
    case 'plane':
      return [[x, y, 1.5, 0.2, '220, 230, 255']];
    case 'shaft':
    case 'church':
    case 'fountain':
      return [[x, y, 1.8, 0.4]];
    default:
      return [];
  }
}
