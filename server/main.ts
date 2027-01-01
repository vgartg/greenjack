import { existsSync, readFileSync } from 'node:fs';
import { createApp } from './app';
import { cardPage } from './card';
import { serveFiles } from './files';
import { inThread } from './referee';
import { MemoryStore, PgStore } from './store';

const { DATABASE_URL, PORT = '8787', NODE_ENV, RENDER_EXTERNAL_URL, KEEP_AWAKE, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
const production = NODE_ENV === 'production';

if (production && !DATABASE_URL) {
  console.error('DATABASE_URL is not set: accounts would be lost on every restart');
  process.exit(1);
}
if (!DATABASE_URL) console.warn('no DATABASE_URL: accounts live in memory until you stop the server');

// The admin: this name together with this number of a GitHub account. A name alone could be taken over after a rename.
// It is written here and not in a setting, so that no request and no setting can make another one.
const OWNER = { key: 'vgartg', github: '115099825' };

const app = createApp({
  store: DATABASE_URL ? new PgStore(DATABASE_URL, OWNER) : new MemoryStore(),
  production,
  github: GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET ? { id: GITHUB_CLIENT_ID.trim(), secret: GITHUB_CLIENT_SECRET.trim() } : undefined,
  referee: inThread(new URL('./referee-thread.js', import.meta.url)),
  files: existsSync('dist') ? serveFiles('dist') : undefined,
  page: existsSync('dist/index.html') ? cardPage(readFileSync('dist/index.html', 'utf8')) : undefined,
  adminFiles: existsSync('build/admin') ? serveFiles('build/admin', true) : undefined,
});
app.listen(Number(PORT), () => console.log(`listening on ${PORT}`));

// A free Render service falls asleep after 15 quiet minutes. A request from outside resets the clock.
if (RENDER_EXTERNAL_URL && KEEP_AWAKE === '1') {
  setInterval(() => {
    fetch(`${RENDER_EXTERNAL_URL}/healthz`).catch((e) => console.warn('keep awake:', e.message));
  }, 10 * 60 * 1000);
}

process.on('SIGTERM', () => {
  app.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
});
