import { FLIGHT, type World } from '../city/world';
import { CAR, TRAILER } from '../city/traffic';
import { behind, seat, short } from './motion';

type Ctx = CanvasRenderingContext2D;
type Pose = [x: number, y: number, angle: number];

/** The cable and the safe at its end, which slides on when the car turns. */
export function drawSafe(g: Ctx, world: World, pose: Pose) {
  const { safe } = world;
  if (!safe) return;
  const back = short(1);
  const [x, y] = [safe.x - (safe.x - safe.px) * 30 * back, safe.y - (safe.y - safe.py) * 30 * back];
  const [hx, hy] = [pose[0] - Math.cos(pose[2]) * CAR * 0.55, pose[1] - Math.sin(pose[2]) * CAR * 0.55];
  g.strokeStyle = '#d9d4c0';
  g.lineWidth = 0.07;
  g.beginPath();
  g.moveTo(hx, hy);
  g.lineTo(x, y);
  g.stroke();
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(hy - y, hx - x));
  g.fillStyle = 'rgba(0, 0, 0, .4)';
  g.fillRect(-0.36, -0.3, 0.84, 0.76);
  g.fillStyle = '#59656c';
  g.beginPath();
  g.roundRect(-0.42, -0.38, 0.84, 0.76, 0.08);
  g.fill();
  g.strokeStyle = '#a9b4b8';
  g.lineWidth = 0.07;
  g.stroke();
  g.fillStyle = '#e0b13f';
  g.beginPath();
  g.arc(0, 0, 0.17, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3a3320';
  g.lineWidth = 0.05;
  for (const a of [0, 1, 2]) {
    g.beginPath();
    g.moveTo(Math.cos((a * Math.PI) / 3) * 0.17, Math.sin((a * Math.PI) / 3) * 0.17);
    g.lineTo(-Math.cos((a * Math.PI) / 3) * 0.17, -Math.sin((a * Math.PI) / 3) * 0.17);
    g.stroke();
  }
  g.restore();
}

/** The ramp behind the lorry, a ring around it, and the car on top once it is aboard. */
export function drawRamp(g: Ctx, world: World, time: number, hero: (pose: Pose) => void) {
  const { hauler, loaded } = world;
  if (!hauler || !world.traffic.cars.includes(hauler)) return;
  const [x, y] = seat(hauler);
  const [nose, tail, end] = [behind(hauler, 0.3), behind(hauler, TRAILER + 0.1), behind(hauler, TRAILER + 0.95)];
  const a = Math.atan2(nose[1] - tail[1], nose[0] - tail[0]);
  if (!loaded) {
    g.save();
    g.translate(end[0], end[1]);
    g.rotate(Math.atan2(tail[1] - end[1], tail[0] - end[0]));
    g.fillStyle = '#8b959a';
    g.fillRect(0, -0.26, 0.6, 0.52);
    g.fillStyle = '#ffc531';
    for (const s of [0.05, 0.27, 0.49]) g.fillRect(s, -0.26, 0.09, 0.52);
    g.restore();
    const pulse = (time * 0.8) % 1;
    g.strokeStyle = `rgba(255, 197, 49, ${0.85 - pulse * 0.7})`;
    g.lineWidth = 0.13;
    g.beginPath();
    g.arc((x + tail[0]) / 2, (y + tail[1]) / 2, 1.25 + pulse * 0.7, 0, Math.PI * 2);
    g.stroke();
    return;
  }
  hero([(nose[0] + tail[0]) / 2, (nose[1] + tail[1]) / 2, a]);
}

/** In the air the car is nearer to whoever looks down, and its shadow stays below. */
export function aloft(g: Ctx, world: World, pose: Pose, draw: (pose: Pose) => void) {
  const high = world.flying ? Math.sin(Math.PI * (1 - Math.max(0, world.flying + short(1)) / FLIGHT)) : 0;
  if (high <= 0) return draw(pose);
  const [x, y, a] = pose;
  g.save();
  g.translate(x + high * 0.55, y + high * 0.75);
  g.rotate(a);
  g.fillStyle = 'rgba(0, 0, 0, .45)';
  g.beginPath();
  g.roundRect(-CAR / 2, -0.24, CAR, 0.48, 0.14);
  g.fill();
  g.restore();
  g.save();
  g.translate(x, y);
  g.scale(1 + high * 0.55, 1 + high * 0.55);
  g.translate(-x, -y);
  draw(pose);
  g.restore();
}
