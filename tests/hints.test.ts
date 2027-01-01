import { describe, expect, test } from 'vitest';
import type { Game } from '../src/game';
import { nextHint } from '../src/missions/steps';
import { run } from '../src/shell/shell';
import { byId, play, solutions, solved } from './solutions';

const token = (g: Game, line: string) => /"token": "([^"]+)"/.exec(run(g, line))![1];

/** Somebody looks around on their own and gets stuck: how many hints of the list are behind them? */
const strolls: [string, number, (g: Game) => void][] = [
  ['day-shift', 1, (g) => run(g, 'curl -H "X-Api-Key: day-shift" http://signals.veresk.test/api/signals')],
  ['cabinet', 1, (g) => run(g, 'curl http://cabinet.veresk.test/robots.txt')],
  ['cabinet', 2, (g) => run(g, 'curl http://cabinet.veresk.test/docs/setup.txt')],
  ['cabinet', 2, (g) => (run(g, 'curl http://cabinet.veresk.test/docs/setup.txt'), run(g, 'curl -d "user=service&pass=tl300" http://cabinet.veresk.test/service'))],
  ['cabinet', 4, (g) => run(g, 'curl -d "user=service&pass=tl300" http://cabinet.veresk.test/service/login')],
  ['neighbour', 0, (g) => run(g, 'curl -H "Authorization: Bearer roadworks-22" http://api.veresk.test/v1/me')],
  ['neighbour', 1, (g) => run(g, `curl -X PUT -H "Authorization: Bearer roadworks-22" -d '{"phase":"NS"}' http://api.veresk.test/v1/signals/M-22`)],
  ['promotion', 1, (g) => run(g, 'curl -H "Authorization: Bearer intern-7" http://office.veresk.test/api/profile')],
  ['promotion', 2, (g) => run(g, `curl -X PATCH -H "Authorization: Bearer intern-7" -d '{"phone":"1"}' http://office.veresk.test/api/profile`)],
  ['badge', 1, (g) => run(g, `jwt decode ${token(g, 'curl http://pass.veresk.test/visitor')}`)],
  ['night', 1, (g) => run(g, 'curl "http://night.veresk.test/files?name=x"')],
  ['camera', 1, (g) => run(g, 'curl http://cams.veresk.test/status')],
  ['camera', 2, (g) => run(g, 'curl "http://cams.veresk.test/snapshot?url=http://10.20.0.2/"')],
  ['backup', 1, (g) => run(g, 'fuzz @paths curl http://lights.solonets.test/FUZZ')],
  ['backup', 2, (g) => run(g, 'curl http://lights.solonets.test/config.php.bak')],
  ['cookie', 1, (g) => (run(g, 'curl http://terminal.solonets.test/'), run(g, `b64 decode ${g.jar.seat}`))],
  ['pin', 1, (g) => run(g, 'fuzz 0000..0009 curl -d "pin=FUZZ" http://panel.solonets.test/unlock')],
  ['pin', 3, (g) => run(g, 'fuzz 0000..9999 curl -d "pin=FUZZ" http://panel.solonets.test/unlock')],
  ['operator', 1, (g) => run(g, `curl -d '{"name":"m.vale","pass":{"x":1}}' http://port.solonets.test/login`)],
  ['ping', 1, (g) => run(g, 'curl "http://tools.solonets.test/ping?host=x;ls"')],
  ['ping', 2, (g) => run(g, 'curl "http://tools.solonets.test/ping?host=x;cat NOTES.txt"')],
  ['directory', 1, (g) => run(g, `curl "http://book.kremen.test/search?name=x' UNION SELECT name, sql FROM sqlite_master --"`)],
  ['timetable', 1, (g) => run(g, `curl -d '<route><name>Bus' http://import.kremen.test/routes`)],
  ['reset', 1, (g) => run(g, 'curl -H "Authorization: Bearer temp-14" http://repair.kremen.test/tickets/117')],
  ['main-board', 1, (g) => run(g, `curl -H "Authorization: Bearer $(jwt sign '{"alg":"HS256","kid":"nope"}' '{}' x)" http://main.kremen.test/me`)],
  ['vault', 1, (g) => (run(g, `curl -d "name=o'brien&pass=1" http://shift.zlatov.test/join`), run(g, 'curl http://shift.zlatov.test/card'))],
  ['dispatch', 1, (g) => run(g, 'curl -d "unit=car-12&at=M-05" http://radio.zaton.test/report')],
  ['blackout', 1, (g) => run(g, 'curl -d "kw=50" http://grid.zaton.test/feeders/P1/reserve')],
  ['doors', 1, (g) => run(g, `curl -d '{"code":1}' http://doors.zaton.test/doors/G1/open`)],
  ['windows', 1, (g) => run(g, 'curl -d "name=me" http://permit.polyn.test/apply')],
  ['signboard', 1, (g) => run(g, 'curl -d "name=a.php&data=1" http://shops.polyn.test/upload')],
  ['change', 2, (g) => run(g, 'curl -d "coins=0.007" http://toll.polyn.test/exchange')],
  ['guest', 1, (g) => run(g, 'curl -i -H "Origin: http://x.test" http://api.polyn.test/me')],
  ['plan', 1, (g) => run(g, 'curl -H "X-Forwarded-Host: x.test" "http://plan.polyn.test/today?a=1"')],
  ['baggage', 1, (g) => run(g, `curl -d '{"@type":"polyn.X"}' http://trips.polyn.test/load`)],
  ['customs', 1, (g) => run(g, 'curl -i -H "Origin: http://papers.polyn.test" http://customs.polyn.test/me')],
  ['list', 1, (g) => run(g, 'curl http://yard.yasen.test/rules')],
  ['bread', 1, (g) => run(g, `curl -d '{"pass":"x","post":"K3","time":"08:00"}' http://posts.yasen.test/open`)],
  ['blind-spots', 2, (g) => run(g, 'curl "http://clips.yasen.test/export?camera=x;cat README"')],
  ['night-badge', 1, (g) => run(g, 'curl -d "shop=badge&goods=x" http://till.yasen.test/receipt')],
  ['bonus', 1, (g) => run(g, 'curl -d "item=coffee" http://club.gromada.test/spend')],
  ['greeting', 1, (g) => run(g, 'curl http://radio.gromada.test/wire')],
  ['uniform', 1, (g) => run(g, 'curl http://staff.gromada.test/')],
  ['spelling', 2, (g) => run(g, 'curl http://boards.gromada.test/%62oards')],
  ['queue', 1, (g) => run(g, 'curl -d "from=http://share.gromada.test/f/1&sum=0" http://taxi.gromada.test/update')],
  ['guard', 1, (g) => run(g, 'curl -d "name=aaaaaa!&signal=M-14&phase=NS" http://eyes.gromada.test/phase')],
  ['first-page', 1, (g) => run(g, 'curl "http://tower.gromada.test/me?sid=mine"')],
  ['shift', 1, (g) => run(g, `jwt decode ${token(g, 'curl http://duty.zaton.test/token')}`)],
];

describe('hints follow the player', () => {
  test.each(strolls)('%s: %i behind', (id, count, stroll) => {
    const g = play(byId(id));
    expect(g.passed()).not.toContain(true);
    stroll(g);
    expect(g.access).toBe(false);
    expect(g.passed()).toEqual(byId(id).hints.map((_, i) => i < count));
    expect(nextHint(g.passed(), 0)).toBe(count);
  });

  test.each(solved.map((s) => [s.name, s] as const))('%s: with control over everything no hint is needed', (name, { mission, way }) => {
    const g = play(mission);
    solutions[name](g);
    // A solution that opens nothing would hide a mistake in the task.
    for (const tool of way?.tools ?? []) expect(g.owns(tool), tool).toBe(true);
    expect(g.passed(way?.id)).not.toContain(false);
  });

  test('two tools have steps of their own, in any order', () => {
    const g = play(byId('factory'));
    run(g, 'curl -d "pin=67904" http://garage-1.zaton.test/run');
    // How to read the numbers is clear by now, the bridge is still to do.
    expect(byId('factory').hints.map((x, i) => [x.part, g.passed()[i]])).toEqual([[undefined, true], [undefined, true], ['bridge', false], ['garage', true]]);
    const all = play(byId('everything'));
    run(all, `curl -d "feeder=P9'" http://hub.zaton.test/grid/off`);
    expect([all.passed('air'), all.passed('dark')].map((p) => p.filter(Boolean).length)).toEqual([0, 1]);
    expect(all.passed('dark')[2]).toBe(true);
  });

  test('a hint that is open is not offered again', () => {
    expect(nextHint([true, false, false], 0)).toBe(1);
    expect(nextHint([true, false, false], 0b010)).toBe(2);
    expect(nextHint([true, false, false], 0b110)).toBe(-1);
    expect(nextHint([true, true, true], 0)).toBe(-1);
  });
});
