/** What the console knows when it completes a word. */
export interface Known {
  urls: string[];
  vars: string[];
  /** Machines the line can go through now. */
  nodes?: string[];
}

export interface Completion {
  /** Where the replaced piece starts. It ends at the caret. */
  from: number;
  options: string[];
}

const COMMANDS = ['curl', 'fuzz', 'jwt', 'b64', 'url', 'crc', 'xor', 'sniff', 'bus send', 'echo'];
/** Commands about the console itself. They work without the slash as well. */
export const SLASH = ['/help', '/route', '/vpn', '/cookies', '/vars', '/clear'];
const SECOND: Record<string, string[]> = {
  jwt: ['decode', 'sign', 'crack'],
  b64: ['encode', 'decode'],
  url: ['encode', 'decode'],
  bus: ['send'],
  fuzz: ['0000..9999', '000..999', '@paths', '@words'],
};
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const HEADERS = ['Authorization: Bearer ', 'Cookie: ', 'X-Api-Key: ', 'X-Forwarded-For: ', 'X-Real-IP: ', 'Content-Type: application/json'];

export function complete(text: string, caret: number, known: Known): Completion | null {
  const before = text.slice(0, caret);
  // The command in progress: the last one started on this line, in a $( or after fuzz.
  const start = Math.max(before.lastIndexOf('\n') + 1, before.lastIndexOf('$(') + 1 ? before.lastIndexOf('$(') + 2 : 0);
  let line = before.slice(start);
  const fuzz = /^\s*fuzz\s+\S+\s+/.exec(line);
  if (fuzz) line = line.slice(fuzz[0].length);
  const offer = (piece: string, options: string[]) => {
    const fit = options.filter((o) => o.toLowerCase().startsWith(piece.toLowerCase()) && o !== piece);
    return fit.length ? { from: caret - piece.length, options: fit } : null;
  };

  const variable = /\$(\w*)$/.exec(before);
  if (variable) return offer(variable[1], known.vars);
  const header = /-H\s+["']?([^"']*)$/.exec(line);
  if (header) return offer(header[1], HEADERS);
  const method = /-X\s+(\w*)$/.exec(line);
  if (method) return offer(method[1], METHODS);
  const slash = /^\s*(\/\w*)$/.exec(line);
  if (slash) return offer(slash[1], SLASH);
  const url = /(?:^|[\s"'])(https?:[^\s"']*)$/.exec(line);
  if (url) return offer(url[1], known.urls);
  if (/^\s*curl\s(.*\s)?["']?$/.test(line)) return offer('', known.urls);
  const node = /^\s*\/?vpn\s+(\S*)$/.exec(line);
  if (node) return offer(node[1], known.nodes ?? []);
  const word = /^\s*(\w*)$/.exec(line);
  if (word) return word[1] ? offer(word[1], COMMANDS) : null;
  const second = /^\s*(\w+)\s+(\S*)$/.exec(line);
  if (second && SECOND[second[1]]) return offer(second[2], SECOND[second[1]]);
  return null;
}

/** The part all options begin with, without regard to case. */
export function common(options: string[]): string {
  let head = options[0] ?? '';
  for (const o of options) while (!o.toLowerCase().startsWith(head.toLowerCase())) head = head.slice(0, -1);
  return head;
}
