import { ROW, type Lane } from '../city/map';
import { BAY, Traffic, type Car } from '../city/traffic';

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

/** So far in front of the board somebody sets out who comes into town, lights included. Before the first junction they have caught up. */
const OUTSIDE = 1.6;
const CAUGHT_UP = 5;
/** So far behind the edge nothing is left of the longest one. */
const GONE = 2.6;
/** The way of a bus into its bay and out again, from the place where it stands. Its back goes the same way. */
const INTO = [-2.4, -0.85] as const;
const OUT = [0.1, 1.5] as const;

const newcomers = new WeakSet<Car>();
const bays = new WeakMap<Car, { lane: Lane; at: number }>();
/** Out of town already, but not yet out of the picture. */
let leavers: Car[] = [];

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Where the town has it, apart from the edge of the board and from the bays. */
function pose(car: Car): Pose {
  let [x, y, a] = Traffic.pose(car, 0, true);
  if (car.inTurn) return [x, y, a];
  const { lane, s } = car;
  if (car.body === 'bus' && car.rest !== null && car.halt) bays.set(car, { lane: car.halt.lane, at: car.halt.s });
  const bay = bays.get(car);
  if (bay?.lane === lane && !car.stuck) {
    const far = s - bay.at;
    // On a short street it has less room to begin.
    const from = Math.max(INTO[0], -bay.at);
    const lat = Math.max(0, car.lat) + BAY * Math.min(smooth((far - from) / (INTO[1] - from)), 1 - smooth((far - OUT[0]) / (OUT[1] - OUT[0])));
    [x, y] = [lane.x0 + lane.dx * s + lane.dy * lat * ROW, lane.y0 + lane.dy * s - lane.dx * lat * ROW];
  }
  if (newcomers.has(car) && !car.from) {
    const late = OUTSIDE * Math.max(0, 1 - s / Math.min(CAUGHT_UP, lane.len - 0.6));
    x -= lane.dx * late;
    y -= lane.dy * late;
  }
  return [x, y, a];
}

/** Before every step of the town. */
export function beforeStep() {
  for (const car of seen) tracks.get(car)!.was = pose(car);
  // The town has forgotten them, so nobody else moves them.
  for (const car of leavers) car.s += Math.max(car.v, 0.6) * TICK;
}

/** Those who have just left the town by a gate. They are drawn until the last of them is behind the edge. */
export function leaving(cars: readonly Car[]): readonly Car[] {
  const here = new Set(cars);
  for (const car of seen) if (!here.has(car) && !car.inTurn && !car.next && car.s >= car.lane.len && !car.smashed && !leavers.includes(car)) leavers.push(car);
  leavers = leavers.filter((car) => car.s < car.lane.len + GONE && tracks.get(car)!.frame >= frame - 1);
  return leavers;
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
  if (!old && !car.from && !car.inTurn && car.s < 0.35 && car.lane.from[0] !== 'M') newcomers.add(car);
  let [x, y, a] = pose(car);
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
  if (!trail.length) for (let d = 0; d <= LONGEST; d += 0.1) trail.push(before(car, d));
  else if (Math.hypot(x - trail[0][0], y - trail[0][1]) > 0.03) trail.unshift([x, y]);
  if (trail.length > 140) trail.length = 140;
}

/** Somebody who has just come is drawn outside, and so is what hangs on behind. */
function before(car: Car, d: number): [number, number] {
  const [x, y] = Traffic.behind(car, d);
  if (!newcomers.has(car)) return [x, y];
  const [px, py] = pose(car);
  return [px - car.lane.dx * d, py - car.lane.dy * d];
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
