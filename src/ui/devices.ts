import type { Site } from '../cities/types';
import type { Bridge, Camera, Sign, Tool } from '../city/gear';
import { ROAD_HALF, WIDTH, type Axis, type CityMap, type Lane } from '../city/map';
import type { Box, Placed } from '../city/places';
import { CAR, Traffic } from '../city/traffic';
import { CLASH, LASTS, type World, type Wreck } from '../city/world';
import { LOOK } from '../city/watchers';
import { sea, type Ctx } from './aerial';
import { t } from './i18n';
import { drawPoints, drawPosts, drawTram, drawWalkers, stuckFor } from './oldtown';
import { S, fill } from './strings';

const FONT = "'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif";
const AMBER = '#ffc531';
const DARK = '#161b19';

export interface Spot {
  tool: Exclude<Tool, 'light'>;
  id: string;
  x: number;
  y: number;
}

/** Devices with a place of their own, which can be clicked right on the map. */
export function spots({ gear }: World): Spot[] {
  const at = (tool: Spot['tool'], id: string, x: number, y: number) => ({ tool, id, x, y });
  return [
    ...gear.signs.map((s) => at('sign', s.id, s.x, s.y)),
    ...gear.bridges.map((b) => at('bridge', b.id, b.x, b.y)),
    ...(gear.canPost ? gear.posts.map((p) => at('post', p.id, p.x, p.y)) : []),
    ...(gear.tram ? [at('tram', gear.tram.id, gear.tram.stop.x1 - gear.tram.stop.dx * 3, gear.tram.stop.y1 - 0.4)] : []),
    ...gear.cameras.map((c) => at('camera', c.id, c.x + MAST, c.y - MAST)),
    ...(gear.power ? [at('power', gear.power.id, gear.power.plot.x, gear.power.plot.y)] : []),
    ...(gear.garage ? [at('garage', gear.garage.id, gear.garage.plot.x, gear.garage.plot.y)] : []),
  ];
}

/** Below the cars: the river shows through an open bridge, with whatever sails there. */
export function drawGround(g: Ctx, world: World, site: Site, time: number, sail: (gap: Box) => void) {
  for (const p of world.gear.posts) drawWalkers(g, p, p.lanes, time);
  if (world.gear.tram) drawPoints(g, world.gear.tram, time, 'rgba(255, 197, 49, .75)');
  for (const b of world.gear.bridges) {
    if (b.open > 0) {
      const gap = gapOf(b);
      g.fillStyle = sea(site.look);
      g.fillRect(gap[0], gap[1], gap[2] - gap[0], gap[3] - gap[1]);
      sail(gap);
    }
    drawBridge(g, b, time);
  }
}

/** From the edge of the street to the railing. */
const RAIL = 0.42;

/** The part of a bridge that opens. */
const gapOf = ({ x, y, half, wide, axis }: Bridge): Box => (axis === 'EW' ? [x - half, y - wide - RAIL, x + half, y + wide + RAIL] : [x - wide - RAIL, y - half, x + wide + RAIL, y + half]);

/** Above the cars. */
export function drawDevices(g: Ctx, world: World, time: number, unmarked = false) {
  const { gear } = world;
  for (const p of gear.posts) {
    drawPosts(g, p, time, gear.canPost);
    if (gear.canPost) tag(g, p.x + (p.axis === 'EW' ? 0 : ROAD_HALF + 1.35), p.y - (p.axis === 'EW' ? ROAD_HALF + 1.1 : 0), p.id, p.left / LASTS.post);
  }
  if (gear.tram) {
    const { tram } = gear;
    drawTram(g, tram, time);
    tag(g, tram.stop.x1 - tram.stop.dx * 4.4, tram.stop.y1 - 0.4, tram.id, stuckFor(tram));
    if (tram.car && tram.stage === 'stuck') ring(g, world.map.nodes.get(tram.at)!.x, world.map.nodes.get(tram.at)!.y, 1.7, stuckFor(tram), AMBER);
  }
  if (!unmarked) for (const c of gear.cameras) drawCamera(g, c, world.map, time);
  if (gear.power) {
    const { feeds, out } = gear.power;
    for (const id of feeds) {
      const n = world.map.nodes.get(id)!;
      if (out > 0) {
        const dark = g.createRadialGradient(n.x, n.y, 0.5, n.x, n.y, 5.4);
        dark.addColorStop(0, 'rgba(8, 12, 22, .62)');
        dark.addColorStop(0.6, 'rgba(8, 12, 22, .4)');
        dark.addColorStop(1, 'rgba(8, 12, 22, 0)');
        g.fillStyle = dark;
        g.fillRect(n.x - 5.4, n.y - 5.4, 10.8, 10.8);
      }
      bolt(g, n.x - 1.55, n.y + 1.55, out > 0 ? '#7d8687' : AMBER);
    }
  }
  if (gear.power) plate(g, gear.power.plot);
  for (const s of gear.signs) drawSign(g, s, gear.flood === s.lane.key, time);
  for (const b of gear.bridges) {
    const side = b.axis === 'EW' ? [0, -b.wide - 1.05] : [b.wide + 1.35, 0];
    tag(g, b.x + side[0], b.y + side[1], b.id, b.stage === 'up' ? b.left / LASTS.bridge : 0);
  }
  for (const truck of world.trucks) {
    drawTruck(g, Traffic.pose(truck.car), time);
    if (truck.left) {
      const [x, y] = Traffic.pose(truck.car);
      ring(g, x, y, 1.25, truck.left / LASTS.truck, AMBER);
    }
  }
  if (gear.garage) {
    const { plot, open } = gear.garage;
    if (open > 0) ring(g, plot.x, plot.y, 1.75, open / LASTS.garage, '#3df08b');
    plate(g, plot);
  }
  if (world.watchers.look) drawLook(g, world, time);
  if (world.wreck) drawWreck(g, world.wreck, world.map, time);
  if (world.taxi) {
    const [x, y] = Traffic.pose(world.taxi.car);
    if (world.taxi.check) ring(g, x, y, 1.25, world.taxi.check / LASTS.taxi, AMBER);
    tag(g, x, y - 1.35, t(S.markTaxi).toUpperCase(), 0);
  }
  if (world.decoy) {
    const n = world.map.nodes.get(world.decoy.id)!;
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.6 + i / 3) % 1;
      g.strokeStyle = `rgba(120, 175, 255, ${0.9 - p * 0.9})`;
      g.lineWidth = 0.16;
      circle(g, n.x, n.y, 0.6 + p * 2.6);
      g.stroke();
    }
    ring(g, n.x, n.y, 0.9, world.decoy.left / LASTS.radio, '#9cc0ff');
  }
}

/** From the middle of a junction to the foot of its mast. */
const MAST = 1.45;

/** A camera on a mast at the corner, and the part of the street it sees, hatched like a place nobody should stop at. */
function drawCamera(g: Ctx, c: Camera, map: CityMap, time: number) {
  const blind = c.left > 0;
  const [x, y] = [c.x + MAST, c.y - MAST];
  const paint = blind ? '120, 200, 255' : '255, 74, 54';
  // What it looks through: from the lens to the far side of the circle.
  const to = Math.atan2(c.y - y, c.x - x);
  g.fillStyle = `rgba(${paint}, ${blind ? 0.1 : 0.2})`;
  circle(g, c.x, c.y, c.view);
  g.fill();
  g.save();
  circle(g, c.x, c.y, c.view);
  g.clip();
  // Only the road is striped, so that one can see which part of it is meant.
  g.beginPath();
  for (const lane of map.lanes.values()) {
    if (Math.min(lane.x0, lane.x1) > c.x + 4 || Math.max(lane.x0, lane.x1) < c.x - 4 || Math.min(lane.y0, lane.y1) > c.y + 4 || Math.max(lane.y0, lane.y1) < c.y - 4) continue;
    const half = ROAD_HALF / 2;
    const [ax, ay] = [lane.x0 - lane.dx, lane.y0 - lane.dy];
    const [bx, by] = [lane.x1 + lane.dx, lane.y1 + lane.dy];
    g.rect(Math.min(ax, bx) - (lane.dx ? 0 : half), Math.min(ay, by) - (lane.dy ? 0 : half), Math.abs(bx - ax) + (lane.dx ? 0 : half * 2), Math.abs(by - ay) + (lane.dy ? 0 : half * 2));
  }
  g.clip();
  g.strokeStyle = `rgba(${paint}, ${blind ? 0.4 : 0.85})`;
  g.lineWidth = 0.3;
  g.beginPath();
  const run = blind ? 0 : (time * 0.35) % 0.9;
  for (let d = -6; d < 6; d += 0.9) {
    g.moveTo(c.x + d + run - 3, c.y + 3);
    g.lineTo(c.x + d + run + 3, c.y - 3);
  }
  g.stroke();
  g.restore();
  for (const [wide, line] of [[0.3, 'rgba(12, 16, 16, .65)'], [0.15, blind ? '#78c8ff' : '#ff6a57']] as const) {
    g.lineWidth = wide;
    g.strokeStyle = line;
    circle(g, c.x, c.y, c.view);
    g.stroke();
  }
  if (!blind && c.seen) {
    g.fillStyle = 'rgba(255, 74, 54, .45)';
    circle(g, c.x, c.y, c.view);
    g.fill();
  }
  // It looks to and fro, and stands still while the recording runs.
  g.fillStyle = 'rgba(0, 0, 0, .4)';
  circle(g, x + 0.16, y + 0.2, 0.62);
  g.fill();
  g.fillStyle = blind ? '#2b4c60' : '#8e1d12';
  circle(g, x, y, 0.62);
  g.fill();
  g.save();
  g.translate(x, y);
  g.rotate(to + (blind ? 0 : Math.sin(time * 0.8 + c.x) * 0.35));
  g.scale(1.55, 1.55);
  g.fillStyle = '#f1f2e6';
  g.beginPath();
  g.roundRect(-0.34, -0.21, 0.72, 0.42, 0.08);
  g.fill();
  g.strokeStyle = DARK;
  g.lineWidth = 0.06;
  g.stroke();
  g.fillStyle = DARK;
  g.fillRect(0.38, -0.15, 0.13, 0.3);
  g.fillStyle = blind ? '#78c8ff' : Math.floor(time * 1.6) % 2 ? '#ff4a36' : '#6d2b24';
  circle(g, -0.18, 0, 0.1);
  g.fill();
  g.restore();
  if (blind) ring(g, c.x, c.y, c.view, c.left / LASTS.camera, '#78c8ff');
  cameraPlate(g, x + 0.85, y - 0.15, c, blind);
}

/** Its number and, in words, whether somebody is looking. */
function cameraPlate(g: Ctx, x: number, y: number, c: Camera, blind: boolean) {
  g.font = `800 1.05px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const words = (blind ? `${t(S.tape)} ${Math.ceil(c.left)}` : t(S.watched)).toUpperCase();
  const [id, text] = [g.measureText(c.id).width + 0.5, g.measureText(words).width + 0.6];
  // At the right edge there is only room on the other side of the mast.
  if (x + id + text > WIDTH) x -= id + text + 1.7;
  g.fillStyle = 'rgba(10, 14, 14, .45)';
  g.fillRect(x + 0.1, y - 0.5, id + text, 1.25);
  g.fillStyle = AMBER;
  g.fillRect(x, y - 0.62, id, 1.25);
  g.fillStyle = blind ? '#1f4a63' : '#b3261a';
  g.fillRect(x + id, y - 0.62, text, 1.25);
  g.fillStyle = DARK;
  g.fillText(c.id, x + 0.25, y + 0.05);
  g.fillStyle = '#fff';
  g.fillText(words, x + id + 0.3, y + 0.05);
}

/** The junction that is on the big screen of the operators, or soon will be. */
function drawLook(g: Ctx, { watchers, map }: World, time: number) {
  const { id, soon, left } = watchers.look!;
  const n = map.nodes.get(id)!;
  const on = soon <= 0;
  g.lineWidth = on ? 0.2 : 0.14;
  g.strokeStyle = on ? AMBER : 'rgba(255, 197, 49, .75)';
  // Somebody turns the glass until it is sharp.
  const r = on ? 2.1 : 2.1 + Math.max(0, soon / LOOK.soon) * 1.1;
  if (!on) g.setLineDash([0.45, 0.4]);
  g.lineDashOffset = -time * 0.8;
  circle(g, n.x, n.y, r);
  g.stroke();
  g.setLineDash([]);
  g.lineDashOffset = 0;
  tag(g, n.x, n.y - 2.75, (on ? t(S.markLook) : fill(t(S.markSoon), { n: Math.ceil(soon) })).toUpperCase(), on ? left / LOOK.lasts : 0);
}

/** Everybody has green, and then what comes of it. */
function drawWreck(g: Ctx, { id, stage, left, cars, called }: Wreck, map: CityMap, time: number) {
  const n = map.nodes.get(id)!;
  if (stage === 'open') {
    const p = (time * 1.2) % 1;
    g.strokeStyle = `rgba(61, 240, 139, ${1 - p})`;
    g.lineWidth = 0.2;
    circle(g, n.x, n.y, 0.8 + p * 1.8);
    g.stroke();
    ring(g, n.x, n.y, 1.7, left / CLASH, '#3df08b');
    tag(g, n.x, n.y - 2.4, t(S.markOpen).toUpperCase(), 0);
    return;
  }
  const [x, y] = [0, 1].map((k) => (Traffic.pose(cars[0])[k] + Traffic.pose(cars[1])[k]) / 2);
  // Glass on the road, steam from a bonnet.
  for (let i = 0; i < 12; i++) {
    const [a, r] = [i * 2.4, 0.35 + ((i * 7) % 5) * 0.16];
    g.fillStyle = i % 3 ? 'rgba(230, 242, 245, .85)' : '#ffc531';
    g.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.09, 0.06);
  }
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.35 + i / 4) % 1;
    g.fillStyle = `rgba(226, 230, 228, ${0.5 * (1 - p)})`;
    circle(g, x + 0.3 * Math.sin(i * 2 + time), y - p * 1.7, 0.18 + p * 0.5);
    g.fill();
  }
  for (const [tx, ty] of [[-1.35, 0.5], [1.35, -0.5]]) {
    g.fillStyle = '#ff4a36';
    g.beginPath();
    g.moveTo(n.x + tx, n.y + ty - 0.34);
    g.lineTo(n.x + tx + 0.34, n.y + ty + 0.26);
    g.lineTo(n.x + tx - 0.34, n.y + ty + 0.26);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(n.x + tx, n.y + ty - 0.1);
    g.lineTo(n.x + tx + 0.14, n.y + ty + 0.15);
    g.lineTo(n.x + tx - 0.14, n.y + ty + 0.15);
    g.fill();
  }
  ring(g, n.x, n.y, 1.9, left / LASTS.crash, AMBER);
  tag(g, n.x, n.y - 2.6, t(S.markCrash).toUpperCase(), 0);
  // Who has been called away from the chase.
  g.strokeStyle = 'rgba(156, 192, 255, .7)';
  g.lineWidth = 0.1;
  g.setLineDash([0.4, 0.4]);
  for (const p of called) {
    const [px, py] = Traffic.pose(p);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(n.x, n.y);
    g.stroke();
  }
  g.setLineDash([]);
}

/** What a click would do. */
export function drawAim(g: Ctx, lane: Lane) {
  g.fillStyle = 'rgba(255, 197, 49, .42)';
  const half = ROAD_HALF / 2;
  g.save();
  g.translate(lane.x0, lane.y0);
  g.rotate(Math.atan2(lane.dy, lane.dx));
  g.fillRect(0, -half, lane.len, half * 2);
  g.fillStyle = '#fff';
  for (let x = 1; x < lane.len - 0.4; x += 1.4) {
    g.beginPath();
    g.moveTo(x, -0.28);
    g.lineTo(x + 0.45, 0);
    g.lineTo(x, 0.28);
    g.fill();
  }
  g.restore();
}

/** Two leaves that rise from the banks and get shorter as seen from above. */
function drawBridge(g: Ctx, b: Bridge, time: number) {
  const road = b.wide;
  const wide = road + RAIL;
  g.save();
  g.translate(b.x, b.y);
  if (b.axis === 'NS') g.rotate(Math.PI / 2);
  const long = b.half * (1 - b.open * 0.72);
  for (const way of [-1, 1]) {
    g.save();
    g.scale(way, 1);
    // The bank is at -half, the free end points to the middle.
    if (b.open > 0) {
      g.fillStyle = 'rgba(8, 24, 32, .38)';
      g.fillRect(-b.half, -wide + 0.35, long + b.open * 0.5, wide * 2);
      g.fillStyle = '#c8c5b8';
      g.fillRect(-b.half, -wide, long, wide * 2);
      const face = g.createLinearGradient(-b.half, 0, -b.half + long, 0);
      face.addColorStop(0, '#4c5052');
      face.addColorStop(1, '#85898a');
      g.fillStyle = face;
      g.fillRect(-b.half, -road, long, road * 2);
      g.fillStyle = '#eceadd';
      g.fillRect(-b.half, -wide, long, 0.16);
      g.fillRect(-b.half, wide - 0.16, long, 0.16);
      g.fillStyle = '#e06a2b';
      g.fillRect(-b.half + long - 0.12, -wide, 0.12, wide * 2);
    }
    // The hinge.
    g.fillStyle = '#2c3133';
    g.fillRect(-b.half - 0.06, -road, 0.12, road * 2);
    // Red lamps on posts tell drivers to wait.
    const on = b.stage !== 'down' || b.open > 0;
    for (const [i, y] of [-wide + 0.08, wide - 0.08].entries()) {
      const lit = on && Math.floor(time * 3 + i) % 2 === 0;
      g.fillStyle = DARK;
      circle(g, -b.half - 0.5, y, 0.26);
      g.fill();
      g.fillStyle = lit ? '#ff4a36' : on ? '#8d2b22' : '#4a2f2c';
      circle(g, -b.half - 0.5, y, 0.17);
      g.fill();
    }
    g.restore();
  }
  if (!b.open) {
    g.strokeStyle = '#2c3133';
    g.lineWidth = 0.08;
    g.beginPath();
    for (let i = 0; i <= 8; i++) g.lineTo(i % 2 ? 0.12 : -0.12, -road + (i / 8) * road * 2);
    g.stroke();
  }
  g.restore();
}

function drawSign(g: Ctx, s: Sign, flooded: boolean, time: number) {
  const closed = s.left > 0;
  const text = t(closed ? S.boardClosed : flooded ? S.boardFlood : S.boardIdle).toUpperCase();
  g.font = `800 0.95px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = Math.max(3.2, g.measureText(text).width + 1.9);
  const [x, y] = [s.x + (s.lane.dx || 0) * 1.4, s.y + (s.lane.dy || 0) * 1.4 + 0.35];
  g.fillStyle = 'rgba(10, 14, 14, .4)';
  g.fillRect(x - w / 2 + 0.12, y - 0.5 + 0.16, w, 1.2);
  g.fillStyle = '#7c8482';
  g.fillRect(x - w / 2 + 0.3, y - 1, 0.14, 0.6);
  g.fillRect(x + w / 2 - 0.44, y - 1, 0.14, 0.6);
  g.fillStyle = DARK;
  g.fillRect(x - w / 2, y - 0.55, w, 1.2);
  g.strokeStyle = '#5a6462';
  g.lineWidth = 0.08;
  g.strokeRect(x - w / 2, y - 0.55, w, 1.2);
  g.fillStyle = AMBER;
  g.fillRect(x - w / 2, y - 0.55, 1.15, 1.2);
  g.fillStyle = DARK;
  g.fillText(s.id, x - w / 2 + 0.57, y + 0.1);
  g.fillStyle = closed ? (Math.floor(time * 2) % 2 ? '#ff4a36' : '#ff8a7a') : AMBER;
  g.fillText(text, x + 0.57, y + 0.1);
  if (!closed) return;
  g.fillStyle = '#ff4a36';
  g.fillRect(x - w / 2, y + 0.65, (w * s.left) / LASTS.sign, 0.12);
  // Crossed out for the length of the street.
  g.strokeStyle = 'rgba(255, 74, 54, .8)';
  g.lineWidth = 0.14;
  g.beginPath();
  for (let d = 1.6; d < s.lane.len - 0.6; d += 1.8) {
    const [cx, cy] = [s.lane.x0 + s.lane.dx * d, s.lane.y0 + s.lane.dy * d];
    g.moveTo(cx - 0.22, cy - 0.22);
    g.lineTo(cx + 0.22, cy + 0.22);
    g.moveTo(cx + 0.22, cy - 0.22);
    g.lineTo(cx - 0.22, cy + 0.22);
  }
  g.stroke();
}

function drawTruck(g: Ctx, [x, y, a]: [number, number, number], time: number) {
  const l = CAR * 1.75;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0, 0, 0, .4)';
  g.fillRect(-l / 2 + 0.08, -0.26, l, 0.66);
  g.fillStyle = '#e8792b';
  g.fillRect(-l / 2, -0.33, l * 0.7, 0.66);
  g.fillStyle = 'rgba(0, 0, 0, .18)';
  for (let i = 1; i < 4; i++) g.fillRect(-l / 2 + (i * l * 0.7) / 4, -0.33, 0.05, 0.66);
  g.fillStyle = '#3b4540';
  g.fillRect(-l / 2, -0.25, 0.14, 0.5);
  g.fillStyle = '#f1eee0';
  g.fillRect(l * 0.22, -0.31, l * 0.28, 0.62);
  g.fillStyle = '#26302c';
  g.fillRect(l * 0.38, -0.25, 0.12, 0.5);
  if (Math.floor(time * 3) % 2) {
    g.fillStyle = AMBER;
    for (const [px, py] of [[-l / 2, -0.3], [-l / 2, 0.3], [l * 0.24, 0]]) {
      circle(g, px, py, 0.12);
      g.fill();
    }
  }
  g.restore();
}

/** Number of a building the player can use. Its name is on the key under the map. */
function plate(g: Ctx, p: Placed) {
  const above = p.fy >= 0 ? p.box[1] - 0.45 : p.box[3] + 0.45;
  tag(g, (p.box[0] + p.box[2]) / 2, above, p.letter, 0);
}

function tag(g: Ctx, x: number, y: number, text: string, left: number) {
  g.font = `800 0.95px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width + 0.6;
  g.fillStyle = 'rgba(10, 14, 14, .4)';
  g.fillRect(x - w / 2 + 0.08, y - 0.42, w, 1.05);
  g.fillStyle = AMBER;
  g.fillRect(x - w / 2, y - 0.52, w, 1.05);
  g.fillStyle = DARK;
  g.fillText(text, x, y + 0.05);
  if (left > 0) {
    g.fillStyle = '#ff4a36';
    g.fillRect(x - w / 2, y + 0.42, w * left, 0.13);
  }
}

function bolt(g: Ctx, x: number, y: number, paint: string) {
  g.fillStyle = 'rgba(20, 24, 22, .75)';
  circle(g, x, y, 0.48);
  g.fill();
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(x + 0.08, y - 0.38);
  g.lineTo(x - 0.24, y + 0.06);
  g.lineTo(x - 0.03, y + 0.06);
  g.lineTo(x - 0.08, y + 0.38);
  g.lineTo(x + 0.24, y - 0.08);
  g.lineTo(x + 0.03, y - 0.08);
  g.fill();
}

function ring(g: Ctx, x: number, y: number, r: number, part: number, paint: string) {
  g.lineWidth = 0.2;
  g.strokeStyle = 'rgba(15, 20, 20, .45)';
  circle(g, x, y, r);
  g.stroke();
  g.strokeStyle = paint;
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
  g.stroke();
}

function circle(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

/** `way`: a street the car is to go round, or may use again. */
export type Hit = { tool: Tool | 'way' | 'memory'; id: string; axis: Axis };
