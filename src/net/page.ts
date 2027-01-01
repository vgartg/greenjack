import { makeReq, type Req, type Res } from './http';

/** What a browser lets a page read. Only calls of fetch() that are written out are understood, there is no script engine here. */
export interface Visitor {
  /** Where the page itself lives. */
  origin: string;
  /** Cookies of the person who has opened it, by host. */
  cookies: Record<string, string>;
  load(req: Req): Res | null;
}

const FETCH = /\bfetch\(\s*(["'`])(.*?)\1\s*(?:,\s*(\{[^}]*\}))?/g;

/** Runs the page and says what became of each call: the text it may read, or why it may not. */
export function open(html: string, v: Visitor): { url: string; read: string | null; why: string }[] {
  return [...html.matchAll(FETCH)].slice(0, 5).map(([, , url, options = '']) => {
    const closed = (why: string) => ({ url, read: null, why });
    let req: Req;
    try {
      req = makeReq('GET', url, { origin: v.origin });
    } catch {
      return closed('this is not an address');
    }
    const withCookies = /credentials\s*:\s*["']include["']/.test(options);
    const same = `http://${req.host}` === v.origin;
    if ((withCookies || same) && v.cookies[req.host]) req.headers.cookie = v.cookies[req.host];
    const res = v.load(req);
    if (!res) return closed('no such host');
    const may = res.headers['access-control-allow-origin'];
    // The browser asks for the exact name when cookies travel along: a star is not enough.
    if (!same && may !== v.origin && !(may === '*' && !withCookies)) return closed(`blocked by the browser: ${req.host} does not let ${v.origin} read this`);
    if (!same && withCookies && res.headers['access-control-allow-credentials'] !== 'true') return closed(`blocked by the browser: ${req.host} shares nothing that needs a cookie`);
    return { url, read: `HTTP ${res.status}\n${res.body}`, why: '' };
  });
}
