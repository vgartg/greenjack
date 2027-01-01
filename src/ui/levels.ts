import { ApiError, type Account, type Shelf, type Shown, type Vote } from '../account';
import type { Site } from '../cities/types';
import { HEIGHT, WIDTH } from '../city/map';
import { holes } from '../daily/holes';
import { PLACES } from '../daily/shift';
import { isLevel, LIGHTS, maps, missionOf, readLevel, SIZE, type Complaint, type Level } from '../levels';
import type { Mission, PlaceKind } from '../missions/types';
import { load, store } from '../storage';
import type { Entry } from '../trace';
import { paintAerial } from './aerial';
import { copyButton } from './answer';
import { h } from './dom';
import { t, type Text } from './i18n';
import { addressOf, Page, sureKey } from './page';
import { fill, S } from './strings';

export const SHELF = '#players';
export const EDITOR = '#new';
export const levelHash = (slug: string) => `#m/${slug}`;
export const slugIn = (hash: string) => /^#m\/([a-z0-9]{12})$/.exec(hash)?.[1] ?? null;

const STATES: Record<NonNullable<Shown['state']>, Text> = { link: S.levelLink, asked: S.levelAsked, open: S.levelOpen, hidden: S.levelHidden };
const HARD = [S.easy, S.midway, S.tough];
const holeName = (id: string) => holes.find((x) => x.id === id)?.weakness.name ?? S.hint;

/** Titles and descriptions come from strangers. They are put in as text, like everything else here. */
export const levelRow = (l: Shown, ...keys: (Node | null | false)[]) =>
  h(
    'li',
    {},
    h(
      'div',
      {},
      h('a', { href: levelHash(l.slug) }, l.level.title),
      h('p', {}, l.level.brief),
      h(
        'small',
        {},
        ...[t(maps.find((m) => m.id === l.level.town)?.name ?? S.levels), l.author && fill(t(S.levelBy), { name: l.author }), fill(t(S.levelWins), { n: l.wins }), !!l.likes && fill(t(S.likes), { n: l.likes }), l.hard != null && t(HARD[Math.round(l.hard) - 1]), l.won && t(S.levelWon), l.state && t(STATES[l.state])].filter(Boolean).join(' · '),
      ),
    ),
    keys.length ? h('div', { class: 'level-keys' }, ...keys) : null,
  );

/** The list, and one's own missions. */
export class LevelsPage extends Page {
  private shelf: Shelf | null = null;
  private failed = false;
  private state = '';
  private order: 'new' | 'liked' | 'left' = 'new';

  constructor(private account: Account) {
    super();
  }

  match = (hash: string) => hash === SHELF && this.account.state !== 'none';

  enter() {
    void this.load();
    this.draw();
  }

  refresh() {
    // Signed in or out: another list.
    if (this.state !== this.account.state + this.account.name) void this.load();
    this.draw();
  }

  private async load() {
    this.state = this.account.state + this.account.name;
    try {
      this.shelf = await this.account.shelf();
      this.failed = false;
    } catch {
      this.failed = true;
    }
    this.draw();
  }

  private draw() {
    const { shelf } = this;
    const error = h('p', { class: 'error', role: 'alert' });
    const act = (run: () => Promise<unknown>) => () =>
      void run().then(
        () => this.load(),
        () => (error.textContent = t(S.errOffline)),
      );
    const key = (label: string, run: () => Promise<unknown>) => h('button', { type: 'button', class: 'mini', onclick: act(run) }, label);
    const { account } = this;
    const part = (title: string, list: Shown[], keys: (l: Shown) => (Node | null | false)[]) => h('section', {}, h('h3', {}, title), h('ul', { class: 'levels' }, ...list.map((l) => levelRow(l, ...keys(l)))));
    this.fill(
      t(S.levels),
      h('p', { class: 'note' }, t(S.levelsAbout)),
      h('a', { class: 'key', href: EDITOR }, t(S.levelsMake)),
      error,
      !shelf && h('p', { class: 'note' }, t(this.failed ? S.errOffline : S.moment)),
      !!shelf?.mine.length &&
        part(t(S.levelsMine), shelf.mine, (l) => [
          copyButton(() => addressOf(levelHash(l.slug)), t(S.copyLink), t(S.copied)),
          l.state !== 'hidden' && key(t(l.state === 'link' ? S.levelAsk : S.levelUnask), () => account.askOpen(l.slug, l.state === 'link')),
          sureKey(t(S.levelDelete), t(S.levelSure), act(() => account.removeLevel(l.slug))),
        ]),
      ...(shelf ? this.open(shelf.open) : []),
    );
  }

  private open(all: Shown[]) {
    if (!all.length) return [h('p', {}, t(S.levelsNone))];
    const week = all.find((l) => l.week);
    const orders = { new: S.sortNew, liked: S.sortLiked, ...(this.account.state === 'in' && { left: S.sortLeft }) };
    if (!(this.order in orders)) this.order = 'new';
    const list = all.filter((l) => this.order !== 'left' || (!l.won && !l.mine)).sort((a, b) => (this.order === 'liked' && b.likes - a.likes) || b.created.localeCompare(a.created));
    return [
      !!week && h('section', { class: 'week' }, h('h3', {}, t(S.levelWeek)), h('ul', { class: 'levels' }, levelRow(week))),
      h(
        'section',
        {},
        h('h3', {}, t(S.levels)),
        h('div', { class: 'sorts', role: 'group', 'aria-label': t(S.sortBy) }, ...Object.entries(orders).map(([id, name]) => h('button', { type: 'button', 'data-key': `sort-${id}`, 'aria-pressed': String(this.order === id), onclick: () => ((this.order = id as 'new'), this.draw()) }, t(name)))),
        list.length ? h('ul', { class: 'levels' }, ...list.map((l) => levelRow(l))) : h('p', {}, t(S.sortNone)),
      ),
    ];
  }
}

/** Who has made this one, and a way to complain. Stands above the task. */
export function levelBanner(l: Shown, account: Account): HTMLElement {
  const why = { rude: S.reportRude, ad: S.reportAd, person: S.reportPerson, broken: S.reportBroken, other: S.reportOther };
  const line = h('span', {});
  const ask = h('button', { type: 'button', class: 'mini' }, t(S.report));
  ask.addEventListener('click', () => {
    if (account.state !== 'in') return ask.replaceWith(h('small', {}, t(S.reportGuest)));
    ask.replaceWith(
      h(
        'span',
        { class: 'reasons' },
        `${t(S.reportWhat)} `,
        ...Object.entries(why).map(([id, text]) =>
          h('button', { type: 'button', class: 'mini', onclick: () => void account.complain(l.slug, id).then(() => line.replaceChildren(t(S.reportSent)), () => line.replaceChildren(t(S.errOffline))) }, t(text)),
        ),
      ),
    );
  });
  line.append(ask);
  return h('div', { class: 'timer by-player' }, h('span', {}, fill(t(S.levelBanner), { name: l.author ?? t(S.levelSomebody) })), l.mine ? null : line, l.vote ? levelVotes(l, account) : null);
}

/** For whoever has got through. There is no key for "bad": the author would only be hurt by it, and a real fault goes into a letter. */
export function levelVotes(l: Shown, account: Account): HTMLElement {
  const box = h('div', { class: 'votes' });
  const draw = () => {
    const now = l.vote!;
    const set = (vote: Vote, key: string) => async () => {
      try {
        Object.assign(l, await account.vote(l.slug, vote));
        draw();
        box.querySelector<HTMLElement>(`[data-key=${key}]`)?.focus({ preventScroll: true });
      } catch {
        box.append(h('small', { role: 'alert' }, t(S.errOffline)));
      }
    };
    box.replaceChildren(
      h('button', { type: 'button', class: 'like', 'data-key': 'like', 'aria-pressed': String(now.liked), onclick: set({ ...now, liked: !now.liked }, 'like') }, t(S.likeIt)),
      h('span', { role: 'group', 'aria-label': t(S.howHard) }, `${t(S.howHard)} `, ...HARD.map((name, i) => h('button', { type: 'button', class: 'mini', 'data-key': `hard-${i}`, 'aria-pressed': String(now.hard === i + 1), onclick: set({ ...now, hard: now.hard === i + 1 ? null : i + 1 }, `hard-${i}`) }, t(name)))),
    );
  };
  draw();
  return box;
}

const FRESH = (): Level => ({ title: '', brief: '', town: maps[0].id, light: 'day', route: [], from: 'warehouse', to: 'market', hole: holes[0].id, dice: Math.floor(Math.random() * (SIZE.dice + 1)), traffic: 1 + Math.floor(Math.random() * SIZE.dice), patrols: [] });

const COMPLAINTS: Record<Complaint['about'], Text> = { title: S.edTitleBad, brief: S.edBriefBad, town: S.edFormBad, route: S.edRouteBad, places: S.edPlacesBad, hole: S.edFormBad, patrols: S.edPatrolsBad, form: S.edFormBad };
const WHY: Record<string, Text> = { chars: S.edChars, link: S.edLinkBad, contact: S.edContact, rude: S.edRude };

/** What the server or the check here has said, in words. */
function wordsFor(c: Complaint): string {
  return t((c.why && WHY[c.why]) || COMPLAINTS[c.about] || S.edFormBad);
}

const pictures = new Map<string, HTMLCanvasElement>();

function picture(site: Site, light: Level['light']): HTMLCanvasElement {
  const key = `${site.id} ${light}`;
  let c = pictures.get(key);
  if (!c) {
    const unit = 20;
    c = h('canvas', { width: WIDTH * unit, height: HEIGHT * unit, 'aria-hidden': 'true' });
    const g = c.getContext('2d')!;
    g.scale(unit, unit);
    paintAerial(g, { ...site, look: { ...site.look, light } });
    pictures.set(key, c);
  }
  return c;
}

/** A mission is put together from parts of the game. Nothing typed here is ever run. */
export class EditorPage extends Page {
  level: Level;
  /** The run of the author through this very mission. */
  private passed: { of: string; trace: Entry[] } | null = null;
  private done: Shown | null = null;
  private error = '';
  private about: Complaint['about'] | '' = '';

  constructor(
    private account: Account,
    private onTry: (m: Mission) => void,
    private onSignIn: () => void,
  ) {
    super();
    this.level = this.read();
  }

  match = (hash: string) => hash === EDITOR;

  private read(): Level {
    const fresh = FRESH();
    try {
      const raw = JSON.parse(load('draft') ?? 'null') as Partial<Level> | null;
      if (!raw) return fresh;
      // A draft may be half done: what fits is kept.
      const town = maps.find((m) => m.id === raw.town);
      const whole = { ...fresh, ...raw, town: town?.id ?? fresh.town };
      const fine = readLevel({ ...whole, title: 'draft', brief: 'a draft of a mission' });
      return isLevel(fine) ? { ...fine, title: String(whole.title), brief: String(whole.brief) } : { ...fresh, title: String(whole.title), brief: String(whole.brief) };
    } catch {
      return fresh;
    }
  }

  enter() {
    this.done = null;
    this.draw();
  }

  refresh() {
    this.keepText();
    this.draw();
  }

  private set(change: Partial<Level>) {
    this.level = { ...this.level, ...change };
    this.error = '';
    this.about = '';
    store('draft', JSON.stringify(this.level));
    this.draw();
  }

  /** Typing does not draw the page again. */
  private keepText() {
    for (const name of ['title', 'brief'] as const) {
      const input = this.el.querySelector<HTMLInputElement>(`[name=${name}]`);
      if (input) this.level[name] = input.value;
    }
    store('draft', JSON.stringify(this.level));
  }

  /** The author has brought the car home. */
  finish(trace: Entry[]) {
    const level = readLevel(this.level);
    if (isLevel(level)) this.passed = { of: JSON.stringify(level), trace: structuredClone(trace) };
  }

  private check(): Level | null {
    this.keepText();
    const level = readLevel(this.level);
    if (isLevel(level)) return level;
    this.say(level);
    return null;
  }

  private say(c: Complaint) {
    this.error = wordsFor(c);
    this.about = c.about;
    this.draw();
    this.el.querySelector('.ed-error')?.scrollIntoView({ block: 'center' });
  }

  private tryOut() {
    const level = this.check();
    if (level) this.onTry(missionOf(level, 'draft'));
  }

  private async publish(button: HTMLButtonElement) {
    const level = this.check();
    if (!level || !this.passed) return;
    button.disabled = true;
    try {
      this.done = await this.account.publish(level, this.passed.trace);
      this.passed = null;
      this.level = FRESH();
      store('draft', '');
      this.error = '';
      this.draw();
      scrollTo(0, 0);
      this.el.querySelector<HTMLElement>('.quiz.done a')?.focus({ preventScroll: true });
    } catch (e) {
      const { code, wait } = e instanceof ApiError ? e : new ApiError('server');
      const [, about, why] = /^level-(\w+)(?:-(\w+))?$/.exec(code) ?? [];
      if (about) return this.say({ about: about as Complaint['about'], why: why as Complaint['why'] });
      const known: Record<string, Text> = { trace: S.edTrace, copied: S.edTrace, many: S.edMany, wait: S.errWait, consent: S.asksNote, session: S.errSession };
      this.error = fill(t(known[code] ?? S.errOffline), { n: Math.ceil(wait / 60) });
      this.draw();
    }
  }

  private draw() {
    const { level, account } = this;
    const site = maps.find((m) => m.id === level.town)!;
    const ready = !!this.passed && this.passed.of === JSON.stringify(readLevel(this.level));
    const bad = (about: Complaint['about']) => (this.about === about ? h('p', { class: 'error ed-error', role: 'alert' }, this.error) : null);
    const choose = (name: string, label: string, value: string, options: [string, string][], on: (v: string) => void) => {
      const select = h('select', { name, 'data-key': name, onchange: () => (this.keepText(), on(select.value)) }, ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));
      // `value` of an option is a property in h(), the attribute comes from here.
      [...select.options].forEach((o, i) => (o.value = options[i][0]));
      select.value = value;
      return h('label', { class: 'ed-field' }, h('span', {}, label), select);
    };
    const places = PLACES.map(([k, name]): [string, string] => [k, t(name)]);
    this.fill(
      t(S.editor),
      this.done
        ? h(
            'div',
            { class: 'quiz done' },
            h('p', { class: 'quiz-tag' }, t(S.edReady)),
            h('p', {}, h('a', { href: levelHash(this.done.slug) }, addressOf(levelHash(this.done.slug))), ' ', copyButton(() => addressOf(levelHash(this.done!.slug)), t(S.copyLink), t(S.copied))),
            h('p', {}, h('a', { href: SHELF }, t(S.levels))),
          )
        : null,
      h('p', { class: 'note' }, t(S.editorHow)),
      h(
        'div',
        { class: 'ed-row' },
        choose('town', t(S.edTown), level.town, maps.map((m) => [m.id, t(m.name)]), (town) => this.set({ town, route: [], patrols: [] })),
        choose('light', t(S.edLight), level.light, LIGHTS.map((l) => [l, t({ day: S.edDay, dusk: S.edDusk, night: S.edNight }[l])]), (light) => this.set({ light: light as Level['light'] })),
      ),
      h('h3', {}, t(S.edRoute)),
      this.map(site),
      bad('route'),
      h(
        'div',
        { class: 'ed-row' },
        choose('from', t(S.edFrom), level.from, places, (from) => this.set({ from: from as PlaceKind })),
        choose('to', t(S.edTo), level.to, places, (to) => this.set({ to: to as PlaceKind })),
      ),
      bad('places'),
      h(
        'div',
        { class: 'ed-row' },
        choose('hole', t(S.edHole), level.hole, holes.map((x) => [x.id, t(holeName(x.id))]), (hole) => this.set({ hole })),
        h('button', { type: 'button', class: 'mini', 'data-key': 'dice', onclick: () => (this.keepText(), this.set({ dice: Math.floor(Math.random() * (SIZE.dice + 1)) })) }, `${t(S.edDice)} (${level.dice})`),
        h('button', { type: 'button', class: 'mini', 'data-key': 'traffic', onclick: () => (this.keepText(), this.set({ traffic: 1 + Math.floor(Math.random() * SIZE.dice) })) }, `${t(S.edTraffic)} (${level.traffic})`),
      ),
      this.patrols(site),
      bad('patrols'),
      h('label', { class: 'ed-field wide' }, h('span', {}, t(S.edTitle)), h('input', { name: 'title', 'data-key': 'title', type: 'text', maxlength: String(SIZE.title[1]), value: level.title, autocomplete: 'off', oninput: () => this.keepText() })),
      bad('title'),
      h('label', { class: 'ed-field wide' }, h('span', {}, t(S.edBrief)), h('textarea', { name: 'brief', 'data-key': 'brief', rows: '3', maxlength: String(SIZE.brief[1]), value: level.brief, oninput: () => this.keepText() })),
      h('small', { class: 'note' }, t(S.edTextNote)),
      bad('brief'),
      !!this.error && (!this.about || ['form', 'hole', 'town'].includes(this.about)) && h('p', { class: 'error ed-error', role: 'alert' }, this.error),
      ready && h('p', { class: 'goal' }, t(S.edPassed)),
      h(
        'div',
        { class: 'buttons' },
        h('button', { type: 'button', class: ready ? 'key' : 'key main', 'data-key': 'try', onclick: () => this.tryOut() }, t(S.edTry)),
        ready && (account.state === 'in' ? this.publishKey() : account.state === 'guest' ? h('button', { type: 'button', class: 'key main', onclick: this.onSignIn }, t(S.signIn)) : null),
        ready && account.state !== 'in' && h('p', { class: 'note' }, t(S.edGuest)),
      ),
    );
  }

  private publishKey() {
    const b = h('button', { type: 'button', class: 'key main', 'data-key': 'publish', onclick: () => void this.publish(b) }, t(S.edPublish));
    return b;
  }

  /** The map with a key on every junction that may come next. */
  private map(site: Site) {
    const { route } = this.level;
    const { nodes, gates, lanesFrom } = site.map;
    const last = route.at(-1);
    const over = route.length > 1 && !!last && nodes.get(last)!.gate;
    const next = !last ? gates.map((g) => g.id) : over || route.length >= SIZE.route[1] ? [] : lanesFrom.get(last)!.map((l) => l.to).filter((id) => !route.includes(id));
    const lines = h('canvas', { width: WIDTH * 20, height: HEIGHT * 20, 'aria-hidden': 'true' });
    const g = lines.getContext('2d')!;
    g.scale(20, 20);
    g.lineJoin = g.lineCap = 'round';
    for (const [width, colour] of [[1.3, '#26302c'], [0.8, '#ff7a1a']] as const) {
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.beginPath();
      route.forEach((id) => g.lineTo(nodes.get(id)!.x, nodes.get(id)!.y));
      g.stroke();
    }
    const box = h('div', { class: 'ed-map' }, picture(site, this.level.light), lines);
    for (const [i, id] of [...route, ...next].entries()) {
      const { x, y } = nodes.get(id)!;
      const on = i < route.length;
      const dot = on
        ? h('i', { class: 'dot on' }, i === 0 ? 'A' : over && i === route.length - 1 ? 'B' : '')
        : h('button', { type: 'button', class: 'dot', 'aria-label': id, title: id, onclick: () => (this.keepText(), this.set({ route: [...route, id] }), this.el.querySelector<HTMLElement>('.ed-map button')?.focus({ preventScroll: true })) });
      // Entrances lie on the very edge.
      dot.style.left = `${Math.min(98, Math.max(2, (x / WIDTH) * 100))}%`;
      dot.style.top = `${Math.min(97, Math.max(3, (y / HEIGHT) * 100))}%`;
      box.append(dot);
    }
    const text = !last ? t(S.edRouteStart) : over ? (route.length < SIZE.route[0] ? fill(t(S.edRouteShort), { n: SIZE.route[0] }) : fill(t(S.edRouteDone), { n: route.length - 1 })) : fill(t(S.edRouteOn), { n: route.length - 1 });
    return h(
      'div',
      {},
      h('div', { class: 'ed-scroll' }, box),
      h(
        'p',
        { class: 'note' },
        `${text} `,
        !!last && h('button', { type: 'button', class: 'mini', 'data-key': 'undo', onclick: () => (this.keepText(), this.set({ route: route.slice(0, -1) })) }, t(S.edUndo)),
        ' ',
        !!last && h('button', { type: 'button', class: 'mini', 'data-key': 'clear', onclick: () => (this.keepText(), this.set({ route: [] })) }, t(S.edClear)),
      ),
    );
  }

  private patrols(site: Site) {
    const { patrols, route } = this.level;
    const free = site.map.gates.map((g) => g.id).filter((id) => id !== route[0]);
    const put = (i: number, change: Partial<Level['patrols'][number]>) => {
      this.keepText();
      this.set({ patrols: patrols.map((p, k) => (k === i ? { ...p, ...change } : p)) });
    };
    return h(
      'fieldset',
      { class: 'ed-patrols' },
      h('legend', {}, t(S.edPatrols)),
      ...patrols.map((p, i) => {
        const gate = h('select', { 'data-key': `gate-${i}`, 'aria-label': t(S.edPatrolFrom), onchange: () => put(i, { gate: gate.value }) }, ...free.map((id) => h('option', {}, id)));
        gate.value = p.gate;
        const after = h('input', { type: 'number', 'data-key': `after-${i}`, 'aria-label': t(S.edPatrolAfter), min: String(SIZE.after[0]), max: String(SIZE.after[1]), value: String(p.after), onchange: () => put(i, { after: Math.round(Math.min(SIZE.after[1], Math.max(SIZE.after[0], Number(after.value) || SIZE.after[0]))) }) });
        return h('p', {}, `${t(S.edPatrolFrom)} `, gate, ` ${t(S.edPatrolAfter)} `, after, ' ', h('button', { type: 'button', class: 'drop', 'aria-label': t(S.remove), onclick: () => (this.keepText(), this.set({ patrols: patrols.filter((_, k) => k !== i) })) }, '×'));
      }),
      patrols.length < SIZE.patrols &&
        h('button', { type: 'button', class: 'mini', 'data-key': 'patrol', onclick: () => (this.keepText(), this.set({ patrols: [...patrols, { gate: free.find((id) => !patrols.some((p) => p.gate === id))!, after: 8 }] })) }, t(S.edPatrolAdd)),
    );
  }
}

