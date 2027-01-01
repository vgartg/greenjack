import { describe, expect, test } from 'vitest';
import { cities, cityOf, drives, missions, siteOf } from '../src/cities';
import { run } from '../src/shell/shell';
import { byId, play, solutions } from './solutions';

const start = (id: string) => play(byId(id));

describe('every mission', () => {
  test('ids are unique: progress is stored by id', () => {
    expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
    expect(new Set(cities.map((c) => c.id)).size).toBe(cities.length);
  });

  test.each(missions)('$id is complete', (m) => {
    expect(() => siteOf(m).map.routeLanes(m.route)).not.toThrow();
    for (const { hints } of m.ways ?? [m]) {
      expect(hints.length).toBeGreaterThanOrEqual(3);
      // A case has one hint for every question and one for the patch.
      expect(hints.length).toBeLessThanOrEqual(m.case ? m.case.questions.length + 1 : 5);
    }
    if (m.ways) expect(m.hints).toHaveLength(0);
    if (cityOf(m).id === 'kremen') expect(m.chain!.length).toBeGreaterThanOrEqual(2);
    for (const id of m.own ?? []) expect(m.route).not.toContain(id);
    if (m.fix) expect(m.fix.options.filter((o) => o.ok)).toHaveLength(1);
    for (const text of [m.title, m.brief, m.lesson, ...m.known, ...m.hints, ...(m.ways ?? []).flatMap((w) => [w.name, w.weakness.name, ...w.hints])]) {
      expect(text.en).not.toBe('');
      expect(text.ru).not.toBe('');
    }
  });

  const lit = drives.filter((m) => !m.gear);
  test.each(lit)('$id obeys clicks after the solution, on every junction', (m) => {
    const game = play(m);
    expect(game.aim(m.route[1], 'NS')).toBe(false);
    solutions[m.id](game);
    for (const j of game.map.junctions.filter((n) => !n.round)) {
      for (const axis of ['NS', 'EW'] as const) {
        game.aim(j.id, axis);
        const s = game.world.signals.get(j.id)!;
        expect(s.forced, `${j.id} ${axis}`).toBe(true);
        for (let i = 0; i < 70; i++) s.step(1 / 30);
        expect(s.light(axis), `${j.id} ${axis}`).toBe('green');
      }
      // The operators would notice this many changes.
      game.world.heat = 0;
    }
  });
});

describe('the front door stays shut', () => {
  test('cabinet wants the factory login', () => {
    const g = start('cabinet');
    expect(run(g, 'curl -d "signal=M-02&phase=NS" http://cabinet.veresk.test/service/phase')).toContain('401');
    expect(run(g, 'curl -d "user=service&pass=1234" http://cabinet.veresk.test/service/login')).toContain('401');
    expect(g.access).toBe(false);
  });

  test('switching your own light is not a break-in', () => {
    const g = start('neighbour');
    const put = `curl -X PUT -H "Authorization: Bearer roadworks-22" -d '{"phase":"NS"}' http://api.veresk.test/v1/signals/`;
    expect(run(g, put + 'M-22')).toContain('200');
    expect(g.access).toBe(false);
    run(g, put + 'M-30');
    expect(g.access).toBe(true);
  });

  test('intern cannot switch lights', () => {
    const g = start('promotion');
    expect(
      run(g, `curl -H "Authorization: Bearer intern-7" -d '{"phase":"NS"}' http://office.veresk.test/api/signals/M-07`),
    ).toContain('403');
  });

  test('login: first row wins, and that is the kiosk', () => {
    const g = start('login');
    expect(run(g, `curl -d "user=' OR 1=1 --" http://desk.veresk.test/login`)).toContain('kiosk');
    expect(run(g, 'curl -d "signal=M-35&phase=NS" http://desk.veresk.test/phase')).toContain('403');
  });

  test('login: other injections work too', () => {
    for (const user of [`' OR role='operator' --`, `' UNION SELECT 'me','operator' --`, `n.orlova'/*`]) {
      const g = start('login');
      const out = run(g, `curl -d "user=${user}&pass=*/ OR '1'='2" http://desk.veresk.test/login`);
      expect(out, user).toContain('operator');
    }
  });

  test('badge: edited token with the old signature is refused', () => {
    const g = start('badge');
    const { token } = JSON.parse(run(g, 'curl http://pass.veresk.test/visitor').split('\n\n')[1]);
    const [h, , s] = token.split('.');
    const p = btoa('{"role":"operator"}').replace(/=+$/, '');
    expect(run(g, `curl -X POST -H "Authorization: Bearer ${h}.${p}.${s}" http://pass.veresk.test/signals/M-08`)).toContain(
      'signature mismatch',
    );
  });

  test('ambulance: old checksum does not fit a new junction', () => {
    const g = start('ambulance');
    expect(run(g, 'sniff')).toContain('M-22');
    expect(run(g, 'bus send a5 1f 10 01 00 00')).toContain('bad checksum');
  });

  test('camera: controller is out of reach and its name is blocked', () => {
    const g = start('camera');
    expect(() => run(g, 'curl http://ctrl.lan/')).toThrow('could not resolve');
    expect(run(g, 'curl "http://cams.veresk.test/snapshot?url=http://ctrl.lan/"')).toContain('403');
    // Unencoded & belongs to the outer address.
    expect(
      run(g, 'curl "http://cams.veresk.test/snapshot?url=http://10.20.0.2/set?node=M-07&phase=NS"'),
    ).toContain('need node and phase');
  });

  test('night: plain ../ is filtered, district is checked', () => {
    const g = start('night');
    expect(run(g, 'curl "http://night.veresk.test/files?name=../config/app.env"')).toContain('404');
    const sign = `jwt sign '{"alg":"HS256"}' '{"role":"operator","district":"west"}' heather-under-snow`;
    g.vars.T = run(g, sign);
    const post = `curl -H "Authorization: Bearer $T" -d '{"phase":"NS"}' http://night.veresk.test/signals/`;
    expect(run(g, post + 'M-05')).toContain('M-05 is in district');
    expect(run(g, post + 'M-01')).toContain('200');
  });
});
