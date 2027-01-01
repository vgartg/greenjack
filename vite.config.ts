import { defineConfig, type Plugin, type UserConfig } from 'vite';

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

/** The admin's page is built apart from the game and next to the server, so it never gets to GitHub Pages or into `dist`. */
const admin: UserConfig = { root: 'admin', base: '/admin/', publicDir: false, build: { outDir: '../build/admin', emptyOutDir: true, assetsDir: '.', modulePreload: false } };

export default defineConfig(({ isSsrBuild, mode }) => (mode === 'admin' ? admin : {
  // Relative base, so the build works under /greenjack/ on GitHub Pages too.
  base: './',
  plugins: [policy],
  build: isSsrBuild ? { outDir: 'build', target: 'node22', rollupOptions: { input: { main: 'server/main.ts', 'referee-thread': 'server/referee-thread.ts' } } } : {
    // Missions and words change less often than the program: a player who comes back after a release keeps them.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'missions', test: /src\/(missions|cases|story)\// }] } } },
  },
  server: { proxy: { '/api': 'http://localhost:8787' } },
}));
