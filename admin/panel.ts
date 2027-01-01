import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import { holes } from '../src/daily/holes';
import { cities } from '../src/cities';
import { STEPS, type Kind, type Step } from '../src/letters';
import { maps, type Level } from '../src/levels';
import { h } from '../src/ui/dom';

interface Player { id: string; name: string; handle: string; created: string; lamps: number; levels: number; github: boolean; admin: boolean; listed: boolean; blocked: boolean; muted: boolean }
interface Made { slug: string; author: string | null; level: Level; state: 'link' | 'asked' | 'open' | 'hidden'; created: string; wins: number; reports: number; likes: number; hard: number | null; picked: string | null }
interface Mail { id: string; at: string; name: string | null; kind: Kind; text: string; contact: string; about: string; device: string; commands: string[]; done: boolean }
type Funnel = Record<string, Partial<Record<Step, number>>>
interface Note { at: string; what: string; target: string; detail: string }
type Tab = 'overview' | 'levels' | 'players' | 'letters' | 'funnel' | 'journal';

const root = document.querySelector('#panel')!;
const TABS: Record<Tab, string> = { overview: 'Сводка', levels: 'Миссии', players: 'Игроки', letters: 'Письма', funnel: 'Где бросают', journal: 'Журнал' };
const STATES = { link: 'только по ссылке', asked: 'ждёт проверки', open: 'в общем списке', hidden: 'убрана' };
const ABOUT: Record<Kind, string> = { stuck: 'Не могу пройти', task: 'Ошибка в задании или подсказке', look: 'Страница работает не так', idea: 'Идея', other: 'Другое' };
const PATH: Record<Step, string> = { open: 'открыли', try: 'начали', hint: 'взяли подсказку', break: 'получили доступ', won: 'прошли' };
const titles = new Map(cities.flatMap((c) => c.missions.map((m, i) => [m.id, `${c.name.ru}, ${c === cities[0] ? i : i + 1}. ${m.title.ru}`] as const)));
const titleOf = (id: string) => titles.get(id) ?? (id === 'level-draft' ? 'черновик в редакторе' : id.startsWith('level-') ? `миссия игрока ${id.slice(6)}` : id.startsWith('day-') || id === 'daily' ? 'смена дня' : id.startsWith('week') ? 'миссия недели' : id || 'без миссии');
/** Fewer say nothing yet. */
const ENOUGH = 5;
const WORDS: Record<string, string> = {
  'panel opened': 'Вход в панель администратора',
  'wrong password': 'Неверный пароль в панели администратора',
  'level open': 'Миссия в общий список',
  'level link': 'Миссия только по ссылке',
  'level hidden': 'Миссия убрана',
  'level deleted': 'Миссия удалена',
  'level week on': 'Миссия недели',
  'level week off': 'Больше не миссия недели',
  'letter deleted': 'Письмо удалено',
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
  if (!r.ok) throw new Failed(data.error ?? 'net');
  return data;
}

const act = <T>(name: string, rest: object = {}) => call<T>('do', { act: name, ...rest });
const when = (s: string) => new Date(s).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const error = h('p', { class: 'error', role: 'alert' });
let tab: Tab = 'overview';
let find = '';
let all = false;
let days = 30;

/** Once closed, the panel is not there for anybody. It is opened from the account in the game. */
const leave = () => location.replace('/');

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
  if (code === 'method') return leave();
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

const isWeek = (l: Made) => l.state === 'open' && !!l.picked && Date.now() - Date.parse(l.picked) < 7 * 86400000;
const choice = <T>(now: T, options: [T, string][], set: (v: T) => void) =>
  h('div', { class: 'choose' }, ...options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(now === v), onclick: () => (set(v), void run(async () => {})) }, text)));

const views: Record<Tab, () => Promise<Node[]>> = {
  overview: async () => {
    const o = await act<Record<string, number>>('overview');
    const names = { players: 'игроков', week: 'новых за неделю', online: 'вошли и не вышли', shifts: 'закрыли смену сегодня', levels: 'миссий игроков', waiting: 'ждут проверки', letters: 'новых писем', blocked: 'заблокировано' };
    return [h('dl', { class: 'numbers' }, ...Object.entries(names).map(([k, name]) => h('div', { class: (k === 'waiting' || k === 'letters') && o[k] ? 'hot' : '' }, h('dt', {}, name), h('dd', {}, String(o[k])))))];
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
                  h('small', {}, [STATES[l.state], maps.find((m) => m.id === l.level.town)?.name.ru, holes.find((x) => x.id === l.level.hole)?.weakness.name.ru, `автор: ${l.author ?? 'имя скрыто'}`, `прошли: ${l.wins}`, `понравилось: ${l.likes}`, l.hard !== null && `сложность: ${l.hard.toFixed(1)} из 3`, when(l.created)].filter(Boolean).join(' · ')),
                  isWeek(l) ? h('strong', { class: 'week' }, `миссия недели с ${when(l.picked!)}, на 7 дней`) : null,
                  l.reports ? h('strong', {}, `жалоб: ${l.reports}`) : null,
                ),
                h(
                  'div',
                  { class: 'acts' },
                  h('a', { href: `/#m/${l.slug}`, target: '_blank', rel: 'noopener' }, 'сыграть'),
                  key('в общий список', () => act('judge', { slug: l.slug, state: 'open' })),
                  key('только по ссылке', () => act('judge', { slug: l.slug, state: 'link' })),
                  key('убрать', () => act('judge', { slug: l.slug, state: 'hidden' })),
                  l.state === 'open' ? key(isWeek(l) ? 'снять с недели' : 'сделать миссией недели', () => act('pick', { slug: l.slug, on: !isWeek(l) })) : null,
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
  letters: async () => {
    const { letters } = await act<{ letters: Mail[] }>('letters');
    if (!letters.length) return [h('p', {}, 'Писем пока нет.')];
    return [
      h(
        'ul',
        { class: 'mail' },
        ...letters.map((l) =>
          h(
            'li',
            { class: l.done ? 'done' : '' },
            h(
              'div',
              {},
              h('b', {}, ABOUT[l.kind] ?? l.kind),
              h('small', {}, [titleOf(l.about), l.name ?? 'гость', when(l.at)].join(' · ')),
              h('p', {}, l.text),
              l.contact ? h('p', {}, h('b', { class: 'reply' }, `Ответить: ${l.contact}`)) : null,
              l.commands.length ? h('details', {}, h('summary', {}, `последние команды: ${l.commands.length}`), h('pre', {}, l.commands.join('\n'))) : null,
              h('small', {}, l.device),
            ),
            h('div', { class: 'acts' }, key(l.done ? 'вернуть в новые' : 'разобрано', () => act('letter', { id: l.id, what: 'done', on: !l.done })), sure('удалить', () => act('letter', { id: l.id, what: 'delete' }))),
          ),
        ),
      ),
    ];
  },
  funnel: async () => {
    const { funnel } = await act<{ funnel: Funnel }>('funnel', { days });
    const rows = [...titles.keys(), 'daily'].filter((id) => funnel[id]).map((id) => ({ id, n: funnel[id] }));
    const left = (n: Funnel[string]) => Math.max(0, (n.try ?? 0) - (n.won ?? 0));
    // The worst three, among those where the share means something.
    const worst = rows
      .filter(({ n }) => (n.try ?? 0) >= ENOUGH && left(n) / n.try! >= 0.4)
      .sort((a, b) => left(b.n) / b.n.try! - left(a.n) / a.n.try!)
      .slice(0, 3)
      .map((r) => r.id);
    return [
      choice(days, [[7, '7 дней'], [30, '30 дней'], [0, 'всё время']], (v) => (days = v)),
      h('p', { class: 'about' }, 'Каждый браузер считается один раз на миссию, имена не хранятся, твои шаги не считаются. «Бросили» — начали, но не прошли.'),
      rows.length
        ? h(
            'div',
            { class: 'wide' },
            h(
              'table',
              {},
              h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Миссия'), ...STEPS.map((s) => h('th', { scope: 'col' }, PATH[s])), h('th', { scope: 'col' }, 'бросили'))),
              h(
                'tbody',
                {},
                ...rows.map(({ id, n }) =>
                  h(
                    'tr',
                    { class: worst.includes(id) ? 'worst' : '' },
                    h('th', { scope: 'row' }, id === 'daily' ? 'Смены дня' : titleOf(id)),
                    ...STEPS.map((s) => h('td', {}, String(n[s] ?? 0))),
                    h('td', {}, n.try ? `${left(n)} (${Math.round((left(n) / n.try) * 100)}%)` : '–'),
                  ),
                ),
              ),
            ),
          )
        : h('p', {}, 'За это время никто ничего не открывал.'),
    ];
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
      h('h1', {}, 'Greenjack: панель администратора'),
      h('button', { type: 'button', class: 'mini', onclick: () => void call('close').then(leave, fail) }, 'Выйти'),
    ),
    h('nav', {}, ...(Object.keys(TABS) as Tab[]).map((x) => h('button', { type: 'button', 'aria-current': x === next ? 'page' : undefined, onclick: () => void show(x) }, TABS[x]))),
    h('main', {}, error, ...content),
  );
}

root.append(error);
void show('overview');
