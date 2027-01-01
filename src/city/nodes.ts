import type { Text } from '../ui/i18n';

/** Other people's machines that the line of the player can go through. The id is what is typed. */
export const NODES: Record<string, Text> = {
  laundry: { en: 'laundry', ru: 'прачечная' },
  library: { en: 'library', ru: 'библиотека' },
  bakery: { en: 'bakery', ru: 'пекарня' },
  cinema: { en: 'cinema', ru: 'кинотеатр' },
  aquarium: { en: 'aquarium shop', ru: 'магазин аквариумов' },
  baths: { en: 'bath house', ru: 'баня' },
  dentist: { en: 'dentist', ru: 'зубной кабинет' },
  planetarium: { en: 'planetarium', ru: 'планетарий' },
  pawnshop: { en: 'pawnshop', ru: 'ломбард' },
  circus: { en: 'circus', ru: 'цирк' },
  florist: { en: 'flower shop', ru: 'цветочный магазин' },
  museum: { en: 'museum of glass', ru: 'музей стекла' },
};

export interface Node {
  id: string;
  ip: string;
  /** Tried already, and they were there. */
  burnt: boolean;
}

/** A network, written the usual way: 10.20.0.0/16 or 10.20.4.0/24. */
export const startOf = (net: string) => {
  const [ip, bits] = net.split('/');
  return `${ip.split('.').slice(0, Number(bits) / 8).join('.')}.`;
};

export const inside = (ip: string, nets: string[]) => nets.some((net) => ip.startsWith(startOf(net)));

/**
 * Four machines to choose from and the networks the operators are searching.
 * The first time two of the four are free, later only one. `sharp` tells networks apart by the third number.
 */
export function offer(random: () => number, not: string[], later: boolean, sharp: boolean): { nodes: Node[]; nets: string[] } {
  const upTo = (n: number) => Math.floor(random() * n);
  const ids = Object.keys(NODES).filter((id) => !not.includes(id));
  const second = 10 + upTo(200);
  // Two networks that are easy to take for each other.
  const prefixes = sharp ? [`10.${second}.${20 + upTo(9)}`, `10.${second}.${30 + upTo(9)}`, `10.${second}.${2 + upTo(7)}`] : [`10.${second}`, `10.${second + 11}`, `10.${second + 1}`];
  const searched = prefixes.slice(0, later ? 2 : 1);
  const homes = later ? [prefixes[0], prefixes[1], prefixes[0], prefixes[2]] : [prefixes[0], prefixes[2], prefixes[0], prefixes[1]];
  const nodes = homes.map((home) => ({ id: ids.splice(upTo(ids.length), 1)[0], ip: `${home}.${sharp ? '' : `${1 + upTo(250)}.`}${2 + upTo(250)}`, burnt: false }));
  for (let i = nodes.length - 1; i > 0; i--) {
    const j = upTo(i + 1);
    [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
  }
  return { nodes, nets: searched.map((p) => (sharp ? `${p}.0/24` : `${p}.0.0/16`)) };
}
