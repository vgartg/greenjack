import { html, text, type Res } from '../net/http';
import { got } from '../missions/steps';
import type { Hint } from '../missions/steps';
import type { Dice } from './dice';

/** How the player learns where the service page is. */
export interface Door {
  area: string;
  /** Answers for everything outside the service page. */
  pages: Record<string, Res>;
  hint: Hint;
}

const WORDS = ['ops', 'crew', 'bench', 'duty', 'field', 'relay', 'tower', 'watch'];
/** These are on the list of @paths. */
const LISTED = ['console', 'manage', 'private', 'service', 'staff', 'old', 'debug', 'test'];

type Make = (base: string, area: string) => Omit<Door, 'area' | 'hint'> & { hint: { en: string; ru: string } };

const front = (title: string, more = '') => html(200, `<h1>${title}</h1>\n<p>Nothing here for visitors.</p>${more}`);

const DOORS: Make[] = [
  (base, area) => ({
    pages: { '/': front('Road service', `\n<!-- moved the service page to ${area}, do not link it -->`) },
    hint: {
      en: `Look at the source of the front page, the comments too: {{curl ${base}/}}. Then open the page it mentions.`,
      ru: `Посмотри исходный текст главной страницы вместе с комментариями: {{curl ${base}/}}. Потом открой страницу, о которой там говорится.`,
    },
  }),
  (base, area) => ({
    pages: { '/': front('Road service'), '/robots.txt': text(200, `User-agent: *\nDisallow: ${area}`) },
    hint: {
      en: `Sites ask search engines not to look into some places, and the request is public: {{curl ${base}/robots.txt}}. Open the page named there.`,
      ru: `Сайты просят поисковики не заглядывать кое-куда, и просьба эта открыта всем: {{curl ${base}/robots.txt}}. Открой названную там страницу.`,
    },
  }),
  (base, area) => ({
    pages: {
      '/': front('Road service', '\n<script src="/app.js"></script>'),
      '/app.js': text(200, `// front page\nsetInterval(() => fetch('${area}').then(showStatus), 60000)`, { 'content-type': 'text/javascript' }),
    },
    hint: {
      en: `The front page loads a script, and scripts know addresses: {{curl ${base}/app.js}}. Open the one it asks for.`,
      ru: `Главная страница подгружает скрипт, а скрипты знают адреса: {{curl ${base}/app.js}}. Открой тот, к которому он обращается.`,
    },
  }),
  (base, area) => ({
    pages: { '/': html(200, '<h1>Road service</h1>\n<p>Nothing here for visitors.</p>', { link: `<${area}>; rel="service-doc"` }) },
    hint: {
      en: `Not everything a server says is on the page. Ask for the headers as well: {{curl -i ${base}/}}. Open the address from the link header.`,
      ru: `Не всё, что говорит сервер, видно на странице. Запроси и заголовки: {{curl -i ${base}/}}. Открой адрес из заголовка link.`,
    },
  }),
];

const byGuess: Make = (base) => ({
  pages: { '/': front('Road service') },
  hint: {
    en: `Nothing links to the service page, so try the usual names: {{fuzz @paths curl ${base}/FUZZ}}. Open what has answered 200.`,
    ru: `На служебную страницу ничто не ссылается, поэтому перебери обычные имена: {{fuzz @paths curl ${base}/FUZZ}}. Открой то, что ответило 200.`,
  },
});

/** The first line of the service page, by which the game knows that it has been found. */
export const signOf = (area: string) => `[${area}]`;

export function door(d: Dice, base: string): Door {
  const kind = d.int(0, DOORS.length);
  const area = kind < DOORS.length ? `/${d.pick(WORDS)}-${d.int(11, 99)}` : `/${d.pick(LISTED)}`;
  const { pages, hint } = (DOORS[kind] ?? byGuess)(base, area);
  return { area, pages, hint: { ...hint, done: got(new RegExp(signOf(area).replace(/[[\]]/g, '\\$&'))) } };
}
