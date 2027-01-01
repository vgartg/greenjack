import { readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};
const PACKED = new Set(['.html', '.js', '.css', '.svg', '.txt', '.xml']);

interface File {
  type: string;
  cache: string;
  plain: Buffer;
  gzip?: Buffer;
  br?: Buffer;
}

/** The whole build is read once at start. A request only picks from this list, so there is no path to escape from. */
export function serveFiles(root: string, secret = false) {
  const files = new Map<string, File>();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const url = '/' + relative(root, path).split('\\').join('/');
    const ext = extname(path);
    const plain = readFileSync(path);
    const packed = PACKED.has(ext) ? { gzip: gzipSync(plain), br: brotliCompressSync(plain) } : {};
    const cache = secret ? 'private, no-store' : url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : url.startsWith('/voices/') ? 'public, max-age=86400' : 'no-cache';
    const file = { type: TYPES[ext] ?? 'application/octet-stream', cache, plain, ...packed };
    files.set(url, file);
    // The pages about the holes: a folder is its page.
    if (url.endsWith('/index.html') && !secret) files.set(url.slice(0, -'index.html'.length), file);
  }
  if (secret) {
    const index = files.get('/index.html');
    if (index) files.set('/', index);
  }

  return (req: IncomingMessage, res: ServerResponse, path: string): boolean => {
    const file = files.get(path);
    if (!file) {
      // Typed without the slash at the end, which the links inside the page count on.
      if (path.endsWith('/') || !files.has(`${path}/`)) return false;
      res.writeHead(301, { location: `${path}/` });
      res.end();
      return true;
    }
    const accepts = String(req.headers['accept-encoding'] ?? '');
    const kind = file.br && /\bbr\b/.test(accepts) ? 'br' : file.gzip && /\bgzip\b/.test(accepts) ? 'gzip' : null;
    const body = kind ? file[kind]! : file.plain;
    res.writeHead(200, {
      'content-type': file.type,
      'cache-control': file.cache,
      'content-length': body.length,
      vary: 'accept-encoding',
      ...(kind ? { 'content-encoding': kind } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  };
}
