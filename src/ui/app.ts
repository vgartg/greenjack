import { Account } from '../account';
import { Desk } from '../cases/desk';
import { spend } from '../cases/night';
import { Replay } from '../cases/replay';
import { cities, isOpen, missions, siteOf } from '../cities';
import { daily } from '../daily';
import { dateOf, dayOfMonth, today } from '../daily/days';
import { type Tool } from '../city/gear';
import { WIDTH } from '../city/map';
import { Traffic } from '../city/traffic';
import { COUNTDOWN, type Run } from '../city/world';
import { Game } from '../game';
import type { Mission } from '../missions/types';
import { answered, finished, opened } from '../marks';
import { Progress } from '../progress';
import { copyFrom } from './answer';
import { Board } from './board';
import { Console } from './console';
import type { Hit } from './devices';
import { h, refs, type Uses } from './dom';
import { fixView } from './fix';
import { GearBar } from './gearbar';
import { getLang, setLang, t } from './i18n';
import { lampList, lampRow } from './lamps';
import { Logs } from './logs';
import { patchView } from './patch';
import { countLamps, lampsOf, lampWords, numberOf, Region, townOf } from './region';
import { RatingView } from './rating';
import { RequestForm } from './request';
import { SignDialog } from './sign';
import { splitter } from './splitter';
import { fill, S } from './strings';
import { Strip } from './strip';
import { timeOf } from './table';
import { isLight, paintBar, switchTheme } from './theme';
import { taskView } from './task';

type Tab = 'task' | 'console' | 'request' | 'fix' | 'logs' | 'patch';
const TABS: Tab[] = ['task', 'console', 'request', 'fix'];
const CASE_TABS: Tab[] = ['task', 'logs', 'patch'];

const STEP = 1 / 30;
const CELLS = 20;

const AIMED: Tool[] = ['light', 'radio', 'truck'];
const GOT = {
  light: S.gotAccess,
  sign: S.gotSign,
  radio: S.gotRadio,
  bridge: S.gotBridge,
  power: S.gotPower,
  truck: S.gotTruck,
  garage: S.gotGarage,
} as const;

export class App {
  private progress = new Progress();
  private mission: Mission = missions[0];
  private game!: Game;
  private tab: Tab = 'task';
  private tried: number[] = [];
  /** A second go for the third lamp: hints opened in it, one bit each, per way. */
  private byHeart: { seen: Record<string, number>; done: boolean } | null = null;
  private order: number[] = [];
  private slow = false;
  private clock = 0;
  private last = 0;
  private shown = '';

  /** Cases opened since the page was loaded keep their state. */
  private desks = new Map<string, Desk>();
  private replay: Replay | null = null;
  private logs = new Logs(
    (n) => this.onFound(n),
    () => this.show('patch'),
  );

  private board: Board;
  private strip = new Strip((hit) => this.pick(hit));
  private gear = new GearBar((tool, id) => this.pick({ tool, id, axis: 'NS' }));
  private scroll = h('div', { class: 'scroll' });
  /** Said once, after the mission that opened a new city. */
  private news = '';
  private console = new Console((req) => {
    this.request.load(req);
    this.show('request');
  });
  private request = new RequestForm((line) => {
    this.show('console');
    this.console.suggest(line);
  });
  private account = new Account(
    this.progress,
    () => this.onAccount(),
    (result) => this.sign.tell(result),
  );
  private sign = new SignDialog(this.account, this.progress);
  private region = new Region(
    this.progress,
    (m) => this.open(m),
    this.account,
    () => this.sign.show(),
  );
  private rating = new RatingView(this.account, () => this.sign.show());
  private main!: HTMLElement;
  /** Ticks above the task while a shift of the day is open. */
  private timer = h('p', { class: 'timer' });

  private head = h('header', {});
  private tabs = h('div', { class: 'tabs', role: 'tablist' });
  private pane = h('div', { class: 'pane', role: 'tabpanel', id: 'pane', tabindex: '-1' });
  private verdict = h('div', { class: 'verdict', role: 'status' });
  private launch = h('button', { type: 'button', class: 'launch', onclick: () => (this.desk ? this.night() : this.start()) });
  private pace = h('button', { type: 'button', class: 'pace', onclick: () => this.togglePace() });
  private status = h('p', { class: 'status' });
  private gauge = h('div', { class: 'gauge', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  private mood = h('span', {});

  constructor(root: HTMLElement) {
    this.board = new Board((hit) => this.pick(hit), t(S.board));
    this.scroll.append(this.board.el);
    for (let i = 0; i < CELLS; i++) this.gauge.append(h('i', {}));
    this.main = h(
      'main',
      {},
      h(
        'section',
        { class: 'panel' },
        h('div', { class: 'frame' }, this.scroll),
        // The verdict takes the place of the keys, never of the map: the car is still driving up to its door.
        h(
          'div',
          { class: 'under' },
          h(
            'div',
            { class: 'keys' },
            this.strip.el,
            this.gear.el,
            h(
              'div',
              { class: 'controls' },
              this.launch,
              this.status,
              h('div', { class: 'attention' }, this.mood, this.gauge),
              this.pace,
            ),
          ),
          this.verdict,
        ),
      ),
      splitter(),
      h('section', { class: 'desk' }, this.tabs, this.pane),
    );
    root.append(this.head, this.main, this.rating.page);
    addEventListener('hashchange', () => this.route());
    this.open(this.unsolved() ?? missions[0]);
    this.route(true);
    paintBar();
    this.watchRefs(root);
    document.fonts.addEventListener('loadingdone', () => this.board.paintBase());
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
    if (import.meta.env.DEV) Object.assign(window, { app: this });
  }

  /** The rating is a page of its own, so the browser's Back leads out of it. */
  private route(first = false) {
    const away = this.rating.open && this.account.state !== 'none';
    const was = this.main.hidden;
    this.main.hidden = away;
    this.rating.page.hidden = !away;
    if (away === was && !first) return;
    this.renderHead();
    if (away) {
      this.rating.close();
      void this.account.loadRating();
      this.rating.fillPage();
      scrollTo(0, 0);
      if (!first) this.rating.page.querySelector('h2')!.focus();
    } else if (!first) {
      this.rating.left();
      this.head.querySelector<HTMLElement>('.top-key')?.focus();
    }
  }

  private get city() {
    return townOf(this.mission);
  }

  /** The first mission still to be driven among the open cities. */
  private unsolved(): Mission | undefined {
    return cities
      .filter((c) => isOpen(c, this.progress.solved))
      .flatMap((c) => c.missions)
      .find((m) => !this.progress.solved(m.id));
  }

  private wasIn = false;

  private onAccount() {
    // Signed in with a shift of the day already open: the clock starts now.
    const isIn = this.account.state === 'in';
    if (isIn && !this.wasIn) this.startShift();
    this.wasIn = isIn;
    this.renderHead();
    if (this.sign.open) this.sign.refresh();
    if (this.region.open) this.region.refresh();
    this.rating.refresh();
    // Marks from another device change the hints and the fix, but the console stays as it is.
    if (this.tab === 'task' || this.tab === 'fix') this.show(this.tab);
  }

  /** Names in any text point at their place on the map. */
  private watchRefs(root: HTMLElement) {
    const mark = (e: Event) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ref]') : null;
      this.board.mark = el?.dataset.ref ?? '';
    };
    for (const type of ['pointerover', 'pointerdown', 'focusin']) root.addEventListener(type, mark);
    root.addEventListener('pointerleave', () => (this.board.mark = ''));
    root.addEventListener('focusout', () => (this.board.mark = ''));
  }

  private uses(): Uses {
    return {
      ...(this.desk && {
        filter: (code: string) => {
          this.show('logs');
          this.logs.look(code);
        },
      }),
      run: (code) => {
        this.show('console');
        this.console.suggest(code);
      },
      copy: (text, el) => void copyFrom(el, text),
      titles: { run: t(this.desk ? S.filterThis : S.runThis), copy: t(S.copyThis) },
    };
  }

  private open(mission: Mission, byHeart = false) {
    this.mission = mission;
    this.byHeart = byHeart ? { seen: {}, done: false } : null;
    this.tried = [];
    this.order = (mission.fix?.options ?? []).map((_, i) => i);
    if (byHeart) this.order.sort(() => Math.random() - 0.5);
    this.news = '';
    this.game = new Game(mission, siteOf(mission), {
      access: (tool, id) => {
        // After the answer to the command that did it.
        queueMicrotask(() => this.console.print(fill(t(GOT[tool]), { id }), 'good'));
        if (this.game.map.nodes.has(id)) this.board.ping(id);
        if (AIMED.includes(tool)) this.gear.aim = tool as 'light';
        this.hideVerdict();
      },
      own: (id) => {
        queueMicrotask(() => this.console.print(fill(t(S.gotOwn), { id }), 'good'));
        this.board.ping(id);
        this.hideVerdict();
      },
      runEnd: (run) => this.finish(run),
      replay: (what, answer) => this.console.print(`${what}: ${answer}`, 'echo'),
    });
    this.board.show(this.game, siteOf(mission));
    this.replay = null;
    if (mission.case) this.openCase(byHeart);
    this.strip.show(this.game);
    this.gear.show(this.game);
    this.follow(true);
    const urls = this.urls();
    this.console.start(this.game, urls);
    this.request.start(this.game, urls[0] ?? '');
    this.hideVerdict();
    this.renderHead();
    this.show('task');
    this.startShift();
  }

  /** Is this the shift that counts? */
  private get counts() {
    return this.mission.day === today();
  }

  private startShift() {
    const { mission } = this;
    if (this.counts && this.account.state === 'in' && !this.progress.solved(mission.id)) void this.account.startShift(() => this.mission === mission);
    else if (this.counts && !this.account.table) this.account.loadTable();
  }

  private renderTimer() {
    const { account, mission } = this;
    if (!mission.day) return;
    const { table, running } = account;
    const me = table?.day === today() ? table.me : null;
    const hints = this.progress.get(mission.id).hints;
    const text =
      account.state === 'none'
        ? ''
        : !this.counts
          ? t(S.clockPast)
          : account.state !== 'in'
            ? t(S.clockGuest)
            : running !== null
              ? fill(t(S.clockRuns), { time: timeOf(running) }) + (hints ? `, ${fill(t(S.clockHints), { time: timeOf(running + hints * 300) })}` : '')
              : me?.seconds != null
                ? fill(t(S.clockDone), { time: timeOf(me.seconds), place: me.place ?? '', all: table!.total })
                : this.progress.solved(mission.id)
                  ? ''
                  : t(S.clockLost);
    if (this.timer.textContent === text) return;
    this.timer.textContent = text;
    this.timer.hidden = !text;
  }

  /** The case on the desk, if this is one. */
  private get desk(): Desk | null {
    return this.mission.case ? (this.desks.get(this.mission.id) ?? null) : null;
  }

  private get ids() {
    return this.game.map.junctions.map((j) => j.id);
  }

  private openCase(afresh: boolean) {
    const { mission } = this;
    if (afresh || !this.desk) this.desks.set(mission.id, new Desk(mission, this.ids, !afresh && this.progress.solved(mission.id)));
    const desk = this.desk!;
    desk.found.forEach((_, i) => this.game.note({ sent: `found ${i + 1}`, got: '' }));
    if (desk.night?.quiet) this.game.note({ sent: 'quiet', got: '' });
    this.logs.show(desk);
  }

  /** The player has pointed at the right line. */
  private onFound(n: number) {
    this.game.note({ sent: `found ${n}`, got: '' });
    if (this.desk!.question) return;
    this.progress.update(this.mission.id, { solved: true });
    this.hideVerdict();
    this.shown = '';
    this.renderHead();
  }

  /** The attacker tries again: what gets through is worked out first and then driven. */
  private night() {
    const desk = this.desk!;
    const { world } = this.game;
    if (world.running) return world.skip();
    const traced = !desk.question;
    const night = spend(this.mission, this.ids, traced ? desk.patch : {});
    desk.night = null;
    this.hideVerdict();
    this.follow(true);
    this.scroll.scrollIntoView({ block: 'nearest' });
    this.replay = new Replay(this.game, night.raid);
    if (this.tab === 'patch') this.show('patch');
    this.game.world.onRunEnd = (run) => {
      this.replay = null;
      if (!traced) return this.say(t(S.wasTitle), t(S.wasText), this.key(S.toLogs, () => this.show('logs')));
      desk.night = night;
      // A night without a patch proves nothing and costs nothing.
      if (Object.values(desk.patch).some(Boolean)) this.judge(night.quiet);
      if (this.tab !== 'logs') this.show(this.tab);
      const title = night.quiet ? S.nightQuiet : night.raid ? S.nightIn : night.waves.some((w) => w.through) ? S.nightHole : S.nightGuest;
      const wave = night.waves.find((w) => w.through);
      const guest = night.guests.find((g) => !g.ok);
      const text = night.quiet
        ? fill(t(S.nightQuietText), { id: run.at, n: night.waves.length })
        : wave
          ? fill(t(S.nightInText), { name: t(wave.name) })
          : `${t(guest!.name)}: ${t(guest!.broken)}.`;
      this.say(
        t(title),
        text,
        night.quiet ? this.key(S.nextCase, () => this.next()) : this.key(S.seeWhy, () => this.show('patch')),
        night.quiet ? lampList(this.mission, this.progress.get(this.mission.id)) : undefined,
      );
      this.verdict.classList.toggle('good', night.quiet);
    };
  }

  /** What the night is worth: the first patch decides about the lamp. */
  private judge(quiet: boolean) {
    const { mission, byHeart } = this;
    const desk = this.desk!;
    const mark = this.progress.get(mission.id);
    const change = answered(mark, quiet, !desk.nights++, !!byHeart);
    if (quiet) {
      change.alone = mark.alone || (byHeart ? !Object.keys(byHeart.seen).length : !mark.hints);
      this.game.note({ sent: 'quiet', got: '' });
    }
    this.progress.update(mission.id, { solved: true, ...change });
    this.renderHead();
  }

  private key(text: (typeof S)[keyof typeof S], act: () => void) {
    return h('button', { type: 'button', class: 'key', onclick: act }, t(text));
  }

  private urls(): string[] {
    return this.mission.known.flatMap((k) => k.en.match(/http:\/\/[^}\s"']+/g) ?? []);
  }

  /** Everything in the header that belongs to the city on the board. */
  private cityKeys() {
    return [
      h(
        'button',
        { type: 'button', class: 'town', title: t(S.toRegion), onclick: () => this.region.show(this.mission) },
        h('b', {}, t(this.city.name)),
        h('span', {}, `${countLamps(this.progress, this.city.missions)}/${this.city.missions.length * 3}`),
        h('span', { class: 'spoken' }, t(S.toRegion)),
      ),
      this.leaf(),
      h(
        'nav',
        { 'aria-label': t(S.mission) },
        ...this.city.missions.map((m, i) => {
          const on = lampsOf(this.progress, m);
          const n = numberOf(this.city, i);
          const label = `${t(S.mission)} ${n}: ${t(m.title)}, ${lampWords(on, m)}`;
          return h(
            'button',
            {
              type: 'button',
              class: 'pick',
              'aria-label': label,
              title: label,
              'aria-current': m === this.mission ? 'true' : undefined,
              onclick: () => this.open(m),
            },
            lampRow(on),
            String(n),
          );
        }),
      ),
      ...(this.account.state === 'none'
        ? []
        : [h('button', { type: 'button', class: 'me top-key', title: t(S.rating), onclick: () => this.rating.show() }, t(S.ratingKey))]),
    ];
  }

  private renderHead() {
    const active = document.activeElement;
    const refocus = !this.head.contains(active)
      ? ''
      : active!.closest('.lang')
        ? '[aria-pressed=true]'
        : active!.closest('.theme')
          ? '.theme'
        : active!.closest('.town')
          ? '.town'
          : active!.closest('.leaf')
            ? '.leaf'
          : active!.closest('.top-key')
            ? '.top-key'
          : active!.closest('.me')
            ? '.me'
            : '[aria-current]';
    document.documentElement.lang = getLang();
    document.title = t(S.title);
    this.board.el.setAttribute('aria-label', t(S.board));
    this.pace.textContent = '½×';
    this.pace.title = t(S.slow);
    this.pace.setAttribute('aria-label', t(S.slow));
    this.pace.setAttribute('aria-pressed', String(this.slow));
    this.gauge.setAttribute('aria-label', t(S.attention));
    this.head.replaceChildren(
      h('div', { class: 'name' }, h('h1', {}, t(S.title)), h('p', {}, t(S.subtitle))),
      ...(this.main.hidden ? [] : this.cityKeys()),
      ...(this.account.state === 'none' ? [] : [this.accountKey()]),
      h(
        'div',
        { class: 'lang' },
        ...(['en', 'ru'] as const).map((l) =>
          h('button', { type: 'button', 'aria-pressed': String(getLang() === l), onclick: () => this.switchLang(l) }, l.toUpperCase()),
        ),
      ),
      this.themeKey(),
    );
    if (refocus) this.focusIn(this.head, refocus);
  }

  /** A leaf of the calendar: today's shift. */
  private leaf() {
    const m = daily().missions.at(-1)!;
    const label = fill(t(S.toShift), { date: t(dateOf(m.day!)) });
    return h(
      'button',
      { type: 'button', class: `leaf${this.progress.solved(m.id) ? ' done' : ''}`, 'aria-label': label, title: label, onclick: () => this.region.show(this.mission, true) },
      String(dayOfMonth(m.day!)),
    );
  }

  private themeKey() {
    const label = t(isLight() ? S.toDark : S.toLight);
    return h('button', { type: 'button', class: 'theme', 'aria-label': label, title: label, onclick: () => (switchTheme(), this.renderHead()) });
  }

  private accountKey() {
    const { state, sync, name } = this.account;
    return h(
      'button',
      { type: 'button', class: `me ${state === 'in' ? sync : ''}`, title: state === 'in' ? t(S[sync]) : undefined, onclick: () => this.sign.show() },
      state === 'in' ? name : t(S.signIn),
    );
  }

  /** Rebuilt parts lose keyboard focus, so hand it back. */
  private focusIn(root: HTMLElement, selector: string) {
    root.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }

  private switchLang(lang: 'en' | 'ru') {
    if (lang === getLang()) return;
    setLang(lang);
    this.console.relabel();
    if (this.desk) this.logs.render();
    this.request.relabel();
    this.board.paintBase();
    this.strip.show(this.game);
    this.gear.show(this.game, true);
    this.hideVerdict();
    this.shown = '';
    this.renderHead();
    this.show(this.tab);
    this.rating.refresh();
  }

  private show(tab: Tab) {
    const changed = tab !== this.tab;
    const inTabs = this.tabs.contains(document.activeElement);
    const inPane = this.pane.contains(document.activeElement);
    this.tab = tab;
    this.tabs.replaceChildren(
      ...(this.desk ? CASE_TABS : TABS).map((name) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            id: `tab-${name}`,
            'aria-selected': String(name === tab),
            'aria-controls': 'pane',
            onclick: () => this.show(name),
          },
          t(S[name]),
        ),
      ),
    );
    this.pane.setAttribute('aria-labelledby', `tab-${tab}`);
    const keep = changed ? 0 : this.pane.scrollTop;
    this.pane.replaceChildren(this.view(tab));
    this.pane.scrollTop = keep;
    if (tab === 'console') this.console.focus();
    else if (inTabs) this.focusIn(this.tabs, '[aria-selected=true]');
    else if (inPane) this.pane.focus({ preventScroll: true });
  }

  private view(tab: Tab): HTMLElement {
    const { mission } = this;
    const mark = this.progress.get(mission.id);
    if (tab === 'console') return this.console.el;
    if (tab === 'logs') return this.logs.el;
    if (tab === 'patch') {
      return patchView(
        this.desk!,
        { solved: !this.desk!.question, fixed: mark.fixed, running: !!this.replay, last: this.allDone, news: this.news },
        {
          onChoose: (spot, variant) => {
            this.desk!.choose(spot, variant);
            this.hideVerdict();
            this.show('patch');
            this.focusIn(this.pane, `[data-key="${spot}-${variant}"]`);
          },
          onNight: () => this.night(),
          onNext: () => this.next(),
          toLogs: () => this.show('logs'),
        },
      );
    }
    if (tab === 'request') {
      this.request.refresh();
      return this.request.el;
    }
    if (tab === 'task') {
      return taskView(this.game, mark, this.byHeart, {
        use: this.uses(),
        banner: mission.day ? this.timer : undefined,
        onHint: (index, way) => this.openHint(index, way),
        onByHeart: () => this.open(mission, true),
      });
    }
    return fixView(
      mission,
      { solved: this.byHeart ? this.byHeart.done : mark.solved, fixed: mark.fixed, missed: !!mark.missed && !this.byHeart, order: this.order, ways: Object.keys(mark.ways ?? {}).filter((id) => mark.ways![id].done), tried: this.tried, last: !mission.day && this.allDone, next: mission.day ? S.toTable : S.next, news: this.news },
      (i) => {
        const change = answered(this.progress.get(mission.id), !!mission.fix!.options[i].ok, !this.tried.length, !!this.byHeart);
        this.tried.push(i);
        if (Object.keys(change).length) {
          this.progress.update(mission.id, change);
          this.renderHead();
        }
        this.show('fix');
      },
      () => this.next(),
    );
  }

  private get allDone() {
    return missions.every((m) => this.progress.solved(m.id));
  }

  private openHint(index: number, way?: string) {
    const bit = 1 << index;
    if (this.byHeart) {
      const { seen } = this.byHeart;
      seen[way ?? ''] = (seen[way ?? ''] ?? 0) | bit;
    } else {
      const now = this.progress.get(this.mission.id);
      const was = way ? (now.ways?.[way] ?? { hints: 0, done: false }) : now;
      const change = { hints: was.hints + 1, seen: opened(was) | bit };
      this.progress.update(this.mission.id, way ? { hints: now.hints + 1, ways: { ...now.ways, [way]: { done: false, ...was, ...change } } } : change);
    }
    this.show('task');
  }

  /** On to the next number, then to the next open city, then to whatever is left. */
  private next() {
    if (this.mission.day) return this.region.show(this.mission, true);
    const list = this.city.missions;
    const after = list[list.indexOf(this.mission) + 1];
    const town = cities[cities.indexOf(this.city) + 1];
    if (after) this.open(after);
    else if (town && isOpen(town, this.progress.solved)) this.open(town.missions[0]);
    else {
      const left = this.unsolved();
      if (left) this.open(left);
      else this.region.show(this.mission);
    }
  }

  private pick({ tool, id, axis }: Hit) {
    if (this.desk) return this.say(t(S.watchOnly), t(S.watchOnlyText));
    const outcome = this.game.fire(tool, id, axis);
    if (outcome === 'busy') this.console.print(fill(t(S.notNow), { id }), 'echo');
    else if (outcome === 'done' && this.game.map.nodes.has(id)) this.board.ping(id);
    else if (outcome === 'locked') {
      const { gear, own } = this.game.mission;
      if (tool === 'light' && own?.includes(id)) return this.say(id, fill(t(S.ownFirst), { id }));
      const plain = !gear;
      this.say(plain ? t(S.locked) : `${t(S[tool])}: ${t(S.gearLocked)}`, t(plain ? S.noAccess : S.notHere));
    }
  }

  private start() {
    this.hideVerdict();
    this.follow(true);
    this.scroll.scrollIntoView({ block: 'nearest' });
    this.game.world.launch();
  }

  private togglePace() {
    this.slow = !this.slow;
    this.pace.setAttribute('aria-pressed', String(this.slow));
  }

  private finish(run: Run) {
    const { access, mission } = this.game;
    const again = h('button', { type: 'button', class: 'key', onclick: () => this.start() }, t(S.again));
    if (run.state === 'stopped') {
      this.say(fill(t(S.stopped), { id: run.at }), t(access ? S.stoppedText : S.stoppedLocked), again);
    } else if (run.state === 'caught') {
      this.say(fill(t(S.caught), { id: run.at.startsWith('M-') ? run.at : this.goal }), t(this.helpless(access) ?? (mission.gear ? S.gearCaught : S.caughtText)), again);
    } else if (run.state === 'late') {
      this.say(t(S.late), fill(t(this.helpless(access) ?? S.lateText), { id: run.at }), again);
    } else if (run.state === 'noticed') {
      this.say(t(S.noticed), t(S.noticedText), again);
    } else if (!access) {
      this.say(t(S.lucky), t(S.luckyText));
    } else if (!this.game.earned) {
      this.say(t(S.lucky), t(S.luckyIdle), again);
    } else {
      const peak = Math.round(run.peak);
      const mark = this.progress.get(mission.id);
      const closed = cities.filter((c) => !isOpen(c, this.progress.solved));
      const { found, change } = finished(mission, mark, this.game.world.used);
      if (this.byHeart && this.unaided(found.map((w) => w.id))) change.alone = true;
      if (this.byHeart) this.byHeart.done = true;
      this.progress.update(mission.id, { solved: true, quiet: Math.min(mark.quiet, peak), ...change });
      const ways = !mission.ways
        ? ''
        : ` ${found.length ? found.map((w) => `${t(w.name)}.`).join(' ') : t(S.ownWay)} ${fill(t(S.wayFound), {
            n: mission.ways.filter((w) => change.ways?.[w.id]?.done).length,
            all: mission.ways.length,
          })}`;
      const towns = closed.filter((c) => isOpen(c, this.progress.solved));
      if (towns.length) this.news = fill(t(S.opened), { city: towns.map((c) => t(c.name)).join(', ') });
      this.renderHead();
      if (this.tab === 'fix' || this.tab === 'task') this.show(this.tab);
      const go = mission.fix
        ? h('button', { type: 'button', class: 'key', onclick: () => (this.hideVerdict(), this.show('fix')) }, t(S.toFix))
        : h('button', { type: 'button', class: 'key', onclick: () => this.next() }, t(S.next));
      this.say(t(mission.chase ? S.escaped : mission.limit ? S.inTime : S.arrived), fill(t(mission.chase || mission.limit ? S.escapedText : S.arrivedText), { t: Math.round(run.t), p: peak }) + ways, go, lampList(mission, this.progress.get(mission.id)));
      this.verdict.classList.add('good');
      if (mission.day) this.endShift(mark.hints);
    }
  }

  /** Sends the result of today, and says the place below the verdict when it comes back. */
  private endShift(hints: number) {
    const { mission, account } = this;
    const { table } = account;
    if (account.state !== 'in' || (table?.day === mission.day && table?.me?.seconds != null)) return;
    const line = h('p', { class: 'place' });
    this.verdict.querySelector('div')!.append(line);
    void account.endShift(mission.day!, hints, this.game.trace.steps).then((ok) => {
      const { table } = account;
      if (ok && table?.me?.seconds != null && table.day === mission.day) line.textContent = fill(t(S.placed), { place: table.me.place ?? '', all: table.total, time: timeOf(table.me.seconds) });
    });
  }

  /** Nothing was hacked yet, so advice about driving would not help. */
  private helpless(access: boolean) {
    if (access) return null;
    return this.mission.gear ? S.gearHelpless : S.stoppedLocked;
  }

  /** Driven from memory without opening a hint again. */
  private unaided(found: string[]) {
    const { seen } = this.byHeart!;
    return found.length ? found.some((id) => !seen[id]) : !Object.keys(seen).length;
  }

  private say(title: string, text: string, action?: HTMLElement, lamps?: HTMLElement) {
    this.verdict.classList.remove('good');
    this.verdict.replaceChildren(
      h('div', {}, h('b', {}, title), h('p', {}, ...refs(text)), lamps ?? null),
      ...(action ? [action] : []),
      h('button', { type: 'button', class: 'close', 'aria-label': t(S.close), onclick: () => this.hideVerdict() }, '×'),
    );
    this.verdict.classList.add('open');
    this.verdict.scrollIntoView({ block: 'nearest' });
  }

  private hideVerdict() {
    this.verdict.classList.remove('open', 'good');
    this.verdict.replaceChildren();
  }

  private frame(now: number) {
    // A background tab must not fast-forward the city when it comes back.
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.clock += this.slow ? dt / 2 : dt;
    if (this.main.hidden) {
      // Nobody sees the city: it waits.
      this.clock = 0;
      requestAnimationFrame((next) => this.frame(next));
      return;
    }
    while (this.clock >= STEP) {
      this.replay?.step();
      this.game.world.step(STEP);
      this.clock -= STEP;
    }
    this.board.draw(dt, now / 1000);
    this.strip.update();
    this.gear.update();
    this.board.aim = this.gear.aim;
    this.follow(false);
    this.renderStatus();
    requestAnimationFrame((next) => this.frame(next));
  }

  /** On a phone the board is wider than the screen: keep the car in the middle. */
  private follow(toStart: boolean) {
    const { scroll } = this;
    if (scroll.scrollWidth <= scroll.clientWidth) return;
    const { car } = this.game.world;
    if (!car && !toStart) return;
    const x = car ? Traffic.pose(car)[0] : this.game.places[0].x;
    scroll.scrollLeft = (x / WIDTH) * scroll.scrollWidth - scroll.clientWidth / 2;
  }

  /** Letter of the last place. */
  private get goal(): string {
    return this.game.places[this.game.places.length - 1].letter;
  }

  private idle(access: boolean): string {
    if (this.desk) return t(this.desk.question ? S.idleTrace : S.idlePatch);
    const { mission, owns } = this.game;
    if (!mission.gear) return t(access ? S.open : S.locked);
    if (!access) return t(S.lockedGear);
    const { aim } = this.gear;
    if (!owns(aim)) return t(S.openGear);
    return t(aim === 'light' ? S.aimLight : aim === 'radio' ? S.aimRadio : S.aimTruck);
  }

  private onTheWay(id: string): string {
    if (this.desk) return fill(t(S.watching), { id });
    const { patrols, danger, boarding, visited, hidden, run } = this.game.world;
    const stop = this.game.places[visited + 1];
    if (boarding && !(danger < 7)) return fill(t(S.boarding), { id: stop.letter, name: t(stop.place.name) });
    if (hidden) return t(S.inside);
    if (!patrols.length && this.mission.limit) return fill(t(S.timeLeft), { id, n: Math.max(0, Math.ceil(this.mission.limit - run.t)) });
    if (!patrols.length) return fill(t(S.driving), { id });
    return fill(t(danger < 7 ? S.near : S.chased), { id, n: Math.round(danger) });
  }

  private renderStatus() {
    this.renderTimer();
    const { world, access } = this.game;
    const { run, car, heat } = world;
    const text =
      run.state === 'countdown'
        ? fill(t(run.t > COUNTDOWN ? S.waitGap : S.countdown), { n: Math.ceil(run.t) })
        : run.state === 'driving' && car
          ? this.onTheWay(world.ahead.startsWith('M-') ? world.ahead : this.goal)
          : this.idle(access);
    const lit = Math.min(CELLS, Math.ceil((heat / 100) * CELLS));
    const key = `${text}|${lit}|${world.running}|${!!this.desk}`;
    if (key === this.shown) return;
    this.shown = key;
    this.status.textContent = text;
    this.status.classList.toggle('hot', world.patrols.length > 0 && world.danger < 7);
    const { desk } = this;
    this.launch.textContent = t(!desk ? S.launch : world.running ? S.nightSkip : desk.question ? S.nightWas : S.night);
    this.launch.disabled = world.running && !desk;
    this.gauge.parentElement!.hidden = !!desk;
    [...this.gauge.children].forEach((c, i) => c.classList.toggle('on', i < lit));
    this.gauge.setAttribute('aria-valuenow', String(Math.round(heat)));
    this.mood.textContent = `${t(S.attention)}: ${t(heat < 35 ? S.calm : heat < 70 ? S.wary : S.alarm)}`;
  }
}
