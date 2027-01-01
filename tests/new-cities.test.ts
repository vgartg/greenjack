import { describe, expect, test } from 'vitest';
import { cities, drives, isOpen, kremen, missions, solonets, watch } from '../src/cities';
import { CODE, RUNNABLE } from '../src/ui/dom';
import { run } from '../src/shell/shell';
import { byId, play } from './solutions';

const start = (id: string) => play(byId(id));

/** Clicks through every runnable piece of the texts: nothing in them may be a typo. */
describe('commands in the texts work', () => {
  const codes = (s: string) => s.split(CODE).filter((_, i) => i % 2).filter((c) => RUNNABLE.test(c));
  test.each(missions.flatMap((m) => m.ways ?? []))('way $id: the last hint is the answer', (way) => {
    const m = missions.find((x) => x.ways?.includes(way))!;
    for (const lang of ['en', 'ru'] as const) {
      const g = play(m);
      for (const code of way.hints.flatMap((x) => codes(x[lang]))) run(g, code.startsWith('http:') ? `curl "${code}"` : code);
      // The word list ends with the answer among others, the player sends it alone.
      if (way.id === 'air') run(g, 'curl -d "pass=dragon&at=M-05" http://hub.zaton.test/radio');
      for (const tool of way.tools) expect(g.owns(tool), `${way.id} ${tool} ${lang}`).toBe(true);
    }
  });
  test.each(drives)('$id', (m) => {
    expect(m.known.flatMap((k) => codes(k.en)).length).toBe(m.known.flatMap((k) => codes(k.ru)).length);
    for (const lang of ['en', 'ru'] as const) {
      const g = play(m);
      for (const code of [...m.known, ...m.hints].flatMap((x) => codes(x[lang]))) {
        if (/HEX|TOKEN|ТОКЕН|KEY\b|КЛЮЧ|\.\. \.\.|N\+37|^b64 decode$|\$T$/.test(code)) continue;
        // Naming a host that only answers from the inside is part of the story.
        if (/^http:\/\/ctrl\.lan/.test(code)) continue;
        const line = code.startsWith('http:') ? `curl "${code}"` : code;
        expect(() => run(g, line), `${m.id}: ${line}`).not.toThrow();
      }
      if (m.ways) continue;
      const last = m.hints.at(-1)![lang];
      // Two early missions leave the last step to the player.
      if (!['promotion', 'badge', 'reset'].includes(m.id) && !/KEY\}|КЛЮЧ|\.\. \.\.|N\+37/.test(last)) expect(g.access, `${m.id}: the last hint is the answer (${lang})`).toBe(true);
    }
  });
});

describe('solonets: the front door stays shut', () => {
  test('backup: php is executed, the key is checked', () => {
    const g = start('backup');
    expect(run(g, 'curl http://lights.solonets.test/config.php')).toBe('HTTP 200 OK');
    expect(run(g, 'fuzz @paths curl http://lights.solonets.test/FUZZ')).toContain('config.php.bak');
    expect(run(g, `curl -H "X-Api-Key: x" -d '{"phase":"EW"}' http://lights.solonets.test/api/signals/M-08`)).toContain('401');
  });
  test('header: a foreign address does not help', () => {
    const g = start('header');
    expect(run(g, 'curl -H "X-Forwarded-For: 8.8.8.8" http://office.solonets.test/')).toContain('403');
    expect(run(g, 'curl -H "X-Forwarded-For: 10.20.0.5, 8.8.8.8" http://office.solonets.test/')).toContain('200');
  });
  test('cookie: the guest seat is refused, garbage too', () => {
    const g = start('cookie');
    const phase = 'curl -d "signal=M-07&phase=EW" http://terminal.solonets.test/phase';
    expect(run(g, phase)).toContain('401');
    run(g, 'curl http://terminal.solonets.test/');
    expect(run(g, phase)).toContain('need 5');
    expect(run(g, phase.replace('curl', 'curl -b seat=%%%'))).toContain('400');
    expect(run(g, phase.replace('curl', 'curl -b seat=bnVsbA=='))).toContain('400');
  });
  test('pin: one code out of ten thousand stands out', () => {
    const g = start('pin');
    const out = run(g, 'fuzz 0000..9999 curl -d "pin=FUZZ" http://panel.solonets.test/unlock');
    expect(out).toMatch(/9999 x {2}HTTP 403/);
    expect(out).toContain('7306');
    expect(g.history).toHaveLength(0);
    expect(g.access).toBe(false);
  });
  test('operator: strings do not help, other operators do, forms too', () => {
    const login = (body: string) => run(start('operator'), `curl -d '${body}' http://port.solonets.test/login`);
    expect(login('{"name":"m.vale","pass":""}')).toContain('401');
    expect(login('{"name":"m.vale","pass":{"$foo":1}}')).toContain('unknown operator');
    expect(login('{"name":{"$ne":""},"pass":{"$ne":""}}')).toContain('display');
    for (const pass of ['{"$gt":""}', '{"$regex":"^Kelp"}', '{"$nin":[]}']) {
      expect(login(`{"name":"m.vale","pass":${pass}}`)).toContain('"operator"');
    }
    expect(login('name=m.vale&pass[$ne]=')).toContain('"operator"');
  });
  test('ping: every way to split a command works', () => {
    for (const s of [';', '|', '%26%26', '%0a', '$(', '`']) {
      const g = start('ping');
      const tail = s === '$(' ? ')' : s === '`' ? '`' : '';
      run(g, `curl 'http://tools.solonets.test/ping?host=x${s}signalctl set M-19 NS${tail}'`);
      expect(g.access, s).toBe(true);
    }
    const g = start('ping');
    expect(run(g, 'curl "http://tools.solonets.test/ping?host=cam-04;constructor"')).toContain('not found');
  });
  test('letter: without the dispatcher the address is closed', () => {
    const g = start('letter');
    expect(run(g, 'curl "http://desk.solonets.test/desk/phase?signal=M-26&phase=NS"')).toContain('401');
    // An unencoded & belongs to the form, not to the link.
    expect(run(g, 'curl -d "text=a&link=http://desk.solonets.test/desk/phase?signal=M-26&phase=NS" http://desk.solonets.test/report')).toContain(
      '400 Bad Request',
    );
    expect(g.access).toBe(false);
  });
  test('weak key: none and a wrong key are refused', () => {
    const g = start('weak-key');
    for (const sign of [`'{"alg":"none"}' '{"role":"operator"}'`, `'{"alg":"HS256"}' '{"role":"operator"}' harbour`]) {
      run(g, `T=$(jwt sign ${sign})`);
      expect(run(g, `curl -X POST -H "Authorization: Bearer $T" http://pass.solonets.test/signals/M-01`)).toContain('401');
    }
  });
  test('prototype: a plain field lands in the settings, and the page is not polluted', () => {
    const g = start('prototype');
    const patch = (b: string) => run(g, `curl -X PATCH -d '${b}' http://hub.solonets.test/settings`);
    const light = () => run(g, `curl -d '{"phase":"NS"}' http://hub.solonets.test/signals/M-07`);
    patch('{"operator":true,"constructor":{"prototype":{"operator":true}}}');
    expect(light()).toContain('403');
    patch('{"__proto__":{"__proto__":{"evil":1},"operator":true}}');
    expect(light()).toContain('200');
    expect(({} as Record<string, unknown>).operator).toBeUndefined();
    expect(({} as Record<string, unknown>).evil).toBeUndefined();
    // The next attempt starts clean.
    expect(run(start('prototype'), `curl -d '{"phase":"NS"}' http://hub.solonets.test/signals/M-07`)).toContain('403');
  });
});

describe('kremen: one link is not enough', () => {
  test('detour: the inner host is refused by name, a single encoding loses the phase', () => {
    const g = start('detour');
    const preview = 'curl "http://board.kremen.test/preview?url=';
    expect(run(g, `${preview}http://ctrl.lan/set?node=M-07%26phase=EW"`)).toContain('403');
    expect(run(g, `${preview}http://timetable.kremen.test/go?to=http://ctrl.lan/set?node=M-07%26phase=EW"`)).toContain('400');
    expect(run(g, `${preview}http://timetable.kremen.test/go?to=http://timetable.kremen.test/go?to=x"`)).toMatch(/502|508/);
    expect(g.access).toBe(false);
  });
  test('directory: the code step cannot be skipped', () => {
    const g = start('directory');
    const post = (body: string, path: string) => run(g, `curl -d "${body}" http://desk.kremen.test${path}`);
    expect(post('code=582', '/code')).toContain('401');
    expect(post('user=lobby&pass=lobby', '/login')).toContain('403');
    expect(post('user=g.stone&pass=granite-under-us', '/login')).toContain('200');
    expect(post('signal=M-01&phase=NS', '/phase')).toContain('401');
    expect(run(g, `curl "http://book.kremen.test/search?name=x' UNION SELECT name, sql FROM sqlite_master --"`)).toContain('accounts');
  });
  test('timetable: the key alone is not enough', () => {
    const g = start('timetable');
    expect(
      run(g, `curl -H "X-Api-Key: krm-ore-9120" -d '{"phase":"EW"}' http://signals.kremen.test/signals/M-30`),
    ).toContain('inner network');
    expect(run(g, `curl -d '<route><name>x</route>' http://import.kremen.test/routes`)).toContain('app.conf');
    expect(run(g, `curl -d '<!DOCTYPE r [<!ENTITY a "5">]><route><name>Bus &a;</name></route>' http://import.kremen.test/routes`)).toContain('Bus 5');
  });
  test('reset: a wrong guess burns the code, strangers stay strangers', () => {
    const g = start('reset');
    const post = (body: string, path: string) => run(g, `curl -d "${body}" http://login.kremen.test${path}`);
    expect(run(g, 'curl http://repair.kremen.test/tickets/117')).toContain('401');
    post('login=l.flint', '/forgot');
    expect(post('login=l.flint&code=1&pass=x', '/reset')).toContain('403');
    expect(post('login=l.flint&code=41287&pass=x', '/reset')).toContain('403');
    expect(post('login=constructor&pass=x', '/login')).toContain('404');
    post('login=temp.14&pass=temp.14', '/login');
    expect(post('signal=M-26&phase=NS', '/phase')).toContain('need operator');
  });
  test('keystream: a plain frame is noise, the journal is closed', () => {
    const g = start('keystream');
    expect(run(g, 'bus send $(echo a5 0c 10 02 $(crc a5 0c 10 02))')).toContain('dropped');
    expect(run(g, 'curl http://plough.kremen.test/journal')).toContain('403');
    for (const p of ['./journal', '/journal', 'x/../journal', '%6aournal']) {
      expect(run(g, `curl http://plough.kremen.test/${p}`), p).toContain('frame');
    }
  });
  test('main board: each step alone is refused', () => {
    const g = start('main-board');
    const light = () => run(g, `curl -H "Authorization: Bearer $T" -d '{"phase":"EW"}' http://main.kremen.test/signals/M-29`);
    run(g, `T=$(jwt sign '{"alg":"HS256","kid":"nope"}' '{"role":"operator"}' x)`);
    expect(light()).toContain('/srv/keys/nope');
    run(g, `T=$(jwt sign '{"alg":"HS256","kid":"../static/motto.txt"}' '{"role":"operator"}' 'Stone keeps its word')`);
    expect(light()).toContain('not in your areas');
    expect(run(g, 'curl http://main.kremen.test/static/../keys/night.key')).toContain('404');
  });
});

test('a city opens after five missions of the one before, and stays open', () => {
  const after = (ids: string[]) => cities.filter((c) => c !== watch).map((c) => isOpen(c, (id) => ids.includes(id)));
  const ids = missions.map((m) => m.id);
  expect(after([])).toEqual([true, false, false, false, false, false]);
  expect(after(ids.slice(0, 4))).toEqual([true, false, false, false, false, false]);
  expect(after(ids.slice(0, 5))).toEqual([true, true, false, false, false, false]);
  expect(after(solonets.missions.slice(0, 5).map((m) => m.id))).toEqual([true, true, true, true, false, true]);
  // Zlatov is short: three of its four missions are enough.
  const zlatov = cities.find((c) => c.id === 'zlatov')!;
  expect(after(zlatov.missions.slice(0, 2).map((m) => m.id)).at(-2)).toBe(false);
  expect(after(zlatov.missions.slice(0, 3).map((m) => m.id)).at(-2)).toBe(true);
  // The other side waits for the first city only.
  expect(isOpen(watch, (id) => ids.slice(0, 4).includes(id))).toBe(false);
  expect(isOpen(watch, (id) => ids.slice(0, 5).includes(id))).toBe(true);
  // Solonets opens both the mountains and the capital.
  expect(after([kremen.missions[0].id])).toEqual([true, false, true, false, false, false]);
});
