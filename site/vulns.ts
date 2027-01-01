import { cityOf, missions } from '../src/cities';
import { debriefOf } from '../src/debrief';
import { holesOf, skills } from '../src/skills';
import type { Lang, Text } from '../src/ui/i18n';
import { vulns } from '../src/vulns';
import type { Vuln } from '../src/vulns/types';

/**
 * Pages about the holes, for people who come from a search. They are plain HTML made with the build: nothing in them
 * needs a script. Every address inside is relative, so the copy on GitHub Pages works too.
 */
export const SITE = 'https://greenjack.onrender.com';
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";

const W = {
  all: { en: 'Web vulnerabilities', ru: 'Веб-уязвимости' },
  allTitle: { en: 'Web vulnerabilities with examples and fixes', ru: 'Веб-уязвимости: примеры и как закрыть' },
  allAbout: {
    en: '{n} kinds of holes in web applications. For each: what it is, a request of an attacker, the mistake in code and the corrected code, and how to check a site of your own.',
    ru: '{n} видов дыр в веб-приложениях. У каждого: что это, запрос атакующего, ошибка в коде и исправленный код, и как проверить свой сайт.',
  },
  what: { en: 'What it is', ru: 'Что это' },
  how: { en: 'How it is used', ru: 'Как этим пользуются' },
  code: { en: 'The mistake in code', ru: 'Ошибка в коде' },
  bad: { en: 'With the hole', ru: 'С дырой' },
  good: { en: 'Without it', ru: 'Без дыры' },
  fix: { en: 'How to close it', ru: 'Как закрыть' },
  look: { en: 'How to check your own site', ru: 'Как проверить свой сайт' },
  allowed: { en: 'Only test what is yours, or what you have been allowed to test in writing.', ru: 'Проверяй только своё или то, на что есть письменное разрешение.' },
  play: { en: 'Try it in the game', ru: 'Попробовать в игре' },
  playText: {
    en: 'Greenjack is a free game in the browser. You break into the traffic lights of an invented city with a real console, bring one car home on green, and then close the hole you came through. No installation and no account needed.',
    ru: 'Greenjack — бесплатная игра в браузере. Ты взламываешь светофоры выдуманного города через настоящую консоль, проводишь одну машину на зелёный, а потом закрываешь дыру, через которую попал внутрь. Устанавливать ничего не надо, аккаунт не нужен.',
  },
  start: { en: 'Play from the first mission', ru: 'Играть с первой миссии' },
  where: { en: 'Missions with this hole (this gives their answer away)', ru: 'Миссии с этой дырой (раскрывает разгадку)' },
  read: { en: 'Read on', ru: 'Почитать ещё' },
  near: { en: 'Close to it', ru: 'Рядом' },
  map: { en: 'Number in the catalogue', ru: 'Номер в каталоге' },
  legal: { en: 'The cities and the break-ins in the game are invented.', ru: 'Города и взломы в игре выдуманы.' },
  other: { en: 'На русском', ru: 'In English' },
} satisfies Record<string, Text>;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pathOf = (lang: Lang, slug = '') => `${lang === 'ru' ? 'ru/' : ''}vuln/${slug ? `${slug}/` : ''}`;
/** The first sentences that fit under a link in a search. */
const short = (s: string) => {
  const parts = s.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [s];
  let out = '';
  for (const p of parts) if (!out || (out + p).length <= 165) out += p;
  return out.trim();
};

interface Sheet {
  lang: Lang;
  slug: string;
  title: string;
  about: string;
  body: string;
}

function sheet({ lang, slug, title, about, body }: Sheet): string {
  const path = pathOf(lang, slug);
  const root = '../'.repeat(path.split('/').length - 1);
  const other = lang === 'ru' ? 'en' : 'ru';
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="content-security-policy" content="${POLICY}" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)} · Greenjack</title>
    <meta name="description" content="${esc(about)}" />
    <link rel="canonical" href="${SITE}/${path}" />
    <link rel="alternate" hreflang="en" href="${SITE}/${pathOf('en', slug)}" />
    <link rel="alternate" hreflang="ru" href="${SITE}/${pathOf('ru', slug)}" />
    <link rel="alternate" hreflang="x-default" href="${SITE}/${pathOf('en', slug)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Greenjack" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(about)}" />
    <meta property="og:image" content="${SITE}/og/main.jpg" />
    <meta property="og:url" content="${SITE}/${path}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#20272a" />
    <script src="${root}theme.js"></script>
    <script src="${root}vuln/page.js" defer></script>
    <link rel="stylesheet" href="${root}vuln/page.css" />
    <link rel="icon" href="${root}icon.svg" type="image/svg+xml" />
  </head>
  <body>
    <header>
      <a class="name" href="${root}">Greenjack</a>
      <nav>${slug ? `<a href="${root}${pathOf(lang)}">${W.all[lang]}</a>` : ''}<a href="${root}${pathOf(other, slug)}" hreflang="${other}" lang="${other}">${W.other[lang]}</a></nav>
    </header>
    <main>
${body.replaceAll('%ROOT%', root)}
    </main>
    <footer>${W.legal[lang]} <a href="${root}">greenjack.onrender.com</a></footer>
  </body>
</html>
`;
}

const para = (s: string) => `<p>${esc(s)}</p>`;
const code = (s: string, cls = '') => `<pre${cls && ` class="${cls}"`}><code>${esc(s)}</code></pre>`;

const play = (lang: Lang) => `<section class="play">
<h2>${W.play[lang]}</h2>
${para(W.playText[lang])}
<p><a class="key" href="%ROOT%">${W.start[lang]}</a></p>`;

function vulnSheet(v: Vuln, lang: Lang): string {
  const d = debriefOf(v.cwe)!;
  const where = missions.filter((m) => holesOf(m).includes(v.cwe));
  const near = (skills.find((s) => s.cwe.includes(v.cwe))?.cwe ?? []).flatMap((id) => vulns.filter((x) => x.cwe === id && x !== v));
  const body = `<article>
<p class="crumb">CWE-${v.cwe}</p>
<h1>${esc(v.name[lang])}</h1>
<h2>${W.what[lang]}</h2>
${para(v.what[lang])}
${code(v.request)}
<h2>${W.how[lang]}</h2>
${para(v.how[lang])}
<h2>${W.code[lang]}</h2>
<div class="pair">
<div><h3>${W.bad[lang]} <small>${esc(d.lang)}</small></h3>
${code(d.bad, 'bad')}</div>
<div><h3>${W.good[lang]}</h3>
${code(d.good, 'good')}</div>
</div>
<h2>${W.fix[lang]}</h2>
${para(v.fix[lang])}
<h2>${W.look[lang]}</h2>
${para(d.look[lang])}
<p class="note">${W.allowed[lang]}</p>
${play(lang)}
${where.length ? `<details><summary>${W.where[lang]}</summary><ul>${where.map((m) => `<li><a href="%ROOT%#go/${m.id}">${esc(m.title[lang])}</a>, ${esc(cityOf(m).name[lang])}</li>`).join('')}</ul></details>\n` : ''}</section>
<h2>${W.read[lang]}</h2>
<ul>${[...d.read, [`CWE-${v.cwe}`, `https://cwe.mitre.org/data/definitions/${v.cwe}.html`]].map(([name, url]) => `<li><a href="${esc(url)}">${esc(name)}</a></li>`).join('')}</ul>
${near.length ? `<h2>${W.near[lang]}</h2>\n<ul>${near.map((x) => `<li><a href="../${x.slug}/">${esc(x.name[lang])}</a></li>`).join('')}</ul>` : ''}
</article>`;
  const tail = lang === 'ru' ? 'пример, код и как закрыть' : 'example, code and fix';
  return sheet({ lang, slug: v.slug, title: `${v.name[lang]}: ${tail}`, about: short(v.what[lang]), body });
}

function listSheet(lang: Lang): string {
  const about = W.allAbout[lang].replace('{n}', String(vulns.length));
  const body = `<article>
<h1>${W.allTitle[lang]}</h1>
${para(about)}
${skills
  .map(
    (s) => `<h2>${esc(s.name[lang])}</h2>
${para(`${s.about[lang]}.`)}
<ul class="list">${s.cwe.flatMap((id) => vulns.filter((v) => v.cwe === id)).map((v) => `<li><a href="${v.slug}/">${esc(v.name[lang])}</a> <small>CWE-${v.cwe}</small></li>`).join('')}</ul>`,
  )
  .join('\n')}
${play(lang)}</section>
</article>`;
  return sheet({ lang, slug: '', title: W.allTitle[lang], about: short(about), body });
}

const faces = (fonts: string[]) =>
  (
    [
      ['latin-wght', 'U+0-FF, U+131, U+2000-206F, U+20AC, U+2122, U+2190-2193, U+2212'],
      ['cyrillic-wght', 'U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116'],
    ] as const
  )
    .map(([part, range]) => [fonts.find((f) => f.includes(`overpass-${part}`)), range] as const)
    .filter(([file]) => file)
    .map(([file, range]) => `@font-face{font-family:Overpass;font-weight:100 900;font-display:swap;ascent-override:94%;descent-override:28%;line-gap-override:0%;src:url(../${file}) format("woff2-variations");unicode-range:${range}}`)
    .join('\n');

/** Every file, by its path in the build. `fonts` are the paths of the fonts of the game. */
export function vulnFiles(css: string, fonts: string[] = []): Record<string, string> {
  const files: Record<string, string> = {
    'vuln/page.css': `${faces(fonts)}\n${css}`,
    // Whoever has read in Russian wants to play in Russian.
    'vuln/page.js': "try { if (!localStorage.getItem('greenjack.lang')) localStorage.setItem('greenjack.lang', document.documentElement.lang); } catch { /* private mode */ }\n",
    'robots.txt': `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`,
  };
  const pages = ['', ...vulns.map((v) => v.slug)];
  for (const lang of ['en', 'ru'] as const) {
    files[`${pathOf(lang)}index.html`] = listSheet(lang);
    for (const v of vulns) files[`${pathOf(lang, v.slug)}index.html`] = vulnSheet(v, lang);
  }
  const twin = (slug: string) => (['en', 'ru'] as const).map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}/${pathOf(l, slug)}"/>`).join('');
  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<url><loc>${SITE}/</loc></url>
${pages.flatMap((slug) => (['en', 'ru'] as const).map((l) => `<url><loc>${SITE}/${pathOf(l, slug)}</loc>${twin(slug)}</url>`)).join('\n')}
</urlset>
`;
  return files;
}
