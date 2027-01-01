export interface Req {
  method: string;
  host: string;
  path: string;
  query: Record<string, string>;
  /** Path and query exactly as typed. */
  target: string;
  /** Names are lower case. */
  headers: Record<string, string>;
  body: string;
  /** Shared by requests that arrive in the same instant: each of them sees what the others have read, not what they have written. */
  crowd?: Record<string, unknown>;
}

export interface Res {
  status: number;
  headers: Record<string, string>;
  body: string;
}

const REASONS: Record<number, string> = {
  200: 'OK',
  302: 'Found',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  429: 'Too Many Requests',
  404: 'Not Found',
  402: 'Payment Required',
  405: 'Method Not Allowed',
  409: 'Conflict',
  423: 'Locked',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  508: 'Loop Detected',
};

export const reason = (status: number) => REASONS[status] ?? '';

function decode(s: string): string {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
}

export function parseForm(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of s.split('&')) {
    if (!pair) continue;
    const i = pair.indexOf('=');
    if (i < 0) out[decode(pair)] = '';
    else out[decode(pair.slice(0, i))] = decode(pair.slice(i + 1));
  }
  return out;
}

/** Splits a URL by hand: the browser's URL class would tidy up `..` for us. */
export function makeReq(
  method: string,
  url: string,
  headers: Record<string, string> = {},
  body = '',
): Req {
  const m = /^(?:https?:\/\/)?([^/?#]+)([^#]*)/.exec(url.trim());
  if (!m) throw new Error(`bad url: ${url}`);
  let target = m[2] || '/';
  if (target[0] !== '/') target = '/' + target;
  const q = target.indexOf('?');
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) lower[k.toLowerCase()] = v;
  return {
    method: method.toUpperCase(),
    host: m[1].toLowerCase(),
    path: q < 0 ? target : target.slice(0, q),
    query: q < 0 ? {} : parseForm(target.slice(q + 1)),
    target,
    headers: lower,
    body,
  };
}

export const text = (status: number, body: string, headers = {}): Res => ({
  status,
  headers: { 'content-type': 'text/plain', ...headers },
  body,
});

export const html = (status: number, body: string, headers = {}): Res => ({
  status,
  headers: { 'content-type': 'text/html', ...headers },
  body,
});

export const json = (status: number, data: unknown, headers = {}): Res => ({
  status,
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(data, null, 2),
});

export const notFound = () => json(404, { error: 'not found' });

export function cookies(req: Req): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

/** Body as an object: JSON if it looks like JSON, a form otherwise. */
export function readBody(req: Req): Record<string, unknown> | null {
  const body = req.body.trim();
  if (!body) return {};
  if (body[0] !== '{') return parseForm(body);
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}
