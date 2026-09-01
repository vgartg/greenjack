import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  // Relative base, so the build works under /green-wave/ on GitHub Pages too.
  base: './',
  build: isSsrBuild ? { outDir: 'build', target: 'node22' } : {},
  server: { proxy: { '/api': 'http://localhost:8787' } },
}));
