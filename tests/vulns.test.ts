import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { serveFiles } from '../server/files';
import { vulnFiles } from '../site/vulns';
import { missions } from '../src/cities';
import { debriefOf } from '../src/debrief';
import { holesOf, skills } from '../src/skills';
import { vulns } from '../src/vulns';
import { slugs } from '../src/vulns/slugs';

test('every hole of the game has a page with everything on it, in two languages', () => {
  expect(Object.fromEntries(vulns.map((v) => [v.cwe, v.slug]))).toEqual(slugs);
  expect(new Set(vulns.map((v) => v.slug)).size).toBe(vulns.length);
  for (const cwe of new Set(missions.flatMap(holesOf))) if (cwe !== 693) expect(slugs[cwe], String(cwe)).toBeTruthy();
  for (const v of vulns) {
    expect(debriefOf(v.cwe), v.slug).toBeTruthy();
    expect(skills.filter((s) => s.cwe.includes(v.cwe)), v.slug).toHaveLength(1);
    for (const text of [v.what, v.how, v.fix]) for (const lang of ['en', 'ru'] as const) expect(text[lang].length, `${v.slug} ${lang}`).toBeGreaterThan(100);
  }
});

test('links between the pages lead somewhere, and nothing in them runs', () => {
  const files = vulnFiles('');
  const has = (path: string) => path === '' || path === 'theme.js' || path === 'icon.svg' || Object.hasOwn(files, path) || Object.hasOwn(files, `${path}index.html`);
  for (const [path, html] of Object.entries(files)) {
    if (!path.endsWith('.html')) continue;
    for (const [, url] of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
      if (/^https:/.test(url)) continue;
      const at = new URL(url, `http://x/${path}`).pathname.slice(1);
      expect(has(at), `${path} -> ${url}`).toBe(true);
    }
    expect(html, path).not.toMatch(/<script(?! src=)|undefined|\{n\}|%ROOT%/);
    expect(html.match(/<title>([^<]*)/)![1].length, path).toBeLessThan(110);
  }
  const map = [...files['sitemap.xml'].matchAll(/<loc>https:\/\/[^/]+\/([^<]*)/g)].map((m) => m[1]);
  expect(map.every(has)).toBe(true);
  expect(map).toHaveLength((vulns.length + 1) * 2 + 1);
});

test('the server opens a folder as its page and adds the slash that was left out', () => {
  const root = mkdtempSync(join(tmpdir(), 'greenjack-'));
  try {
    mkdirSync(join(root, 'vuln/idor'), { recursive: true });
    writeFileSync(join(root, 'index.html'), 'game');
    writeFileSync(join(root, 'vuln/idor/index.html'), 'page');
    const ask = (path: string, secret = false) => {
      let got: unknown = null;
      const res = { writeHead: (status: number, head: Record<string, string>) => (got = [status, head.location]), end: () => {} } as unknown as ServerResponse;
      return serveFiles(root, secret)({ method: 'GET', headers: {} } as IncomingMessage, res, path) && got;
    };
    expect(ask('/')).toEqual([200, undefined]);
    expect(ask('/vuln/idor/')).toEqual([200, undefined]);
    expect(ask('/vuln/idor')).toEqual([301, '/vuln/idor/']);
    for (const path of ['/vuln/nothing', '/vuln', '//example.com', '/../package.json']) expect(ask(path), path).toBe(false);
    expect(ask('/vuln/idor', true)).toBe(false);
  } finally {
    rmSync(root, { recursive: true });
  }
});
