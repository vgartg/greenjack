import type { Placed } from '../city/places';
import type { PlaceKind } from '../missions/types';
import { disc, type Ctx } from './aerial';

const SHADE = 'rgba(28, 34, 44, .38)';

/** The front faces down (+y). The yard is 2.5 wide and 2.4 deep around the origin. */
const DRAW: Record<PlaceKind, (g: Ctx, block: Block) => void> = {
  garage(g, block) {
    block(-1.1, -1.2, 2.2, 1.35, 2, '#8a6f5c');
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#e8e2d0';
      g.fillRect(-1 + i * 0.7, 0, 0.58, 0.2);
      g.fillStyle = 'rgba(60, 50, 40, .45)';
      for (let k = 0; k < 3; k++) g.fillRect(-1 + i * 0.7, 0.03 + k * 0.06, 0.58, 0.02);
    }
    vents(g, -0.7, -0.85, 2);
  },
  depot(g, block) {
    for (let i = 0; i < 4; i++) {
      block(-1.15 + i * 0.58, -1.2, 0.36, 1.2, i ? 0 : 2, '#a3b1ad');
      block(-0.79 + i * 0.58, -1.2, 0.22, 1.2, 0, '#6f8f98');
    }
    for (const [x, c] of [[-1.05, '#d9a53a'], [0.75, '#d9a53a']] as const) {
      block(x, 0.22, 0.34, 0.85, 1, c);
      g.fillStyle = '#28343a';
      g.fillRect(x + 0.05, 0.92, 0.24, 0.1);
    }
  },
  bank(g, block) {
    block(-1.15, -1.25, 2.3, 1.75, 4, '#ddd6c2');
    block(-0.85, -1, 1.7, 1.2, 0, '#c9bfa4');
    g.fillStyle = SHADE;
    disc(g, 0.08, -0.32, 0.5);
    g.fillStyle = '#d9b244';
    disc(g, 0, -0.4, 0.5);
    g.fillStyle = '#f3d878';
    disc(g, -0.12, -0.52, 0.24);
    g.fillStyle = '#fbf7ea';
    for (let i = 0; i < 6; i++) disc(g, -0.95 + i * 0.38, 0.6, 0.09);
  },
  hospital(g, block) {
    block(-1.15, -1.25, 0.75, 1.75, 5, '#eceae0');
    block(0.4, -1.25, 0.75, 1.75, 5, '#eceae0');
    block(-0.5, -1, 1, 0.9, 4, '#dddbd0');
    g.fillStyle = '#cf3f36';
    g.fillRect(-0.1, -0.88, 0.2, 0.66);
    g.fillRect(-0.33, -0.65, 0.66, 0.2);
    block(0.55, 0.65, 0.3, 0.55, 1, '#ffffff');
    g.fillStyle = '#cf3f36';
    g.fillRect(0.55, 0.85, 0.3, 0.1);
  },
  villa(g, block) {
    g.fillStyle = '#7fa862';
    g.fillRect(-1.2, -1.3, 2.4, 2.1);
    block(-1, -1.15, 1.35, 1.1, 2, '#c06a4a');
    g.fillStyle = '#a05239';
    g.beginPath();
    g.moveTo(-1, -0.05);
    g.lineTo(-0.55, -0.6);
    g.lineTo(-0.1, -0.6);
    g.lineTo(0.35, -0.05);
    g.fill();
    g.fillStyle = '#efe9da';
    g.beginPath();
    g.roundRect(0.52, -1.1, 0.62, 1.05, 0.22);
    g.fill();
    g.fillStyle = '#58b7cc';
    g.beginPath();
    g.roundRect(0.6, -1.02, 0.46, 0.89, 0.18);
    g.fill();
    for (const x of [-0.95, -0.55, 0.75, 1.05]) {
      g.fillStyle = '#4d7a45';
      disc(g, x, 0.5, 0.18);
      g.fillStyle = '#6b9a5b';
      disc(g, x - 0.05, 0.45, 0.1);
    }
  },
  market(g, block) {
    const colours = ['#d9553c', '#3f8f86', '#e0ad3c'];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 3; i++) {
        const [x, y] = [-1.15 + i * 0.8, -1.2 + r * 0.85];
        block(x, y, 0.68, 0.62, 1, '#f4eedc');
        g.fillStyle = colours[(i + r) % 3];
        for (let k = 0; k < 3; k++) g.fillRect(x + k * 0.24, y, 0.12, 0.62);
      }
    }
    ['#d9553c', '#e0ad3c', '#6b9a5b', '#c97ba0'].forEach((c, i) => {
      g.fillStyle = c;
      disc(g, -0.95 + (i > 1 ? i + 1.3 : i) * 0.36, 0.7, 0.12);
    });
  },
  office(g, block) {
    block(-1.1, -1.2, 2.2, 1.6, 2, '#c7cdca');
    block(-0.85, -1, 1.35, 1.15, 5, '#6d98a6');
    g.strokeStyle = 'rgba(230, 244, 246, .6)';
    g.lineWidth = 0.04;
    g.beginPath();
    for (let i = 1; i < 5; i++) {
      g.moveTo(-0.85 + i * 0.27, -1);
      g.lineTo(-0.85 + i * 0.27, 0.15);
    }
    for (let i = 1; i < 4; i++) {
      g.moveTo(-0.85, -1 + i * 0.29);
      g.lineTo(0.5, -1 + i * 0.29);
    }
    g.stroke();
    vents(g, 0.72, -0.8, 1);
  },
  warehouse(g, block) {
    block(-1.15, -1.25, 2.3, 1.4, 2, '#8f9b8c');
    g.fillStyle = 'rgba(255, 255, 255, .16)';
    g.fillRect(-1.15, -1.25, 2.3, 0.7);
    g.fillStyle = 'rgba(0, 0, 0, .1)';
    for (let x = -1.05; x < 1.15; x += 0.2) g.fillRect(x, -1.25, 0.04, 1.4);
    for (const [x, y, c] of [[-1.1, 0.4, '#b4472f'], [-1.1, 0.72, '#2f6a86'], [0.55, 0.4, '#c99a35']] as const) block(x, y, 0.58, 0.27, 1, c);
  },
  petrol(g, block) {
    block(-1.1, -1.25, 2.2, 0.75, 1, '#d8d3c4');
    block(-0.95, -0.25, 1.9, 0.95, 3, '#f3f0e6');
    g.fillStyle = '#d9553c';
    g.fillRect(-0.95, -0.25, 1.9, 0.16);
    g.fillRect(-0.95, 0.54, 1.9, 0.16);
    g.fillStyle = '#e0ad3c';
    disc(g, 0, 0.22, 0.2);
  },
  museum(g, block) {
    block(-1.15, -1.25, 2.3, 1.75, 3, '#d8c7a0');
    g.fillStyle = '#8fae72';
    g.fillRect(-0.6, -0.85, 1.2, 0.8);
    g.fillStyle = SHADE;
    g.fillRect(-0.6, -0.85, 1.2, 0.14);
    g.fillStyle = '#b8a272';
    g.beginPath();
    g.moveTo(-0.8, 0.5);
    g.lineTo(0, 0.08);
    g.lineTo(0.8, 0.5);
    g.fill();
    g.fillStyle = '#fbf7ea';
    for (let i = 0; i < 5; i++) disc(g, -0.72 + i * 0.36, 0.6, 0.09);
  },
  scrapyard(g, block) {
    g.fillStyle = '#9a8a74';
    g.fillRect(-1.2, -1.3, 2.4, 2);
    const colours = ['#a9584c', '#6f93ad', '#c9b45a', '#75806f', '#b98a5c', '#8a6f86'];
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 4; i++) {
        if ((r * 3 + i * 5) % 7 === 0) continue;
        const [x, y] = [-1.08 + i * 0.5 + (r % 2) * 0.1, -1.2 + r * 0.36];
        block(x, y, 0.44, 0.24, 0.6, colours[(r * 4 + i) % 6]);
        g.fillStyle = 'rgba(20, 28, 28, .55)';
        g.fillRect(x + 0.14, y + 0.04, 0.09, 0.16);
      }
    }
    g.fillStyle = '#e0ad3c';
    g.fillRect(0.5, -0.2, 0.55, 0.4);
    g.fillRect(-0.35, -0.06, 0.95, 0.1);
  },
  hotel(g, block) {
    block(-1.15, -1.25, 2.3, 0.75, 5, '#c98f76');
    block(-1.15, -0.55, 0.75, 1, 5, '#c98f76');
    g.fillStyle = '#f2e6cf';
    for (let i = 0; i < 6; i++) g.fillRect(-1 + i * 0.36, -1.12, 0.2, 0.16);
    g.fillStyle = '#58b7cc';
    g.beginPath();
    g.roundRect(-0.15, -0.25, 1.1, 0.5, 0.2);
    g.fill();
    g.fillStyle = '#e0ad3c';
    for (const x of [0, 0.4, 0.8]) disc(g, x, 0.5, 0.12);
  },
  substation(g, block) {
    g.fillStyle = '#a9a595';
    g.fillRect(-1.15, -1.2, 2.3, 2.2);
    for (const x of [-0.95, -0.2, 0.55]) {
      block(x, -0.95, 0.5, 0.72, 1.6, '#7d8b86');
      g.fillStyle = '#e9ebdf';
      for (let i = 0; i < 3; i++) disc(g, x + 0.25, -0.8 + i * 0.22, 0.075);
    }
    g.strokeStyle = '#4c5556';
    g.lineWidth = 0.05;
    g.beginPath();
    for (const y of [0.05, 0.3]) {
      g.moveTo(-1.05, y);
      g.lineTo(1.05, y);
    }
    for (let x = -1; x < 1.1; x += 0.4) {
      g.moveTo(x, 0.05);
      g.lineTo(x + 0.2, 0.3);
      g.lineTo(x + 0.4, 0.05);
    }
    g.stroke();
    g.fillStyle = '#ffc531';
    g.beginPath();
    g.moveTo(0.1, 0.42);
    g.lineTo(-0.2, 0.82);
    g.lineTo(0, 0.82);
    g.lineTo(-0.1, 1.12);
    g.lineTo(0.25, 0.7);
    g.lineTo(0.05, 0.7);
    g.fill();
  },
  hideout(g, block) {
    block(-1.15, -1.2, 2.3, 1.75, 2, '#5f6a61');
    g.fillStyle = 'rgba(0, 0, 0, .12)';
    for (let x = -1.05; x < 1.15; x += 0.18) g.fillRect(x, -1.2, 0.04, 1.75);
    g.fillStyle = '#9aa79c';
    g.fillRect(-0.55, 0.3, 1.1, 0.3);
    g.fillStyle = '#3b4540';
    for (let i = 0; i < 3; i++) g.fillRect(-0.55, 0.36 + i * 0.08, 1.1, 0.03);
  },
  yard(g, block) {
    g.fillStyle = '#a39d8c';
    g.fillRect(-1.2, -1.25, 2.4, 2.15);
    block(-1.2, -1.25, 2.4, 0.5, 3, '#9c7a66');
    block(-1.2, -0.75, 0.45, 1.2, 3, '#8d6d5b');
    // A tarpaulin over something with four wheels, and barrels.
    block(0.1, -0.5, 0.9, 0.62, 1, '#5e7466');
    g.fillStyle = 'rgba(255, 255, 255, .14)';
    g.fillRect(0.1, -0.28, 0.9, 0.06);
    for (const [x, y] of [[-0.5, -0.5], [-0.28, -0.42], [-0.46, -0.24]]) {
      g.fillStyle = '#8a4a35';
      disc(g, x, y, 0.1);
      g.fillStyle = '#b06a4e';
      disc(g, x - 0.02, y - 0.02, 0.05);
    }
  },
  pier(g, block) {
    g.fillStyle = '#6fa3ad';
    g.fillRect(-1.25, -1.3, 2.5, 1.55);
    g.strokeStyle = 'rgba(255, 255, 255, .35)';
    g.lineWidth = 0.04;
    g.beginPath();
    for (const [x, y] of [[-1.05, -1.05], [0.75, -0.9], [-1, -0.2], [0.8, -0.15]]) {
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 0.1, y - 0.08, x + 0.2, y);
      g.quadraticCurveTo(x + 0.3, y + 0.08, x + 0.4, y);
    }
    g.stroke();
    // Planks out into the water, a shed at the landward end.
    block(-0.24, -1.25, 0.48, 1.55, 0.6, '#a98560');
    g.fillStyle = 'rgba(60, 40, 25, .35)';
    for (let y = -1.15; y < 0.28; y += 0.17) g.fillRect(-0.24, y, 0.48, 0.03);
    block(-1.15, 0.3, 0.7, 0.5, 1.5, '#7b8f92');
    g.fillStyle = '#e8e2d0';
    for (const y of [-1.1, -0.5]) for (const x of [-0.28, 0.28]) disc(g, x, y, 0.06);
  },
};

type Block = (x: number, y: number, w: number, h: number, tall: number, colour: string) => void;

function vents(g: Ctx, x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = SHADE;
    g.fillRect(x + i * 0.8 + 0.06, y + 0.07, 0.26, 0.26);
    g.fillStyle = '#e8e6dc';
    g.fillRect(x + i * 0.8, y, 0.26, 0.26);
  }
}

/** A building of the mission with its yard and the way out to the street. */
export function drawPlace(g: Ctx, { place, x, y, fx, fy, lane, s }: Placed) {
  // The gate in the fence and the drive across the pavement.
  g.fillStyle = '#b9b6aa';
  const [lx, ly] = [lane.x0 + lane.dx * s, lane.y0 + lane.dy * s];
  const reach = Math.abs(lx - x) * Math.abs(fx) + Math.abs(ly - y) * Math.abs(fy) - 0.4;
  g.save();
  g.translate(x, y);
  // Turns the front, drawn facing down, towards the street.
  const angle = Math.atan2(fy, fx) - Math.PI / 2;
  g.rotate(angle);
  g.fillRect(-1.25, -1.2, 2.5, 2.4);
  g.fillRect(-0.55, 1.1, 1.1, reach - 1.1);
  // Shadows keep falling to the lower right whichever way the house faces.
  const block: Block = (bx, by, w, h, tall, colour) => {
    if (tall) {
      const d = tall * 0.13;
      const [sx, sy] = [d * (Math.cos(angle) + Math.sin(angle)), d * (Math.cos(angle) - Math.sin(angle))];
      g.fillStyle = SHADE;
      g.beginPath();
      for (let i = 0; i <= 4; i++) g.rect(bx + (sx * i) / 4, by + (sy * i) / 4, w, h);
      g.fill();
    }
    g.fillStyle = colour;
    g.fillRect(bx, by, w, h);
    if (Math.min(w, h) < 0.5) return;
    g.strokeStyle = 'rgba(255, 255, 255, .4)';
    g.lineWidth = 0.05;
    g.strokeRect(bx + 0.04, by + 0.04, w - 0.08, h - 0.08);
  };
  g.scale(1, 0.9);
  DRAW[place.kind](g, block);
  g.restore();
}
