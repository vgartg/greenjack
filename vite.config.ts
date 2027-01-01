import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin, type UserConfig } from 'vite';
import { vulnFiles } from './site/vulns';

/** GitHub Pages cannot send headers, so the static copy carries its policy inside the page. */
const policy: Plugin = {
  name: 'policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'content-security-policy',
        content:
          "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
};

/** Plain pages about the holes, with a map of the site for the search engines. */
const vulns: Plugin = {
  name: 'vulns',
  apply: 'build',
  generateBundle(_, bundle) {
    const fonts = Object.keys(bundle).filter((f) => f.endsWith('.woff2'));
    for (const [fileName, source] of Object.entries(vulnFiles(readFileSync('site/page.css', 'utf8'), fonts))) this.emitFile({ type: 'asset', fileName, source });
  },
};

/** The admin's page is built apart from the game and next to the server, so it never gets to GitHub Pages or into `dist`. */
const admin: UserConfig = { root: 'admin', base: '/admin/', publicDir: false, build: { outDir: '../build/admin', emptyOutDir: true, assetsDir: '.', modulePreload: false } };

export default defineConfig(({ isSsrBuild, mode }) => (mode === 'admin' ? admin : {
  // Relative base, so the build works under /greenjack/ on GitHub Pages too.
  base: './',
  plugins: isSsrBuild ? [] : [policy, vulns],
  build: isSsrBuild ? { outDir: 'build', target: 'node22', rollupOptions: { input: { main: 'server/main.ts', 'referee-thread': 'server/referee-thread.ts' } } } : {
    // Missions and words change less often than the program: a player who comes back after a release keeps them.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'missions', test: /src\/(missions|cases|story)\// }] } } },
  },
  server: { proxy: { '/api': 'http://localhost:8787' } },
}));
