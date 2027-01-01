import { Traffic, type Car } from '../city/traffic';

/**
 * The town moves in thirty steps a second, a screen shows more pictures than that. What is drawn lies between the last
 * two steps, and the back of anything long goes where its front has been. Nothing in here changes the town.
 */
type Pose = [x: number, y: number, angle: number];

interface Track {
  /** Where it was one step ago. */
  was: Pose | null;
  seat: Pose;
  frame: number;
  /** Where its middle has been, the newest first. */
  trail: [number, number][];
}

const TICK = 1 / 30;
/** Further than this in one picture is no driving: it has been put somewhere else. */
const JUMP = 1;
/** It takes this much road to follow a new heading. */
const YIELDS = 0.07;
const LONGEST = 3;

const tracks = new WeakMap<Car, Track>();
let seen = new Set<Car>();
let frame = 0;
let back = 0;

/** Before every step of the town. */
export function beforeStep() {
  for (const car of seen) tracks.get(car)!.was = Traffic.pose(car, 0, true);
}

/** Before every picture. `ago`: how long until the picture shows the last step, in seconds. */
export function beforePicture(ago: number) {
  frame++;
  back = Math.min(1, Math.max(0, ago / TICK));
  // Who has not been drawn in the last picture is gone.
  for (const car of seen) if (tracks.get(car)!.frame < frame - 1) seen.delete(car);
}

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Where to draw it in this picture. */
export function seat(car: Car): Pose {
  const old = tracks.get(car);
  if (old?.frame === frame) return old.seat;
  let [x, y, a] = Traffic.pose(car, 0, true);
  const was = old?.was;
  if (was && back && Math.hypot(x - was[0], y - was[1]) < JUMP) {
    x += (was[0] - x) * back;
    y += (was[1] - y) * back;
    a += turnTo(a, was[2]) * back;
  }
  const moved = old ? Math.hypot(x - old.seat[0], y - old.seat[1]) : Infinity;
  const track: Track = old && old.frame === frame - 1 && moved < JUMP ? old : { was: old?.was ?? null, seat: [x, y, a], frame, trail: [] };
  if (track === old) a = old.seat[2] + turnTo(old.seat[2], a) * (1 - Math.exp(-moved / YIELDS));
  track.seat = [x, y, a];
  track.frame = frame;
  tracks.set(car, track);
  seen.add(car);
  if (car.long) keep(track, car);
  return track.seat;
}

function keep(track: Track, car: Car) {
  const { trail, seat: [x, y] } = track;
  // Seen for the first time: nobody knows how it has come here, so by the book.
  if (!trail.length) for (let d = 0; d <= LONGEST; d += 0.1) trail.push(Traffic.behind(car, d).slice(0, 2) as [number, number]);
  else if (Math.hypot(x - trail[0][0], y - trail[0][1]) > 0.03) trail.unshift([x, y]);
  if (trail.length > 140) trail.length = 140;
}

/** How far something at this speed has yet to go to where the last step has put it. */
export const short = (speed: number) => speed * back * TICK;

/** The place on its way this far behind its middle. */
export function behind(car: Car, far: number): [number, number] {
  const [x, y] = seat(car);
  let [px, py] = [x, y];
  let left = far;
  for (const [qx, qy] of tracks.get(car)!.trail) {
    const d = Math.hypot(qx - px, qy - py);
    if (d >= left && d) return [px + ((qx - px) * left) / d, py + ((qy - py) * left) / d];
    left -= d;
    [px, py] = [qx, qy];
  }
  return [px, py];
}
