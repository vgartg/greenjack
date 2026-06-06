import { b64encode } from '../net/b64';
import { makeReq, type Req } from '../net/http';

export interface Curl {
  req: Req;
  /** -i or -v */
  show: boolean;
  /** -L */
  follow: boolean;
}

/** Options of the real curl that change nothing here. A command copied from a browser is full of them. */
const IGNORED = new Set(['-s', '-S', '-k', '--silent', '--show-error', '--insecure', '--compressed', '--path-as-is', '--http1.1', '--http2']);

export function parseCurl(args: string[]): Curl {
  let method = '';
  let url = '';
  let body: string | null = null;
  let show = false;
  let follow = false;
  let get = false;
  const headers: Record<string, string> = {};
  const rest = [...args];
  const add = (s: string) => (body = body === null ? s : `${body}&${s}`);
  while (rest.length) {
    let a = rest.shift()!;
    // -XPOST and -si, the way people type them.
    const glued = /^-([XHdbuAe])(.+)$/s.exec(a);
    if (glued) {
      a = `-${glued[1]}`;
      rest.unshift(glued[2]);
    } else if (/^-[sSkivLG]{2,}$/.test(a)) {
      rest.unshift(...[...a.slice(1)].map((c) => `-${c}`));
      continue;
    }
    const value = () => {
      const v = rest.shift();
      if (v === undefined) throw new Error(`curl: option ${a} needs a value`);
      return v;
    };
    if (a === '-X' || a === '--request') method = value();
    else if (a === '-H' || a === '--header') {
      const h = value();
      const i = h.indexOf(':');
      if (i < 1) throw new Error(`curl: bad header: ${h}`);
      headers[h.slice(0, i).trim().toLowerCase()] = h.slice(i + 1).trim();
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(a)) add(value());
    else if (a === '--data-urlencode') {
      const v = value();
      const i = v.indexOf('=');
      add(i < 0 ? encodeURIComponent(v) : `${v.slice(0, i)}${i ? '=' : ''}${encodeURIComponent(v.slice(i + 1))}`);
    } else if (a === '--json') {
      add(value());
      headers['content-type'] ??= 'application/json';
    } else if (a === '-b' || a === '--cookie') headers.cookie = value();
    else if (a === '-u' || a === '--user') headers.authorization = `Basic ${b64encode(value())}`;
    else if (a === '-A' || a === '--user-agent') headers['user-agent'] = value();
    else if (a === '-e' || a === '--referer') headers.referer = value();
    else if (a === '--url') url = value();
    else if (a === '-G' || a === '--get') get = true;
    else if (a === '-L' || a === '--location') follow = true;
    else if (a === '-i' || a === '-v' || a === '--include' || a === '--verbose') show = true;
    else if (IGNORED.has(a)) continue;
    else if (a.startsWith('-') && a.length > 1) throw new Error(`curl: unknown option ${a}`);
    else if (url) throw new Error(`curl: one URL at a time, got "${a}". Quote values with spaces.`);
    else url = a;
  }
  if (!url) throw new Error('curl: no URL');
  if (get && body !== null) {
    url += (url.includes('?') ? '&' : '?') + body;
    body = null;
  }
  return { req: makeReq(method || (body === null ? 'GET' : 'POST'), url, headers, body ?? ''), show, follow };
}

const quote = (s: string) => (/^[\w./:=@%+,-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

/** The same request as a command. Text with `$NAME` goes into double quotes, so it still works. */
export function toCurl(method: string, url: string, headers: [string, string][], body: string): string {
  const q = (s: string) => (/\$\w|\$\{|\$\(/.test(s) ? `"${s.replace(/(["\\])/g, '\\$1')}"` : quote(s));
  const out = ['curl'];
  if (method !== (body ? 'POST' : 'GET')) out.push('-X', method);
  for (const [k, v] of headers) out.push('-H', q(`${k}: ${v}`));
  if (body) out.push('-d', q(body));
  out.push(q(url));
  return out.join(' ');
}
