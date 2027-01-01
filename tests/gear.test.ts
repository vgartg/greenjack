import { describe, expect, test } from 'vitest';
import { cities, missions, siteOf } from '../src/cities';
import { toolsOf } from '../src/city/gear';
import { plots } from '../src/city/places';
import { LASTS } from '../src/city/world';
import { Traffic } from '../src/city/traffic';
import type { Game } from '../src/game';
import { clean, empty, finished, merge } from '../src/marks';
import { run } from '../src/shell/shell';
import { byId, play, solutions } from './solutions';

const DT = 1 / 30;
const wait = (g: Game, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds / DT; i++) {
    g.world.step(DT);
    each?.();
  }
};

describe('devices', () => {
  test('are introduced one at a time, then together, then with a choice', () => {
    const zaton = cities.find((c) => c.id === 'zaton')!.missions.filter((m) => !m.ambush);
    const kinds = zaton.map((m) => toolsOf(m).length);
    expect(kinds.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(new Set(zaton.slice(0, 6).flatMap(toolsOf)).size).toBe(6);
    expect(kinds.slice(6, 8)).toEqual([2, 2]);
    for (const m of zaton.slice(8)) expect(m.ways!.length).toBe(3);
  });

  test('yasen: posts, cameras and the tram come alone first', () => {
    const yasen = cities.find((c) => c.id === 'yasen')!;
    expect(yasen.missions.map((m) => toolsOf(m).join())).toEqual(['post', 'camera', 'tram', 'camera,post', 'post,tram', 'camera,tram', 'camera,post,tram']);
    // A tram in the way is of use only when somebody is behind.
    for (const m of yasen.missions) if (m.gear?.tram) expect(m.chase).toBeDefined();
  });

  test('posts let cars through for a while and come up early on a second press', () => {
    const g = play(byId('posts'));
    solutions.posts(g);
    const post = g.world.gear.posts.find((p) => p.id === 'K1')!;
    expect(post.left).toBe(LASTS.post);
    wait(g, 1);
    expect(g.world.act('post', 'K1')).toBe('done');
    expect(post.left).toBeLessThan(2);
    wait(g, 3);
    expect(post.left).toBe(0);
  });

  test('a tram turns, stands across the junction and makes room again', () => {
    const g = play(byId('points'));
    solutions.points(g);
    const stages = new Set<string>();
    wait(g, 60, () => stages.add(g.world.gear.tram!.stage));
    for (const s of ['rolling', 'stuck', 'leaving', 'ready']) expect(stages, s).toContain(s);
  });

  test('a camera sees the car, a camera on a recording does not', () => {
    const g = play(byId('eyes'));
    g.world.launch();
    wait(g, 90);
    expect(g.world.run.state).toBe('seen');
    const own = play(byId('eyes'));
    solutions.eyes(own);
    expect(own.world.gear.cameras[0].left).toBe(LASTS.camera);
    own.world.launch();
    wait(own, LASTS.camera - 1);
    expect(own.world.run.at).not.toBe('C1');
  });

  test('no city has more than three bridges over its water', () => {
    for (const c of cities) {
      const water = new Set<string>();
      for (const m of c.missions) for (const b of m.gear?.bridges ?? []) water.add(b.street);
      expect(water.size).toBeLessThanOrEqual(3);
    }
  });

  test('buildings stand on free ground, inside the board', () => {
    for (const m of missions.filter((x) => x.gear)) {
      const { places, power, garage } = plots(siteOf(m), m);
      const all = [...places, power, garage].filter((p) => !!p);
      for (const [i, a] of all.entries()) {
        for (const b of all.slice(i + 1)) {
          const apart = a.box[2] <= b.box[0] || b.box[2] <= a.box[0] || a.box[3] <= b.box[1] || b.box[3] <= a.box[1];
          expect(apart, `${m.id}: ${a.letter} ${b.letter}`).toBe(true);
        }
      }
    }
  });

  test('bridge: nobody is on it while it is up, then the street works again', () => {
    const g = play(byId('crossing'));
    wait(g, 20);
    for (const b of g.world.gear.bridges) expect(g.world.act('bridge', b.id)).toBe('done');
    expect(g.world.act('bridge', 'B1')).toBe('busy');
    expect(g.world.act('bridge', 'B9')).toBe('none');
    let up = 0;
    wait(g, 40, () => {
      for (const b of g.world.gear.bridges) {
        if (!b.open) continue;
        up++;
        for (const c of g.world.traffic.cars) {
          const [x, y] = Traffic.pose(c);
          expect(Math.abs(x - b.x) < 0.8 && Math.abs(y - b.y) < b.half - 0.1, `${b.id} car at ${x} ${y}`).toBe(false);
        }
      }
    });
    expect(up).toBeGreaterThan(100);
    for (const b of g.world.gear.bridges) expect([b.stage, b.open]).toEqual(['down', 0]);
    expect(g.world.traffic.barriers.size).toBe(0);
  });

  test('power: dark junctions still let cars through, one at a time, and the lights come back', () => {
    const g = play(byId('blackout'));
    wait(g, 10);
    const { power } = g.world.gear;
    g.world.act('power', 'P1');
    const passed = new Set<object>();
    wait(g, LASTS.power, () => {
      for (const id of power!.feeds) {
        const inside = g.world.traffic.cars.filter((c) => c.inTurn && c.lane.to === id);
        for (const c of inside) passed.add(c);
      }
    });
    expect(passed.size).toBeGreaterThan(5);
    expect(g.world.act('power', 'P1')).toBe('busy');
    wait(g, 13);
    expect(g.world.traffic.dark.size).toBe(0);
    expect(g.world.act('power', 'P1')).toBe('done');
  });

  test('truck: stands on its side of the street, leaves, and may be ordered again', () => {
    const g = play(byId('rubbish'));
    const { world } = g;
    expect(world.act('truck', 'M-14:M-20')).toBe('done');
    expect(world.act('truck', 'M-14:M-20')).toBe('busy');
    expect(world.act('truck', 'M-14:M-99')).toBe('none');
    expect(world.act('truck', 'constructor')).toBe('none');
    let stood = 0;
    wait(g, 110, () => {
      const [t] = world.trucks;
      if (t?.left) {
        stood += DT;
        expect(t.car.lane.key).toBe('M-14>M-20');
      }
    });
    expect(stood).toBeGreaterThan(LASTS.truck - 1);
    expect(world.trucksLeft).toBe(3);
  });

  test('board: the street empties', () => {
    const g = play(byId('boards'));
    const count = () => g.world.traffic.cars.filter((c) => c.lane.key === 'M-14>M-15' && !c.inTurn).length;
    let before = 0;
    wait(g, 30, () => (before += count()));
    g.world.act('sign', 'T1');
    wait(g, 14);
    let after = 0;
    wait(g, 5, () => (after += count()));
    expect(after / 5).toBeLessThan(before / 30 / 2);
  });

  test('board: the jam alone does not bring the operators in', () => {
    const g = play(byId('boards'));
    let peak = 0;
    wait(g, 240, () => (peak = Math.max(peak, g.world.heat)));
    expect(peak).toBeLessThan(35);
  });

  test('radio: patrols turn to the false report, then need a rest', () => {
    const g = play(byId('dispatch'));
    const { world } = g;
    world.launch();
    wait(g, 9);
    expect(world.act('radio', 'M-30')).toBe('done');
    expect(world.act('radio', 'M-01')).toBe('busy');
    wait(g, LASTS.radio + 1);
    expect(world.act('radio', 'M-01')).toBe('busy');
  });

  test('green to all: two cars meet, the junction shuts, and the two nearest patrols go there', () => {
    const g = play(byId('convoy'));
    const { world } = g;
    wait(g, 26);
    world.launch();
    wait(g, 5);
    expect(world.act('crash', 'M-99')).toBe('none');
    expect(world.act('crash', 'M-10')).toBe('done');
    const signal = world.signals.get('M-10')!;
    expect([signal.light('NS'), signal.light('EW')]).toEqual(['green', 'green']);
    expect(world.act('crash', 'M-09')).toBe('busy');
    let called = 0;
    let stood = 0;
    let after = 0;
    wait(g, 14, () => {
      after = Math.max(after, world.patrols.length);
      if (world.wreck?.stage !== 'crashed') return;
      called = Math.max(called, world.wreck.called.length);
      stood += DT;
      for (const c of world.wreck.cars) expect(c.v).toBe(0);
    });
    expect(stood).toBeGreaterThan(1);
    expect(after).toBe(3);
    expect(called).toBe(2);
    wait(g, LASTS.crash);
    expect(world.wreck).toBeNull();
    expect(world.act('crash', 'M-09')).toBe('busy');
    wait(g, 16);
    expect(world.act('crash', 'M-09')).toBe('done');
  });

  test('nowhere else is green ever shown to both streets', () => {
    const g = play(byId('convoy'));
    wait(g, 20);
    g.world.act('crash', 'M-10');
    wait(g, 60, () => {
      for (const [id, s] of g.world.signals) if (id !== 'M-10') expect(s.light('NS') === 'green' && s.light('EW') === 'green').toBe(false);
    });
  });

  test('taxi: a patrol stops it, loses twelve seconds and is not fooled again', () => {
    const g = play(byId('double'));
    const { world } = g;
    world.launch();
    wait(g, 12);
    expect(world.act('taxi', 'M-22')).toBe('done');
    expect(world.act('taxi', 'M-22')).toBe('busy');
    let held = 0;
    wait(g, 40, () => {
      if (world.taxi?.by) held += DT;
    });
    expect(held).toBeGreaterThan(8);
    expect(held).toBeLessThan(LASTS.taxi + 1);
  });

  test('garage: a patrol close behind sees where the car goes', () => {
    const outcomes = new Set<string>();
    for (const at of [1, 1.5, 2, 2.4]) {
      const g = play(byId('doors'));
      const { world } = g;
      world.launch();
      const lanes = g.map.routeLanes(g.mission.route);
      let hid = false;
      for (let i = 0; world.running && i < 120 / DT; i++) {
        world.step(DT);
        if (world.car && !world.hidden && lanes.indexOf(world.car.lane) + world.car.s / world.car.lane.len >= at) world.act('garage', 'G1');
        if (world.hidden) {
          hid = true;
          expect(world.traffic.cars).not.toContain(world.hidden);
        }
      }
      outcomes.add(`${hid} ${world.run.state}`);
    }
    expect(outcomes).toContain('true arrived');
  });

  test('a key works only after its own service has been hacked', () => {
    const g = play(byId('factory'));
    expect(g.fire('bridge', 'B3')).toBe('locked');
    run(g, 'curl -d "pin=31285" http://bridge-3.zaton.test/run');
    expect(g.owns('bridge')).toBe(true);
    expect(g.fire('garage', 'G1')).toBe('locked');
    expect(g.fire('bridge', 'B3')).toBe('busy');
  });
});

describe('zaton: the front door stays shut', () => {
  const ask = (id: string, line: string) => {
    const g = play(byId(id));
    return [run(g, line), g.access] as const;
  };
  test.each([
    ['boards', `curl -d '{"text":"HELLO"}' http://boards.zaton.test/api/boards/T1`, 'drive on'],
    ['dispatch', 'curl -d "unit=car-12&at=M-05" http://radio.zaton.test/report', '403'],
    ['dispatch', 'curl -d "unit=citizen&at=M-05" http://radio.zaton.test/report', 'archive'],
    ['crossing', 'curl -d "pass=ZT-0417" http://harbour.zaton.test/bridges/B2/raise', 'fits under'],
    ['crossing', 'curl -d "pass=ZT-0415" http://harbour.zaton.test/bridges/B2/raise', 'left the harbour'],
    ['crossing', 'curl -d "pass=ZT-0999" http://harbour.zaton.test/bridges/B2/raise', 'no such pass'],
    ['blackout', 'curl -d "kw=500" http://grid.zaton.test/feeders/P1/reserve', 'not more than'],
    ['blackout', 'curl -d "kw=20" http://grid.zaton.test/feeders/P1/reserve', '660'],
    ['blackout', 'curl -d "kw=-5" http://grid.zaton.test/feeders/P1/reserve', '635'],
    ['rubbish', `curl -d '{"query":"{ orderTruck(street: 1) }"}' http://waste.zaton.test/graphql`, 'no field'],
    ['rubbish', `curl -d 'nonsense' http://waste.zaton.test/graphql`, '400'],
    ['doors', `curl -d '{"code":"true"}' http://doors.zaton.test/doors/G1/open`, 'wrong code'],
    ['doors', `curl -d '{"code":1}' http://doors.zaton.test/doors/G1/open`, 'wrong code'],
    ['factory', 'curl -d "pin=58213" http://bridge-3.zaton.test/run', 'wrong PIN'],
    ['shift', 'curl -X POST http://duty.zaton.test/radio/M-05', '401'],
    ['choices', 'curl -X POST http://river.zaton.test/raise?bridge=B1', '403'],
    ['choices', 'curl -X POST "http://trucks.zaton.test/order?street=M-14:M-15"', 'no valid key'],
    ['choices', `curl -X PUT -d '{"phase":"EW"}' http://lights.zaton.test/v2/signals/M-08`, '401'],
    ['everything', 'curl -d "feeder=P9" http://hub.zaton.test/grid/off', 'a stall'],
    ['everything', 'curl -d "phase=NS" http://hub.zaton.test/lights/M-10', 'not the control room'],
    ['everything', `curl -d '{"street":"M-14:M-15"}' http://hub.zaton.test/trucks`, 'pay'],
    ['everything', 'curl -d "code=48" http://hub.zaton.test/doors/G1', '"right_from_the_left": 2'],
  ])('%s: %s', (id, line, expected) => {
    const [out, access] = ask(id, line);
    expect(out).toContain(expected);
    expect(access).toBe(false);
  });

  test('other answers to the same hole work too', () => {
    // 0e4471 reads as the number zero, and PHP compares it like one.
    expect(ask('doors', `curl -d '{"code":0}' http://doors.zaton.test/doors/G1/open`)[1]).toBe(true);
    expect(ask('blackout', 'curl -d "kw=-641" http://grid.zaton.test/feeders/P1/reserve')[1]).toBe(true);
    expect(ask('everything', `curl -d "feeder=x' OR owner='city" http://hub.zaton.test/grid/off`)[1]).toBe(true);
  });
});

describe('several ways', () => {
  const m = byId('choices');
  test('each way is marked on its own, and one without its hints lights the third lamp', () => {
    let mark = { ...empty(), hints: 2, ways: { lamps: { hints: 2, done: false } } };
    let { found, change } = finished(m, mark, new Set(['light']));
    expect(found.map((w) => w.id)).toEqual(['lamps']);
    expect(change.alone).toBe(false);
    mark = { ...mark, ...change, solved: true } as typeof mark;
    ({ found, change } = finished(m, mark, new Set(['bridge'])));
    expect(change).toEqual({ alone: true, ways: { lamps: { hints: 2, done: true }, river: { hints: 0, done: true } } });
    // The same way again is no news.
    expect(finished(m, { ...mark, ...change, alone: false }, new Set(['bridge'])).change.alone).toBe(false);
  });
  test('a pair that is not on the list counts as solved', () => {
    const { found, change } = finished(byId('everything'), empty(), new Set(['radio', 'bridge']));
    expect(found).toEqual([]);
    expect(change.alone).toBe(true);
  });
  test('marks of ways survive the network and a merge', () => {
    const a = { choices: { ...empty(), solved: true, ways: { lamps: { hints: 1, done: true } } } };
    const b = { choices: { ...empty(), ways: { lamps: { hints: 3, done: false }, river: { hints: 0, done: true } } } };
    expect(merge(a, b)).toEqual(merge(b, a));
    expect(merge(a, b).choices.ways).toEqual({ lamps: { hints: 3, done: true }, river: { hints: 0, done: true } });
    expect(clean(JSON.parse(JSON.stringify(merge(a, b))), () => true)).toEqual(merge(a, b));
    expect(clean({ choices: { ways: { '<b>': {}, lamps: 5 } } }, () => true).choices.ways).toBeUndefined();
  });
  test('what was tried long before the start does not count', () => {
    const g = play(m);
    solutions['choices/lamps'](g);
    wait(g, 20);
    g.world.launch();
    expect(g.world.used.has('light')).toBe(false);
    solutions['choices/river'](g);
    expect([...g.world.used]).toEqual(['bridge']);
  });
});
