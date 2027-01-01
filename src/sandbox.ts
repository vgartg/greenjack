import { cities } from './cities';
import type { City, Site } from './cities/types';
import type { Gear } from './city/gear';
import { plots } from './city/places';
import type { Mission } from './missions/types';

/** What the player has set up in the sandbox. */
export interface Setup {
  city: string;
  light: 'day' | 'dusk' | 'night';
  /** Which of the ways through this town. */
  way: number;
  traffic: number;
  patrols: number;
}

export const CARS = [25, 70, 120] as const;
/** Towns with streets to play in. The other side has none of its own. */
export const towns = cities.filter((c) => c.id !== 'watch');
const PREFIX = '#free/';
export const freeHash = (city: string) => PREFIX + city;
export const townIn = (hash: string): City | null => (hash.startsWith(PREFIX) ? (towns.find((c) => c.id === hash.slice(PREFIX.length)) ?? null) : null);

/** Missions that are played on the map of the town itself. */
const home = (city: City) => city.missions.filter((m) => !m.site);
export const waysOf = (city: City) => home(city).length;
export const setupOf = (city: City): Setup => ({ city: city.id, light: city.look.light, way: 0, traffic: CARS[1], patrols: 0 });

/** Everything that can be switched anywhere in this town, with numbers of its own. */
function devices(city: City, mission: Mission): Gear {
  const all = home(city).map((m) => m.gear ?? {});
  const unlike = <T>(list: T[], key: (x: T) => string) => list.filter((x, i) => list.findIndex((y) => key(y) === key(x)) === i);
  const numbered = <T extends { id: string }>(letter: string, list: T[]) => list.map((x, i) => ({ ...x, id: `${letter}${i + 1}` }));
  const signs = numbered('T', unlike(all.flatMap((g) => g.signs ?? []), (s) => s.street));
  const bridges = numbered('B', unlike(all.flatMap((g) => g.bridges ?? []), (b) => [...b.street.split(':')].sort().join()));
  const cameras = numbered('C', unlike(all.flatMap((g) => g.cameras ?? []), (c) => c.at ?? c.on!)).map((c) => ({ ...c, sealed: false }));
  const power = all.find((g) => g.power)?.power;
  return {
    detour: true,
    ...(signs.length && { signs }),
    ...(bridges.length && { bridges }),
    ...(cameras.length && { cameras }),
    ...(power && { power }),
    ...(all.some((g) => g.posts) && { posts: true }),
    ...(all.find((g) => g.tram) && { tram: all.find((g) => g.tram)!.tram }),
    trucks: 3,
    radio: true,
    crash: true,
    taxi: true,
    // The garage stands on the way of its own mission.
    ...(mission.gear?.garage && { garage: mission.gear.garage }),
  };
}

/** A town without a goal: everything obeys, nobody minds and nothing is counted. */
export function freeMission(setup: Setup): Mission {
  const city = towns.find((c) => c.id === setup.city)!;
  const base = home(city)[setup.way % waysOf(city)];
  const site: Site = { ...city, look: { ...city.look, light: setup.light } };
  const [a, z] = [base.route[0], base.route[base.route.length - 1]];
  const gates = city.map.gates.filter((g) => g.id !== a && g.id !== z);
  const near = city.map.nodes.get(a)!;
  const byDistance = [...gates].sort((p, q) => Math.hypot(q.x - near.x, q.y - near.y) - Math.hypot(p.x - near.x, p.y - near.y));
  const mission: Mission = {
    id: `free-${city.id}`,
    title: city.name,
    brief: city.about,
    known: [],
    hints: [],
    site,
    route: base.route,
    from: base.from,
    to: base.to,
    via: base.via,
    seed: base.seed,
    gear: devices(city, base),
    ...(setup.patrols > 0 && { chase: { patrols: byDistance.slice(0, setup.patrols).map((g, i) => ({ gate: g.id, after: 5 + i * 5 })) } }),
    lesson: city.about,
    level: 'free',
    free: true,
    traffic: setup.traffic,
    create: () => ({ hosts: {} }),
  };
  try {
    plots(site, mission);
  } catch {
    // On this way a house of the mission stands where the substation would be.
    mission.gear = { ...mission.gear, power: undefined };
  }
  return mission;
}
