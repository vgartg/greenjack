import type { Text } from '../ui/i18n';
import any from './any.txt?raw';
import desk from './desk.txt?raw';
import street from './street.txt?raw';
import north from './towns-a.txt?raw';
import south from './towns-b.txt?raw';

/** Lines by topic. Each is a talk of one person or more. */
export type Pack = Record<string, Text[][]>;

/**
 * A heading is a topic, every other line is one thing that can be said: English, a bar, Russian.
 * `>>` is where somebody else answers, {id} a junction, {car} a patrol, {host} a service.
 */
export function read(source: string): Pack {
  const out: Pack = {};
  let topic = '';
  for (const line of source.split('\n')) {
    if (line.startsWith('#')) out[(topic = line.slice(1).trim())] ??= [];
    else if (line.trim()) {
      const [en, ru] = line.split(' | ').map((side) => side.trim().split(' >> '));
      out[topic].push(en.map((x, i) => ({ en: x, ru: ru[i] })));
    }
  }
  return out;
}

export const pack: Pack = read([street, desk, north, south, any].join('\n'));
