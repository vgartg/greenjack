import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import { holes } from '../src/daily/holes';
import { maps, type Level } from '../src/levels';
import { h } from '../src/ui/dom';

interface Player { id: string; name: string; handle: string; created: string; lamps: number; levels: number; github: boolean; admin: boolean; listed: boolean; blocked: boolean; muted: boolean }
interface Made { slug: string; author: string | null; level: Level; state: 'link' | 'asked' | 'open' | 'hidden'; created: string; wins: number; reports: number }
interface Note { at: string; what: string; target: string; detail: string }
type Tab = 'overview' | 'levels' | 'players' | 'journal';

const root = document.querySelector('#panel')!;
const TABS: Record<Tab, string> = { overview: 'Сводка', levels: 'Миссии', players: 'Игроки', journal: 'Журнал' };
const STATES = { link: 'только по ссылке', asked: 'ждёт проверки', open: 'в общем списке', hidden: 'убрана' };
const WORDS: Record<string, string> = {
  'panel opened': 'Вход в админку',
  'wrong password': 'Неверный пароль в админке',
  'level open': 'Миссия в общий список',
  'level link': 'Миссия только по ссылке',
  'level hidden': 'Миссия убрана',
  'level deleted': 'Миссия удалена',
  'player block on': 'Игрок заблокирован',
  'player block off': 'Игрок разблокирован',
  'player mute on': 'Имя скрыто',
  'player mute off': 'Имя снова видно',
  'player reset': 'Результаты обнулены',
  'player signout': 'Игрок выведен со всех устройств',
  'player delete': 'Аккаунт удалён',
};

class Failed extends Error {
  constructor(
    readonly code: string,
    readonly wait = 0,
  ) {
    super(code);
  }
}

async function call<T>(path: string, body: object = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/admin/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Failed('net');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Failed(data.error ?? 'net', data.wait);
  return data;
}

const act = <T>(name: string, rest: object = {}) => call<T>('do', { act: name, ...rest });
const when = (s: string) => new Date(s).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const error = h('p', { class: 'error', role: 'alert' });
let tab: Tab = 'overview';
let find = '';
let all = false;

function locked(text = '') {
  const pass = h('input', { type: 'password', autocomplete: 'current-password', required: true, 'aria-label': 'Пароль' });
  const go = h('button', { type: 'submit', class: 'key main' }, 'Открыть');
  const form = h('form', { class: 'lock' }, h('h1', {}, 'Админка'), h('p', {}, 'Введи пароль от аккаунта ещё раз. Через 15 минут без дела админка закроется сама.'), pass, go, error);
  error.textContent = text;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    go.disabled = true;
    error.textContent = '';
    try {
      await call('open', { password: pass.value });
      void show('overview');
    } catch (e) {
      const { code, wait } = e as Failed;
      error.textContent = code === 'wrong' ? 'Пароль не подошёл.' : code === 'wait' ? `Слишком много попыток. Подожди ${Math.ceil(wait / 60)} мин.` : 'Сервер не отвечает, или ты вышел из аккаунта. Войди в игре и обнови страницу.';
      go.disabled = false;
      pass.select();
    }
  });
  root.replaceChildren(form);
  pass.focus();
}

/** Runs something and draws the page again. */
async function run(what: () => Promise<unknown>) {
  try {
    await what();
    await show(tab);
  } catch (e) {
    fail(e);
  }
}

function fail(e: unknown) {
  const { code } = e as Failed;
  if (code === 'locked') return locked('Админка закрылась. Введи пароль ещё раз.');
  error.textContent = code === 'refused' ? 'Сервер отказал: этого уже нет или так нельзя.' : 'Не получилось. Обнови страницу.';
}

const key = (text: string, go: () => Promise<unknown>, cls = '') => h('button', { type: 'button', class: `mini ${cls}`, onclick: () => void run(go) }, text);

/** What cannot be taken back is pressed twice. */
function sure(text: string, go: () => Promise<unknown>) {
  const b = h('button', { type: 'button', class: 'mini bad' }, text);
  b.addEventListener('click', () => {
    if (b.dataset.sure) return void run(go);
    b.dataset.sure = '1';
    b.textContent = 'точно?';
    setTimeout(() => {
      delete b.dataset.sure;
      b.textContent = text;
    }, 4000);
  });
  return b;
}

const views: Record<Tab, () => Promise<Node[]>> = {
  overview: async () => {
    const o = await act<Record<string, number>>('overview');
    const names = { players: 'игроков', week: 'новых за неделю', online: 'вошли и не вышли', shifts: 'закрыли смену сегодня', levels: 'миссий игроков', waiting: 'ждут проверки', blocked: 'заблокировано' };
    return [h('dl', { class: 'numbers' }, ...Object.entries(names).map(([k, name]) => h('div', { class: k === 'waiting' && o[k] ? 'hot' : '' }, h('dt', {}, name), h('dd', {}, String(o[k])))))];
  },
  levels: async () => {
    const { levels } = await act<{ levels: Made[] }>('levels', { all });
    const pick = (on: boolean, text: string) => h('button', { type: 'button', 'aria-pressed': String(all === on), onclick: () => ((all = on), void run(async () => {})) }, text);
    return [
      h('div', { class: 'choose' }, pick(false, 'Ждут проверки'), pick(true, 'Все')),
      levels.length
        ? h(
            'ul',
            {},
            ...levels.map((l) =>
              h(
                'li',
                {},
                h(
                  'div',
                  {},
                  h('b', {}, l.level.title),
                  h('p', {}, l.level.brief),
                  h('small', {}, [STATES[l.state], maps.find((m) => m.id === l.level.town)?.name.ru, holes.find((x) => x.id === l.level.hole)?.weakness.name.ru, `автор: ${l.author ?? 'имя скрыто'}`, `прошли: ${l.wins}`, when(l.created)].join(' · ')),
                  l.reports ? h('strong', {}, `жалоб: ${l.reports}`) : null,
                ),
                h(
                  'div',
                  { class: 'acts' },
                  h('a', { href: `/#m/${l.slug}`, target: '_blank', rel: 'noopener' }, 'сыграть'),
                  key('в общий список', () => act('judge', { slug: l.slug, state: 'open' })),
                  key('только по ссылке', () => act('judge', { slug: l.slug, state: 'link' })),
                  key('убрать', () => act('judge', { slug: l.slug, state: 'hidden' })),
                  sure('удалить', () => act('removeLevel', { slug: l.slug })),
                ),
              ),
            ),
          )
        : h('p', {}, all ? 'Миссий пока нет.' : 'Проверять нечего.'),
    ];
  },
  players: async () => {
    const { players } = await act<{ players: Player[] }>('players', { find });
    const input = h('input', { type: 'search', value: find, placeholder: 'Часть имени', 'aria-label': 'Часть имени' });
    const form = h('form', { class: 'find' }, input, h('button', { type: 'submit', class: 'key' }, 'Найти'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      find = input.value.trim();
      void run(async () => {});
    });
    const on = (p: Player, what: string, on = true) => () => act('player', { id: p.id, what, on });
    return [
      form,
      h(
        'ul',
        {},
        ...players.map((p) =>
          h(
            'li',
            { class: p.blocked ? 'off' : '' },
            h(
              'div',
              {},
              h('b', {}, p.name),
              h('small', {}, [p.admin && 'это ты', p.blocked && 'заблокирован', p.muted ? 'имя скрыто тобой' : !p.listed && 'скрыл имя сам', `ламп: ${p.lamps}`, `миссий: ${p.levels}`, p.github && 'GitHub', `с ${when(p.created)}`].filter(Boolean).join(' · ')),
            ),
            p.admin
              ? null
              : h(
                  'div',
                  { class: 'acts' },
                  p.listed && !p.blocked ? h('a', { href: `/#p/${p.handle}`, target: '_blank', rel: 'noopener' }, 'страница') : null,
                  key(p.muted ? 'показать имя' : 'скрыть имя', on(p, 'mute', !p.muted)),
                  key('вывести с устройств', on(p, 'signout')),
                  p.blocked ? key('разблокировать', on(p, 'block', false)) : sure('заблокировать', on(p, 'block')),
                  sure('обнулить результаты', on(p, 'reset')),
                  remove(p),
                ),
          ),
        ),
      ),
      players.length ? '' : h('p', {}, 'Никого не нашлось.'),
    ].map((x) => (typeof x === 'string' ? document.createTextNode(x) : x));
  },
  journal: async () => {
    const { journal } = await act<{ journal: Note[] }>('journal');
    return [h('ul', { class: 'journal' }, ...journal.map((n) => h('li', {}, h('time', {}, when(n.at)), h('b', {}, WORDS[n.what] ?? n.what), h('span', {}, [n.detail, n.target].filter(Boolean).join(', ')))))];
  },
};

/** An account is gone for good, so its name has to be typed. */
function remove(p: Player) {
  const b = h('button', { type: 'button', class: 'mini bad' }, 'удалить аккаунт');
  b.addEventListener('click', () => {
    const input = h('input', { type: 'text', placeholder: p.name, 'aria-label': `Напиши ${p.name}, чтобы удалить`, autocomplete: 'off' });
    const form = h('form', { class: 'find' }, input, h('button', { type: 'submit', class: 'mini bad' }, 'удалить навсегда'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value === p.name) void run(() => act('player', { id: p.id, what: 'delete', name: p.name }));
      else input.select();
    });
    b.replaceWith(form);
    input.focus();
  });
  return b;
}

async function show(next: Tab) {
  tab = next;
  let content: Node[];
  try {
    content = await views[next]();
  } catch (e) {
    return fail(e);
  }
  if (tab !== next) return;
  error.textContent = '';
  root.replaceChildren(
    h(
      'header',
      {},
      h('h1', {}, 'Greenjack: админка'),
      h('a', { class: 'mini', href: '/' }, 'в игру'),
      h('button', { type: 'button', class: 'mini', onclick: () => void call('close').then(() => locked(), fail) }, 'закрыть админку'),
    ),
    h('nav', {}, ...(Object.keys(TABS) as Tab[]).map((x) => h('button', { type: 'button', 'aria-current': x === next ? 'page' : undefined, onclick: () => void show(x) }, TABS[x]))),
    h('main', {}, error, ...content),
  );
}

// Perhaps it is still open from before.
act('overview').then(() => show('overview'), (e) => (e.code === 'locked' ? locked() : locked('Сервер не отвечает.')));
