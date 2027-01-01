import { expect, test } from 'vitest';
import { missions, siteOf } from '../src/cities';
import { inside, offer } from '../src/city/nodes';
import { greenAhead } from '../src/city/pilot';
import { KEYS, LOOK, TRACE, Watchers } from '../src/city/watchers';
import { rng } from '../src/city/rng';
import { run as exec } from '../src/shell/shell';
import { replay } from '../src/trace';
import { drive, hand } from './bot';
import { byId, play, solutions } from './solutions';

const DT = 1 / 30;
const AHEAD = ['M-01', 'M-02', 'M-03', 'M-04'];
const run = (w: Watchers, seconds: number, heat: number) => {
  const news = [];
  for (let i = 0; i < seconds / DT; i++) news.push(w.step(DT, heat, AHEAD));
  return news.filter(Boolean);
};

test('a calm control room does nothing', () => {
  const w = new Watchers(() => 0);
  expect(run(w, 120, 25)).toEqual([]);
  expect([w.look, w.trace, w.changing]).toEqual([null, null, null]);
});

test('they say where they look before they look, and only then it costs more', () => {
  const w = new Watchers(() => 0);
  run(w, 2.2, 40);
  expect(w.look!.id).toBe('M-02');
  expect(w.price('M-02')).toBe(1);
  run(w, LOOK.soon, 40);
  expect([w.price('M-02'), w.price('M-01')]).toEqual([LOOK.costs, LOOK.elsewhere]);
  run(w, LOOK.lasts, 40);
  expect(w.price('M-02')).toBe(1);
});

test('whoever does nothing is found, whoever leaves through a free machine is not', () => {
  const w = new Watchers(() => 0);
  expect(run(w, TRACE.lasts + 1, 60)).toContain('found');
  expect(w.last.line).toEqual(w.line);
  w.reset();
  expect(w.relay('bakery')).toBe('quiet');
  run(w, TRACE.lasts - 2, 60);
  expect(w.relay('moon')).toBe('unknown');
  const free = w.nodes.find((n) => !inside(n.ip, w.nets))!;
  expect(w.relay(free.id)).toBe('done');
  expect([w.cut, w.line[0], w.nodes, w.nets]).toEqual([TRACE.cut, free.id, [], []]);
  expect(run(w, TRACE.rest - 1, 60)).toEqual([]);
  expect([w.trace, w.cut]).toEqual([null, 0]);
});

test('a machine in the network they are searching brings them closer', () => {
  const w = new Watchers(() => 0);
  run(w, 1, 60);
  const before = w.trace!;
  const bad = w.nodes.find((n) => inside(n.ip, w.nets))!;
  expect(w.relay(bad.id)).toBe('watched');
  expect([w.trace, bad.burnt, w.cut]).toEqual([before - TRACE.wrong, true, 0]);
});

test('there is always a way out, and never only ways out', () => {
  const random = rng(5);
  for (let i = 0; i < 800; i++) {
    const [later, sharp] = [i % 2 > 0, i % 4 > 1];
    const { nodes, nets } = offer(random, ['laundry', 'library'], later, sharp);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(4);
    expect(nodes.filter((n) => !inside(n.ip, nets)).length).toBe(later ? 1 : 2);
    expect(nets.length).toBe(later ? 2 : 1);
    for (const n of nodes) expect(n.ip.split('.').every((x) => Number(x) < 256), n.ip).toBe(true);
    for (const n of nodes) expect(n.id === 'laundry' || n.id === 'library').toBe(false);
  }
  expect(inside('10.20.14.7', ['10.2.0.0/16'])).toBe(false);
});

test('/vpn in the console shows the machines and leaves through one', () => {
  const game = play(byId('customs'));
  solutions.customs(game);
  expect(exec(game, '/vpn')).toContain('Nobody is following it');
  game.world.watchers.step(DT, 60, AHEAD);
  const { nodes, nets } = game.world.watchers;
  const list = exec(game, '/vpn');
  for (const x of [...nodes.map((n) => n.ip), ...nets]) expect(list).toContain(x);
  expect(() => exec(game, '/vpn moon')).toThrow('no machine');
  const bad = nodes.find((n) => inside(n.ip, nets))!;
  expect(() => exec(game, `vpn ${bad.id}`)).toThrow('closer');
  expect(exec(game, '/vpn')).toContain('they are here');
  expect(exec(game, `/vpn ${nodes.findIndex((n) => !inside(n.ip, nets)) + 1}`)).toContain('they have lost you');
});

test('it gets calm again, and they give it up', () => {
  const w = new Watchers(() => 0);
  run(w, 5, 85);
  expect(w.changing).not.toBeNull();
  run(w, 0.1, KEYS.drop - 1);
  expect(w.changing).toBeNull();
  run(w, 0.1, TRACE.drop - 1);
  expect(w.trace).toBeNull();
});

test('keys are changed once in a run, and that calms them down', () => {
  const game = play(byId('customs'));
  solutions.customs(game);
  const { world } = game;
  const lanes = game.map.routeLanes(game.route);
  const aim = hand(game);
  const ride = (seconds: number, heat: number, until = () => false) => {
    for (let i = 0; i < seconds / DT && world.running && !until(); i++) {
      if (heat) world.heat = heat;
      world.step(DT);
      // The relay is changed in time, this is about the keys.
      if (world.watchers.trace !== null && world.watchers.trace < 20) game.relay(world.watchers.nodes.find((n) => !inside(n.ip, world.watchers.nets))!.id);
      if (i % 8 === 0) greenAhead(world, lanes, 9, aim);
    }
  };
  game.launch();
  ride(40, 90, () => world.watchers.locked);
  expect(world.watchers.locked, world.run.state).toBe(true);
  expect(world.heat).toBeLessThanOrEqual(KEYS.after);
  const at = world.ahead;
  expect(game.fire('light', at, 'NS')).toBe('changed');
  expect(game.again()).toBe(true);
  expect(game.again()).toBe(false);
  ride(5, 0, () => !world.watchers.cut);
  expect(game.fire('light', at, 'NS')).not.toBe('changed');
  ride(14, 90);
  expect(world.watchers.changing).toBeNull();
  expect(world.watchers.locked).toBe(false);
});

test('the first town is left in peace, and so are the sandbox and the other side', () => {
  for (const m of missions) expect(play(m).world.nerve, m.id).toBe(m.case ? 0 : siteOf(m).id === 'veresk' ? 1 : 2);
});

test('the server sees the same: a change of relay and new keys included', () => {
  let some = 0;
  for (const id of ['customs', 'vault', 'double', 'alarm']) {
    const game = play(byId(id));
    solutions[id](game);
    game.world.suspect(60);
    game.trace.noise(game.now, 60);
    for (let i = 0; i < 30; i++) game.world.step(DT);
    const end = drive(game, 9);
    const told = game.trace.list.filter((e) => e[1] === 'relay' || e[1] === 'again').length;
    some += told;
    const again = replay(game.mission, siteOf(game.mission), JSON.parse(JSON.stringify(game.trace.list)))!;
    expect([again.won, again.peak, Math.round(again.t)], id).toEqual([end.state === 'arrived', Math.round(end.peak), Math.round(end.t)]);
  }
  expect(some).toBeGreaterThan(0);
});
