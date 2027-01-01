import { Account, ApiError, type Shown } from '../account';
import { Desk } from '../cases/desk';
import { spend } from '../cases/night';
import { Replay } from '../cases/replay';
import { cities, isOpen, missions, siteOf } from '../cities';
import { daily } from '../daily';
import { today } from '../daily/days';
import { weekly } from '../daily/weekly';
import { type Tool } from '../city/gear';
import { WIDTH } from '../city/map';
import { Traffic } from '../city/traffic';
import type { Wreck } from '../city/world';
import { COUNTDOWN, type Run } from '../city/world';
import { Game, type Kept } from '../game';
import type { Step } from '../letters';
import type { Mission } from '../missions/types';
import type { Entry } from '../trace';
import { VERSION } from '../version';
import { awards } from '../awards';
import { unaided, type Deed } from '../deeds';
import { isLevel, missionOf, readLevel } from '../levels';
import { answered, finished, hinted, isOwed, opened, quietLine, type Mark } from '../marks';
import { Progress } from '../progress';
import type { Pack } from '../chat';
import { Radio } from '../radio';
import { inside, NODES } from '../city/nodes';
import { Breach } from './breach';
import { KEYS, TRACE } from '../city/watchers';
import { beforeStep } from './motion';
import { Wire } from './wire';
import { freeHash, freeMission, setupOf, townIn, type Setup } from '../sandbox';
import { load, loadRun, store, storeRun } from '../storage';
import { chapterOf, chapters, storyOf } from '../story';
import { cast, type Cast } from '../story/cast';
import { EDITOR, isDoc, levelHash, missionIn, PAPER, paperHash, SHELF, SKILLS, slugIn } from './addresses';
import { Air } from './air';
import { copyFrom } from './answer';
import { badge } from './badges';
import { Board } from './board';
import { coachLine, coachView, FIRST, nextClick, type Stage } from './coach';
import { Console } from './console';
import type { Hit } from './devices';
import { h, refs, type Uses } from './dom';
import { face } from './face';
import { fixView } from './fix';
import { footView } from './foot';
import { levelBanner, levelVotes } from './guest';
import { carryOut, freeView, noOrders } from './free';
import { GearBar } from './gearbar';
import { getLang, setLang, t, type Text } from './i18n';
import { lampList, lampRow } from './lamps';
import { dollars } from '../garage';
import { GARAGE } from './addresses';
import { LazyPage, partLater } from './lazy';
import { vulnAddress } from '../vulns/slugs';
import { LetterDialog } from './letter';
import { Menu, type Shelf } from './menu';
import { Logs } from './logs';
import { memories } from './memory';
import { isPlayer, ME } from './names';
import { toCity } from './page';
import { CHECKS } from '../cases/check';
import { LEVELS } from '../cases/levels';
import type { Level } from '../cases/types';
import { patchView } from './patch';
import { countLamps, lampsOf, lampWords, numberOf, Region, townOf } from './region';
import { RatingView } from './rating';
import { RequestForm } from './request';
import { SignDialog } from './sign';
import { Sound } from './sound';
import { Speech } from './speech';
import { splitter } from './splitter';
import { fill, S } from './strings';
import { advice } from './advice';
import { Fit } from './fit';
import { Strip } from './strip';
import { timeOf, untilMonday, untilNext } from './table';
import { isLight, paintBar, switchTheme } from './theme';
import { taskView } from './task';
import { Volume } from './volume';
import { Wall } from './wall';

type Tab = 'task' | 'console' | 'request' | 'fix' | 'logs' | 'patch';
const TABS: Tab[] = ['task', 'console', 'request', 'fix'];
const CASE_TABS: Tab[] = ['task', 'logs', 'patch'];

const REPO = 'https://github.com/vgartg/greenjack';
const STEP = 1 / 30;
const CELLS = 20;
/** The city while a newcomer reads: the red light waits for the first order. */
const SLOW = 0.08;
/** A town nobody touches starts again after so many steps: the server repeats all of them with every run. */
const STALE = 15 * 60 * 30;
const PACES = [
  [0.5, '½×', S.paceHalf],
  [1, '1×', S.paceOne],
  [2, '2×', S.paceTwo],
] as const;

/** Fetched soon after the start: later a new version may have taken its place on the server. */
const debrief = () => import('./debrief');

const AIMED: Tool[] = ['light', 'radio', 'truck', 'crash', 'taxi'];
const GOT = {
  light: S.gotAccess,
  sign: S.gotSign,
  radio: S.gotRadio,
  bridge: S.gotBridge,
  power: S.gotPower,
  truck: S.gotTruck,
  garage: S.gotGarage,
  post: S.gotPost,
  tram: S.gotTram,
  camera: S.gotCamera,
  crash: S.gotCrash,
  taxi: S.gotTaxi,
} as const;

/** One run as it is written down for the next time the page is opened. */
interface Saved {
  v: 1;
  id: string;
  tab: Tab;
  top: number;
  byHeart: App['byHeart'];
  order: number[];
  tried: number[];
  sentFix: boolean;
  game: Kept;
  desk?: ReturnType<Desk['keep']>;
  console: NonNullable<ReturnType<Console['keep']>>;
  request: ReturnType<RequestForm['keep']>;
}

const lastRun = (): Saved | null => {
  try {
    const run = JSON.parse(loadRun() ?? 'null') as Saved | null;
    return run?.v === 1 ? run : null;
  } catch {
    return null;
  }
};

export class App {
  private progress = new Progress();
  private mission: Mission = missions[0];
  private game!: Game;
  private tab: Tab = 'task';
  private tried: number[] = [];
  /** The answer about the hole has gone to the server. */
  private sentFix = false;
  /** A second go for the third lamp: hints opened in it, one bit each, per way. */
  byHeart: { seen: Record<string, number>; done: boolean } | null = null;
  private order: number[] = [];
  /** The run of the last visit, until its mission is open again. */
  private kept: Saved | null = null;
  private speed = 1;
  private sound = new Sound();
  private volume = new Volume(this.sound);
  private speech = new Speech(this.sound, () => this.volume.render());
  /** The mission of a player that is open. */
  private guest: Shown | null = null;
  /** What is said about all this on the air. */
  private radio!: Radio;
  /** What the town can say, as soon as it is here, and what it has said already. */
  private chat: Pack | null = null;
  private heardLines = new Set((load('chat') ?? '').split(' ').filter(Boolean));
  private air = new Air();
  private setup: Setup | null = null;
  private orders = noOrders();
  /** The first minute of somebody new. */
  private coach: { stage: Stage; failed: boolean } | null = null;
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
  private wall: Wall;
  /** Map or cameras, only where there are any. */
  private views = h('div', { class: 'views', role: 'group' });
  private shownView: 'map' | 'wall' = 'map';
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
    (m) => (m === this.mission && !this.page ? this.show('task') : this.open(m)),
    this.account,
    () => this.sign.show(),
    () => this.places().slice(1),
  );
  private menu = new Menu(() => this.places());
  private letter = new LetterDialog(this.account);
  private rating = new RatingView(this.account, () => this.sign.show());
  private signIn = () => this.sign.show();
  private toMission = (m: Mission) => this.open(m);
  /** Back from the paper to the hole that is still open. */
  private toHole = (m: Mission) => {
    if (m === this.mission) toCity();
    else this.open(m);
    this.hideVerdict();
    this.show('fix');
    // On a phone the patch is below the map.
    requestAnimationFrame(() => this.scroll.scrollIntoView({ block: 'nearest' }));
  };
  private editor = new LazyPage(
    (hash) => hash === EDITOR,
    async () => new (await import('./levels')).EditorPage(this.account, this.toMission, this.signIn),
  );
  private pages = [
    this.rating,
    new LazyPage(
      (hash) => !!isDoc(hash),
      async () => new (await import('./docpage')).DocPage(),
    ),
    new LazyPage(
      (hash) => isPlayer(hash),
      async () => new (await import('./player')).PlayerPage(this.account, this.progress, this.toMission, this.signIn),
    ),
    new LazyPage(
      (hash) => hash === SKILLS,
      async () => new (await import('./skillmap')).SkillsPage(this.progress, this.toMission),
    ),
    new LazyPage(
      (hash) => hash === GARAGE,
      async () => new (await import('./garage')).GaragePage(this.progress, (kind) => this.sound.horn(kind)),
    ),
    new LazyPage(
      (hash) => hash === SHELF && this.account.state !== 'none',
      async () => new (await import('./levels')).LevelsPage(this.account),
    ),
    new LazyPage(
      (hash) => hash === PAPER || hash.startsWith(`${PAPER}/`),
      async () => new (await import('./paper')).PaperPage(this.progress, this.toMission, this.toHole),
    ),
    this.editor,
  ];
  private page: (typeof this.pages)[number] | null = null;
  private main!: HTMLElement;
  /** Ticks above the task while a shift of the day is open. */
  private timer = h('p', { class: 'timer' });

  private head = h('header', {});
  private foot = h('div');
  private tabs = h('div', { class: 'tabs', role: 'tablist' });
  private pane = h('div', { class: 'pane', role: 'tabpanel', id: 'pane', tabindex: '-1' });
  private verdict = h('div', { class: 'verdict', role: 'status' });
  private launch = h('button', { type: 'button', class: 'launch', onclick: () => (this.desk ? this.night() : this.start()) });
  private pace = h('div', { class: 'pace', role: 'group' });
  private toast = h('div', { class: 'toast', role: 'status' });
  private status = h('p', { class: 'status' });
  private gauge = h('div', { class: 'gauge', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  /** The accident that has made its noise already. */
  private heard: Wreck | null = null;
  private bumped = false;
  private mood = h('button', { type: 'button', class: 'mood', 'aria-describedby': 'about-watchers' });
  private about = h('span', { class: 'tip-box', role: 'tooltip', id: 'about-watchers' });
  private wire = new Wire(() => this.leave(), () => this.knock());
  /** The town waits while something new is explained. */
  private paused = false;
  private alarmed = false;
  /** Before this moment the car is not sent. */
  private ready = 0;
  private breach = new Breach();
  private fit: Fit;
  private read: { of?: Game; tab?: Tab; at: Map<Tab, { top: number; lists: { el: Element; top: number; end: boolean }[] }> } = { at: new Map() };

  constructor(root: HTMLElement) {
    this.board = new Board((hit) => this.pick(hit), t(S.board));
    // The car of another firm is its own business.
    this.board.wear = () => (this.mission.case ? {} : this.progress.garage.wear);
    this.wall = new Wall(this.board, (id) => this.pick({ tool: 'camera', id, axis: 'NS' }));
    this.scroll.append(this.board.el);
    for (let i = 0; i < CELLS; i++) this.gauge.append(h('i', {}));
    this.main = h(
      'main',
      {},
      h(
        'section',
        { class: 'panel' },
        h('div', { class: 'frame' }, this.scroll, this.wall.el, h('div', { class: 'sill' }, this.views, this.air.el, this.wire.el)),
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
              h('div', { class: 'attention', onpointerenter: () => this.explain(), onfocusin: () => this.explain() }, this.mood, this.gauge, this.about),
              this.pace,
            ),
          ),
          this.verdict,
        ),
      ),
      splitter(),
      h('section', { class: 'desk' }, this.tabs, this.pane),
    );
    root.append(this.head, this.main, ...this.pages.map((p) => p.el), this.foot, this.toast);
    this.fit = new Fit(this.main, [this.head, this.foot]);
    this.account.onAward = (ids) => this.showAwards(ids);
    this.account.onRefused = (deed) => deed.do === 'drive' && this.console.print(t(S.refused), 'echo');
    addEventListener('hashchange', () => this.route());
    this.meet();
    if (!this.coach) this.kept = lastRun();
    setTimeout(() => void debrief().catch(() => {}), 4000);
    this.open(this.linked() ?? [...missions, ...daily().missions, ...weekly().missions].find((m) => m.id === this.kept?.id) ?? this.unsolved() ?? missions[0]);
    this.route(true);
    if (!slugIn(location.hash)) this.kept = null;
    setInterval(() => this.keep(), 2000);
    addEventListener('pagehide', () => this.keep());
    void import('../chat').then(({ pack }) => this.radio.bring((this.chat = pack)), () => {});
    paintBar();
    this.watchRefs(root);
    document.fonts.addEventListener('loadingdone', () => this.board.repaintSoon());
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
    if (import.meta.env.DEV) Object.assign(window, { app: this });
  }

  /** The mission of a link. The address has done its work then and goes, so that a reload brings back the run. */
  private linked(): Mission | undefined {
    const id = missionIn(location.hash);
    if (id === null) return;
    history.replaceState(null, '', location.pathname + location.search);
    return missions.find((m) => m.id === id);
  }

  /** Every page has an address, so the browser's Back leads out of it. */
  private route(first = false) {
    const called = this.linked();
    if (called && !first) {
      this.dismiss();
      this.open(called);
    }
    const { hash } = location;
    const slug = slugIn(hash);
    if (slug && this.mission.level !== slug) void this.openLevel(slug);
    const town = townIn(hash);
    if (town && this.setup?.city !== town.id) this.play(setupOf(town));
    // Out of the sandbox with Back.
    if (!hash && this.setup && !this.page) this.open(this.unsolved() ?? missions[0]);
    const page = this.pages.find((p) => p.match(hash)) ?? null;
    const was = this.page;
    this.page = page;
    this.main.hidden = !!page;
    for (const p of this.pages) p.el.hidden = p !== page;
    this.fit.afresh();
    if (!page && !was && !first) return;
    if (page !== was || first) this.renderHead();
    if (page) {
      scrollTo(0, 0);
      void Promise.resolve(page.enter()).then(() => !first && this.page === page && page.el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }));
    } else if (!first) {
      this.rating.left();
      this.head.querySelector<HTMLElement>('.town')?.focus();
    }
  }

  /** A mission made by a player, by its address. */
  private async openLevel(slug: string) {
    try {
      const shown = await this.account.level(slug);
      if (slugIn(location.hash) !== slug) return;
      // Looked at once more: the browser does not take anybody's word for it either.
      const level = readLevel(shown.level);
      if (!isLevel(level)) throw new ApiError('gone');
      this.open(missionOf(level, slug), false, shown);
    } catch (e) {
      this.kept = null;
      const gone = e instanceof ApiError && e.code === 'gone';
      if (slugIn(location.hash) === slug) this.say(t(S.levels), t(gone ? S.levelGone : S.errOffline));
    }
  }

  /** Somebody who has never been here gets one thing to do instead of a page to read. */
  private meet() {
    if (location.hash || load('met') || Object.keys(this.progress.marks).length) return;
    this.coach = { stage: 'send', failed: false };
  }

  private dismiss() {
    if (!this.coach) return;
    this.coach = null;
    this.board.hint = '';
    store('met', '1');
  }

  private teach(stage: Stage, failed = false) {
    this.coach = { stage, failed };
    this.board.hint = stage === 'send' ? 'M-15' : '';
    this.show('task');
  }

  /** Any town without a goal. */
  private play(setup: Setup) {
    const key = this.pane.contains(document.activeElement) ? document.activeElement!.getAttribute('data-key') : null;
    this.setup = setup;
    this.open(freeMission(setup));
    if (key) this.focusIn(this.pane, `[data-key="${CSS.escape(key)}"]`);
  }

  private report(deed: Deed) {
    if (!this.mission.level) this.account.report(deed);
  }

  /** One after another, each for a few seconds. */
  private showAwards(ids: string[]) {
    const list = awards.filter((a) => ids.includes(a.id));
    const next = () => {
      const a = list.shift();
      this.toast.classList.toggle('open', !!a);
      if (!a) return;
      this.toast.replaceChildren(h('a', { href: ME }, badge(a.id, 72), h('span', {}, h('small', {}, t(S.awardNew)), h('b', {}, t(a.name)), h('span', {}, t(a.how)))));
      this.sound.award();
      setTimeout(next, 6000);
    };
    next();
  }

  private get city() {
    return townOf(this.mission);
  }

  /** The first mission still to be driven among the open cities, in this one if there is any. */
  private unsolved(): Mission | undefined {
    const here = cities.find((c) => c.missions.includes(this.mission));
    return [...(here ? [here] : []), ...cities]
      .filter((c) => isOpen(c, this.progress.solved))
      .flatMap((c) => c.missions)
      .find((m) => !this.progress.solved(m.id));
  }

  private wasIn = false;

  private onAccount() {
    // Signed in with a shift of the day already open: the clock starts now.
    const isIn = this.account.state === 'in';
    if (isIn && !this.wasIn) this.startShift();
    // Accounts from before there were documents, and after they have changed.
    if (isIn && !this.wasIn && this.account.me!.asks) queueMicrotask(() => this.sign.show('asks'));
    this.wasIn = isIn;
    // Not new at all, only on another device.
    if (this.coach?.stage === 'send' && Object.keys(this.progress.marks).length) {
      this.dismiss();
      this.open(this.unsolved() ?? missions[0]);
    }
    this.renderHead();
    if (this.sign.open) this.sign.refresh();
    if (this.region.open) this.region.refresh();
    this.page?.refresh();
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

  private open(mission: Mission, byHeart = false, shown: Shown | null = null): void {
    const kept = !byHeart && this.kept?.id === mission.id ? this.kept : null;
    // A level of a player comes later than the page: its run waits for it.
    if (kept || this.game) this.kept = null;
    this.mission = mission;
    if (!mission.free) {
      this.setup = null;
      this.orders = noOrders();
    }
    if (this.coach && mission !== missions[0]) this.dismiss();
    if (shown || mission.level !== this.guest?.slug) this.guest = shown;
    // The address says what is on the board.
    if (this.game && (this.page || (slugIn(location.hash) && slugIn(location.hash) !== mission.level))) {
      if (mission.free) location.hash = freeHash(this.setup!.city);
      else if (mission.level && mission.level !== 'draft') location.hash = levelHash(mission.level);
      else toCity();
    } else if (this.game && mission.free && townIn(location.hash)?.id !== this.setup!.city) history.replaceState(null, '', freeHash(this.setup!.city));
    else if (this.game && !mission.free && townIn(location.hash)) toCity();
    if (byHeart) this.report({ do: 'again', id: mission.id });
    this.byHeart = byHeart ? { seen: {}, done: false } : null;
    this.sentFix = false;
    this.tried = [];
    this.order = (mission.fix?.options ?? []).map((_, i) => i);
    if (byHeart) this.order.sort(() => Math.random() - 0.5);
    this.news = '';
    this.shown = '';
    this.speech.renew();
    this.game = new Game(mission, siteOf(mission), {
      access: (tool, id) => {
        this.sound.access();
        this.step('break');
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
      runEnd: (run) => {
        if (run.state === 'traced') return this.raid();
        if (run.state === 'noticed') return this.raid(t(advice(this.game, run.state, run.at)));
        this.finish(run);
        this.told((run.state === 'arrived' && this.game.earned && storyOf(mission)?.who) || 'rook');
      },
      planned: (n) => {
        const { plan } = mission.big!;
        queueMicrotask(() => this.console.print(fill(t(S.planDone), { n: n + 1, all: plan.length, step: t(plan[n]) }), 'good'));
        if (this.tab === 'task') this.show('task');
      },
      tried: () => !mission.case && this.step('try'),
      replay: (what, answer) => this.console.print(`${what}: ${answer}`, 'echo'),
      refused: (host) => this.radio.refused(host),
      relay: (ok) => {
        if (this.paused) this.hideVerdict();
        if (ok) this.sound.over();
      },
    });
    if (kept) {
      try {
        this.game.resume(kept.game);
      } catch {
        // Written by another version of the game.
        return this.open(mission, false, shown);
      }
      this.byHeart = kept.byHeart;
      this.sentFix = kept.sentFix;
      this.tried = kept.tried;
      if (kept.order.length === this.order.length) this.order = kept.order;
    }
    this.board.show(this.game, siteOf(mission));
    this.tune();
    this.replay = null;
    this.board.paint = '';
    if (mission.case) this.openCase(byHeart, kept?.desk);
    this.strip.show(this.game);
    this.gear.show(this.game);
    this.fit.afresh();
    this.wall.show(this.game);
    this.look('map');
    this.follow(true);
    const urls = this.urls();
    this.breach.stop();
    this.console.blocked(false);
    this.console.start(this.game, urls);
    this.request.start(this.game, urls[0] ?? '');
    if (kept) {
      this.console.resume(kept.console);
      this.request.resume(kept.request);
    }
    this.hideVerdict();
    this.renderHead();
    if (this.coach) this.wait();
    else this.show(kept && (this.desk ? CASE_TABS : TABS).includes(kept.tab) ? kept.tab : 'task');
    if (kept) this.pane.scrollTop = kept.top;
    this.startShift();
    // Somebody has stayed to read it.
    clearTimeout(this.staying);
    this.staying = window.setTimeout(() => this.step('open'), 8000);
  }

  /** Writes the run down, so that a reload costs nothing. The sandbox and a draft have no goal that could be lost. */
  private keep() {
    const { mission, game, tab, byHeart, order, tried, sentFix } = this;
    if (this.kept || this.coach || mission.free || mission.level === 'draft') return;
    const screen = this.console.keep();
    if (!screen) return;
    const run: Saved = { v: 1, id: mission.id, tab, top: this.pane.scrollTop, byHeart, order, tried, sentFix, game: game.keep(), desk: this.desk?.keep(), console: screen, request: this.request.keep() };
    storeRun(JSON.stringify(run));
  }

  /** The voices of this town, and what it remembers. */
  private tune() {
    const { mission, game } = this;
    const city = this.setup ? cities.find((c) => c.id === this.setup!.city)! : mission.level || mission.day || mission.week ? null : this.city;
    const done = city?.missions.filter((m) => m !== mission && this.progress.solved(m.id)) ?? [];
    if (this.heardLines.size) store('chat', [...this.heardLines].join(' '));
    this.radio = new Radio(game, storyOf(mission), this.setup ? chapters[this.setup.city] : chapterOf(mission), done.map((m) => storyOf(m)!.talk), () => this.air.render(), Math.random, this.chat, this.heardLines);
    this.air.start(this.radio.log);
    this.board.remember(memories(done, siteOf(mission), game.world, game.places));
  }

  /** The first light is red when the first order comes, or nobody would see what it does. */
  private wait() {
    const signal = this.game.world.signals.get('M-15')!;
    for (let i = 0; i < 900 && !(signal.stage === 'green' && signal.axis === 'NS'); i++) this.game.world.step(STEP);
    this.teach('send');
  }

  private staying = 0;

  /** Says that one more browser has got this far in the mission. */
  private step(what: Step) {
    if (this.mission.level || this.byHeart) return;
    // Whoever is quick has opened it all the same.
    if (what !== 'open') this.account.step(this.mission.id, 'open');
    this.account.step(this.mission.id, what);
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

  private openCase(afresh: boolean, kept?: Saved['desk']) {
    const { mission } = this;
    if (afresh || !this.desk) this.desks.set(mission.id, new Desk(mission, this.ids, !afresh && this.progress.solved(mission.id)));
    const desk = this.desk!;
    if (kept) desk.resume(kept);
    desk.found.forEach((_, i) => this.game.note({ sent: `found ${i + 1}`, got: '' }));
    if (desk.night?.quiet) this.game.note({ sent: 'quiet', got: '' });
    this.logs.show(desk);
  }

  /** The player has pointed at the right line. */
  private onFound(n: number) {
    this.game.note({ sent: `found ${n}`, got: '' });
    this.step('try');
    if (this.desk!.question) return;
    this.step('break');
    this.progress.update(this.mission.id, { solved: true });
    const { found, logs } = this.desk!;
    this.report({ do: 'lines', id: this.mission.id, lines: found.map((row) => logs[row.log].indexOf(row)) });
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
    this.board.paint = (traced && CHECKS[this.mission.case!.check.kind].paint) || '';
    this.replay = new Replay(this.game, night.raid);
    if (this.tab === 'patch') this.show('patch');
    this.game.world.onRunEnd = (run) => {
      this.replay = null;
      if (!traced) return this.say(t(S.wasTitle), t(S.wasText), this.key(S.toLogs, () => this.show('logs')));
      desk.night = night;
      // A night without a patch proves nothing and costs nothing.
      this.fee = 0;
      if (Object.values(desk.patch).some(Boolean)) this.judge(night.quiet);
      if (this.tab !== 'logs') this.show(this.tab);
      const words = CHECKS[this.mission.case!.check.kind];
      const title = night.quiet ? words.held : night.raid ? words.through : night.waves.some((w) => w.through) ? words.hole : words.shutOut;
      const wave = night.waves.find((w) => w.through);
      const guest = night.guests.find((g) => !g.ok);
      const text = night.quiet
        ? fill(t(S.nightQuietText), { id: run.at || this.mission.route[1], n: night.waves.length })
        : wave
          ? this.mission.case!.level > 3
            ? fill(t(S.nightCount), { n: night.waves.filter((w) => w.through).length, all: night.waves.length })
            : fill(t(S.nightInText), { name: t(wave.name) })
          : `${t(guest!.name)}: ${t(guest!.broken)}.`;
      this.say(
        t(title),
        text,
        night.quiet ? this.key(S.nextCase, () => this.next()) : this.key(this.mission.case!.level > 2 ? S.toPatch : S.seeWhy, () => this.show('patch')),
        night.quiet ? this.gains(this.mission, this.fee) : undefined,
        night.quiet ? this.paperKey(this.mission) : undefined,
      );
      if (night.quiet) this.sound.home();
      else this.sound.fail();
    };
  }

  /** What the night is worth: the first patch decides about the lamp. */
  private fee = 0;

  private judge(quiet: boolean) {
    const { mission, byHeart } = this;
    const desk = this.desk!;
    const mark = this.progress.get(mission.id);
    const change = answered(mark, quiet, !desk.nights++, !!byHeart);
    if (quiet) {
      this.step('won');
      change.alone = mark.alone || (byHeart ? !Object.keys(byHeart.seen).length : !mark.hints);
      this.game.note({ sent: 'quiet', got: '' });
    }
    const had = this.progress.earned;
    this.progress.update(mission.id, { solved: true, ...change });
    this.fee = this.progress.earned - had;
    this.report({ do: 'night', id: mission.id, patch: { ...desk.patch } });
    this.renderHead();
  }

  private key(text: (typeof S)[keyof typeof S], act: () => void) {
    return h('button', { type: 'button', class: 'key', onclick: act }, t(text));
  }

  private urls(): string[] {
    return this.mission.known.flatMap((k) => k.en.match(/http:\/\/[^}\s"']+/g) ?? []);
  }

  /** Leads to another level of the other side. Stands where its first mission would be. */
  private levelKey(level: Level, i: number) {
    const all = this.city.missions;
    const list = all.filter((m) => m.case!.level === level);
    if (all[i] !== list[0]) return null;
    const [a, z] = [numberOf(this.city, i), numberOf(this.city, i + list.length - 1)];
    const label = fill(t(S.levelRange), { name: t(LEVELS[level].name), a, z });
    return h('button', { type: 'button', class: 'pick range', title: label, 'aria-label': label, onclick: () => this.open(list.find((m) => !this.progress.get(m.id).fixed) ?? list[0]) }, `${a}–${z}`);
  }

  /** Everything in the header that belongs to the city on the board. */
  private cityKeys() {
    return [
      h(
        'button',
        { type: 'button', class: 'town', title: t(S.toRegion), onclick: () => this.region.show(this.mission) },
        h('b', {}, t(this.city.name)),
        h('span', {}, this.setup ? t(S.free) : `${countLamps(this.progress, this.city.missions)}/${this.city.missions.length * 3}`),
        h('span', { class: 'spoken' }, t(S.toRegion)),
      ),
      h(
        'nav',
        { 'aria-label': t(S.mission) },
        ...(this.setup || !cities.includes(this.city) ? [] : this.city.missions).map((m, i) => {
          // Twenty keys do not fit: of the other levels there is one key each.
          if (m.case && m.case.level !== this.mission.case?.level) return this.levelKey(m.case.level, i);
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
              // Where the player is already nothing may be lost by a click.
              onclick: () => (m === this.mission ? this.show('task') : this.open(m)),
            },
            // Dark lamps on a mission nobody has started say nothing.
            on.some(Boolean) && lampRow(on),
            String(n),
          );
        }),
      ),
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
          : active!.closest('.menu-key')
            ? '.menu-key'
          : active!.closest('.me')
            ? '.account-key'
            : '[aria-current]';
    document.documentElement.lang = getLang();
    document.title = t(S.title);
    this.board.el.setAttribute('aria-label', t(S.board));
    this.pace.setAttribute('aria-label', t(S.pace));
    this.pace.replaceChildren(...PACES.map(([n, text, name]) => h('button', { type: 'button', title: t(name), 'aria-label': t(name), 'aria-pressed': String(this.speed === n), onclick: () => this.setSpeed(n) }, text)));
    this.gauge.setAttribute('aria-label', t(S.attention));
    this.head.replaceChildren(
      h('h1', { class: 'name' }, h('a', { href: './', title: t(S.toHome), onclick: (e: MouseEvent) => this.home(e) }, t(S.title)), h('a', { class: 'version', href: `${REPO}/releases/tag/${VERSION}`, target: '_blank', rel: 'noopener', title: fill(t(S.versionNote), { v: VERSION }) }, VERSION)),
      ...(this.main.hidden ? [] : this.cityKeys()),
      h('button', { type: 'button', class: 'me menu-key', 'aria-haspopup': 'dialog', onclick: () => this.menu.show() }, t(S.menu)),
      ...(this.account.state === 'none' ? [] : [this.accountKey()]),
      h(
        'div',
        { class: 'lang' },
        ...(['en', 'ru'] as const).map((l) =>
          h('button', { type: 'button', 'aria-pressed': String(getLang() === l), onclick: () => this.switchLang(l) }, l.toUpperCase()),
        ),
      ),
      this.volume.el,
      this.themeKey(),
    );
    this.volume.render();
    this.foot.replaceChildren(footView());
    if (refocus) this.focusIn(this.head, refocus);
  }

  /** To the city, as if the game had just been opened. What is on the board stays when only a page lies over it. */
  private home(e: MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (this.page) return toCity();
    const next = this.unsolved() ?? missions[0];
    if (next !== this.mission && !this.coach) this.open(next);
    scrollTo(0, 0);
  }

  /** What there is besides the towns. */
  private places(): Shelf[] {
    const [shift, [week]] = [daily().missions.at(-1)!, weekly().missions];
    const { progress, account } = this;
    const ours = account.state !== 'none';
    const city = cities.includes(this.city) && this.city.id !== 'watch' ? this.city.id : cities[0].id;
    return [
      {
        name: S.menuNow,
        places: [
          { name: S.shiftName, about: S.menuShift, state: progress.solved(shift.id) ? t(S.menuDone) : untilNext(), to: () => this.region.show(this.mission, daily()) },
          { name: S.weekName, about: S.menuWeek, state: progress.solved(week.id) ? t(S.menuDone) : untilMonday(), to: () => this.region.show(this.mission, weekly()) },
        ],
      },
      {
        name: S.menuPlay,
        places: [
          { name: S.free, about: S.freeAbout, to: freeHash(city) },
          ...(ours ? [{ name: S.levels, about: S.menuLevels, to: SHELF }] : []),
        ],
      },
      {
        name: S.menuYours,
        places: [
          { name: S.shop, about: S.menuGarage, state: dollars(progress.money), to: GARAGE },
          { name: S.menuPapers, about: S.menuPaper, state: `${missions.filter((m) => progress.solved(m.id)).length}/${missions.length}`, to: PAPER },
          { name: S.skillMap, about: S.skillMapAbout, to: SKILLS },
          { name: S.menuVulns, about: S.menuVulnsText, to: vulnAddress() },
          ...(ours ? [{ name: S.menuTop, about: S.menuRating, to: () => this.rating.show() }] : []),
        ],
      },
    ];
  }

  private themeKey() {
    const label = t(isLight() ? S.toDark : S.toLight);
    return h('button', { type: 'button', class: 'theme', 'aria-label': label, title: label, onclick: () => (switchTheme(), this.board.paintBase(), this.renderHead()) });
  }

  private accountKey() {
    const { state, sync, name, me } = this.account;
    const deeds = this.progress.deeds.length > 2;
    return h(
      'button',
      { type: 'button', class: `me account-key ${state === 'in' ? (me!.asks || deeds ? 'waiting' : sync) : ''}`, title: state === 'in' ? t(S[sync]) : undefined, onclick: () => this.sign.show() },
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
    this.air.render();
    this.strip.show(this.game);
    this.gear.show(this.game, true);
    this.wall.show(this.game, true);
    this.look(this.shownView);
    this.hideVerdict();
    this.shown = '';
    this.renderHead();
    this.show(this.tab);
    this.page?.refresh();
    this.rating.refresh();
  }

  private show(tab: Tab) {
    this.leavePane();
    const inTabs = this.tabs.contains(document.activeElement);
    const inPane = this.pane.contains(document.activeElement);
    this.tab = tab;
    // One thing at a time in the first minute, and nothing to hack in the sandbox.
    const alone = !!this.coach || !!this.setup;
    this.tabs.hidden = alone;
    this.tabs.replaceChildren(
      ...(alone ? [] : this.desk ? CASE_TABS : TABS).map((name) =>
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
    if (alone) this.pane.removeAttribute('aria-labelledby');
    else this.pane.setAttribute('aria-labelledby', `tab-${tab}`);
    this.pane.replaceChildren(this.view(tab));
    this.backToPlace(tab);
    if (tab === 'console') this.console.focus();
    else if (inTabs) this.focusIn(this.tabs, '[aria-selected=true]');
    else if (inPane) this.pane.focus({ preventScroll: true });
  }

  /** Where the player stopped reading, and where the lists inside stood. */
  private leavePane() {
    if (this.read.of !== this.game) this.read = { of: this.game, at: new Map() };
    else if (this.read.tab) {
      const lists = [...this.pane.querySelectorAll('*')].filter((el) => el.scrollTop > 0).map((el) => ({ el, top: el.scrollTop, end: el.scrollTop + el.clientHeight > el.scrollHeight - 30 }));
      this.read.at.set(this.read.tab, { top: this.pane.scrollTop, lists });
    }
  }

  private backToPlace(tab: Tab) {
    this.read.tab = tab;
    const { top, lists } = this.read.at.get(tab) ?? { top: 0, lists: [] };
    this.pane.scrollTop = top;
    // Who was at the end of the console wants to see what has come since.
    for (const { el, top, end } of lists) if (el.isConnected) el.scrollTop = end ? el.scrollHeight : top;
  }

  private view(tab: Tab): HTMLElement {
    const { mission } = this;
    const mark = this.progress.get(mission.id);
    if (this.coach) {
      return coachView(this.coach.stage, this.coach.failed, {
        onSend: () => {
          this.console.enter(FIRST);
          this.teach('drive');
          // On a phone the map is below.
          this.scroll.scrollIntoView({ block: 'nearest' });
        },
        onDrive: () => this.start(),
        onSkip: () => {
          this.dismiss();
          this.show('task');
        },
        onChoose: () => {
          this.dismiss();
          this.show('task');
          this.region.show(this.mission);
        },
      });
    }
    if (this.setup) {
      const { setup, orders } = this;
      return freeView(setup, orders, {
        // Another town starts in its own light and on its own first way.
        onSetup: (change) => this.play(change.city && change.city !== setup.city ? { ...setup, ...setupOf(cities.find((c) => c.id === change.city)!), traffic: setup.traffic, patrols: setup.patrols } : { ...setup, ...change }),
        onOrder: (order) => {
          orders[order] = !orders[order];
          this.show('task');
          this.focusIn(this.pane, `[data-key="${order}"]`);
        },
        onBack: () => this.open(this.unsolved() ?? missions[0]),
      });
    }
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
          debrief: () => this.debrief(mission),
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
        speech: this.speech,
        banner: mission.day ? this.timer : mission.week ? h('p', { class: 'timer' }, fill(t(S.weekNote), { left: untilMonday() })) : this.levelNote(),
        onHint: (index, way) => this.openHint(index, way),
        onByHeart: () => this.open(mission, true),
        onRestart: () => this.open(mission, !!this.byHeart),
        onLetter: this.account.state === 'none' ? undefined : () => this.letter.show({ id: mission.id, title: t(mission.title), commands: this.console.past }),
      });
    }
    const ways = Object.keys(mark.ways ?? {}).filter((id) => mark.ways![id].done);
    // The server has seen the run but not the answer: it is asked once more, for the rating.
    const proof = this.account.state === 'in' && !mission.level && !this.sentFix ? this.account.me!.proofs[mission.id] : undefined;
    const owed = !!proof?.solved && !proof.fixed && !proof.missed && !this.progress.deeds.some((d) => d.do === 'answer' && d.id === mission.id);
    return fixView(
      mission,
      {
        solved: this.byHeart ? this.byHeart.done : mark.solved,
        fixed: mark.fixed && !owed,
        order: this.order,
        ways,
        tried: this.tried,
        last: !mission.day && !mission.week && !mission.level && this.allDone,
        next: mission.day ? S.toTable : mission.week ? S.toWeek : mission.level === 'draft' ? S.edBack : mission.level ? S.levels : S.next,
        news: this.news,
      },
      (i) => {
        const right = !!mission.fix!.options[i].ok;
        const change = answered(this.progress.get(mission.id), right, !this.tried.length, !!this.byHeart);
        if (!this.tried.length) this.report({ do: 'answer', id: mission.id, i });
        this.sentFix = true;
        this.tried.push(i);
        if (!right) this.sound.no();
        else this.sound.relay();
        if (Object.keys(change).length) {
          this.progress.update(mission.id, change);
          this.renderHead();
        }
        this.show('fix');
      },
      () => this.next(),
      this.paperKey(mission),
      () => this.debrief(mission, ways),
    );
  }

  private levelNote() {
    const { mission } = this;
    if (mission.level === 'draft') return h('div', { class: 'timer by-player' }, h('span', {}, t(S.edBanner)), h('a', { href: EDITOR }, t(S.edBack)));
    return this.guest ? levelBanner(this.guest, this.account) : undefined;
  }

  private get allDone() {
    return missions.every((m) => this.progress.solved(m.id));
  }

  private openHint(index: number, way?: string) {
    this.step('hint');
    this.report({ do: 'hint', id: this.mission.id, i: index, ...(way && { way }) });
    if (this.byHeart) {
      const { seen } = this.byHeart;
      seen[way ?? ''] = (seen[way ?? ''] ?? 0) | (1 << index);
    } else this.progress.update(this.mission.id, hinted(this.progress.get(this.mission.id), index, way));
    this.show('task');
  }

  /** On to the next number, then to the next open city, then to whatever is left. */
  private next() {
    if (this.mission.day) return this.region.show(this.mission, daily());
    if (this.mission.week) return this.region.show(this.mission, weekly());
    if (this.mission.level) {
      location.hash = this.mission.level === 'draft' ? EDITOR : SHELF;
      return;
    }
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
    if (tool === 'memory') {
      const m = missions.find((x) => x.id === id)!;
      this.say(fill(t(S.left), { title: t(m.title) }), t(storyOf(m)!.talk), this.paperKey(m));
      return;
    }
    if (this.desk) return this.say(t(S.watchOnly), t(S.watchOnlyText));
    if (tool === 'way') return this.avoid(id);
    // Which arm of the junction was hit is no matter for the first time.
    if (this.coach && tool === 'light') axis = this.game.needs.find((n) => n.id === id)?.axis ?? axis;
    const outcome = this.game.fire(tool, id, axis);
    if (outcome === 'cut') this.console.print(t(S.wireBusy), 'echo');
    if (outcome !== 'done') this.sound.no();
    else if (tool === 'light' || tool === 'sign') this.sound.relay();
    else if (tool === 'bridge') this.sound.bridge();
    else if (tool === 'radio') this.sound.access();
    else if (tool === 'post') this.sound.posts();
    else if (tool === 'tram') this.sound.tram();
    else if (tool === 'camera') this.sound.shutter();
    else if (tool === 'crash') this.sound.relay();
    else this.sound.motor();
    if (outcome === 'busy') this.console.print(fill(t(S.notNow), { id }), 'echo');
    else if (outcome === 'done' && this.game.map.nodes.has(id)) this.board.ping(id);
    else if (outcome === 'locked') {
      const { gear, own } = this.game.mission;
      if (tool === 'light' && own?.includes(id)) return this.say(id, fill(t(S.ownFirst), { id }));
      if (tool === 'camera' && this.game.world.gear.cameras.some((c) => c.id === id && c.sealed)) return this.say(`${t(S.camera)} ${id}: ${t(S.sealed).toLowerCase()}`, t(S.seenAround));
      const plain = !gear;
      this.say(plain ? t(S.locked) : `${t(S[tool])}: ${t(S.gearLocked)}`, t(plain ? S.noAccess : S.notHere));
    }
  }

  /** Another way for the car, chosen street by street before it leaves. */
  private avoid(street: string) {
    const [a, b] = street.split(':');
    const { game } = this;
    if (game.world.running) {
      this.sound.no();
      return this.console.print(t(S.wayLate), 'echo');
    }
    if (!game.avoid(a, b)) {
      this.sound.no();
      this.say(t(S.wayNone), t(S.wayNoneText));
      return this.told('rook');
    }
    this.sound.relay();
    this.radio.rerouted();
    this.hideVerdict();
    this.strip.show(game);
  }

  private start() {
    if (performance.now() < this.ready) return;
    this.step('try');
    this.hideVerdict();
    this.follow(true);
    this.scroll.scrollIntoView({ block: 'nearest' });
    this.refreshTown();
    this.game.launch();
    if (this.coach) this.teach('road');
    this.wall.thaw();
    this.sound.leave();
    const { horn } = this.progress.garage.wear;
    if (horn) this.sound.horn(horn);
  }

  /** The car stands at its gate again and waits. There is time to look round and to set the lights. */
  private toStart() {
    this.hideVerdict();
    this.follow(true);
    this.scroll.scrollIntoView({ block: 'nearest' });
    // The keys come back under the finger: a second click of the same double click is not an order.
    this.ready = performance.now() + 400;
    this.launch.focus({ preventScroll: true });
  }

  private refreshTown() {
    const { world } = this.game;
    if (this.desk || world.ticks < STALE || !world.calm) return;
    this.game.anew();
  }

  /** The map or the wall of monitors in the same frame. */
  private look(at: 'map' | 'wall') {
    const { used } = this.wall;
    this.shownView = used ? at : 'map';
    const wall = this.shownView === 'wall';
    const inside = this.views.contains(document.activeElement);
    this.views.hidden = !used;
    this.views.setAttribute('aria-label', t(S.views));
    this.views.replaceChildren(
      ...(['map', 'wall'] as const).map((v) => h('button', { type: 'button', class: `to-${v}`, 'aria-pressed': String(this.shownView === v), onclick: () => this.look(v) }, t(v === 'map' ? S.viewMap : S.viewWall))),
    );
    if (inside) this.focusIn(this.views, '[aria-pressed=true]');
    // The canvas keeps its size, the cameras draw from it.
    this.scroll.classList.toggle('away', wall);
    this.wall.el.hidden = !wall;
  }

  private setSpeed(n: number) {
    this.speed = n;
    this.pace.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(PACES[i][0] === n)));
  }

  private finish(run: Run) {
    const { access, mission } = this.game;
    const tip = advice(this.game, run.state, run.at);
    if (run.state !== 'arrived') this.sound.fail();
    if (this.coach) {
      if (run.state === 'arrived' && this.game.earned) {
        this.teach('home');
        store('met', '1');
      } else this.teach('drive', true);
    }
    if (mission.free && run.state === 'arrived') {
      this.sound.home();
      return this.say(t(S.freeHome), fill(t(S.freeHomeText), { t: Math.round(run.t) }));
    }
    if (run.state === 'stopped') {
      this.say(fill(t(S.stopped), { id: run.at }), t(tip));
    } else if (run.state === 'caught') {
      this.say(fill(t(S.caught), { id: run.at.startsWith('M-') ? run.at : this.goal }), t(tip));
    } else if (run.state === 'missed') {
      this.say(t(mission.gear?.stunt ? S.haulMissed : S.missed), t(tip));
    } else if (run.state === 'late') {
      this.say(t(S.late), fill(t(tip), { id: run.at }));
    } else if (run.state === 'seen') {
      this.wall.freeze(run.at);
      this.say(fill(t(S.seen), { id: run.at }), t(tip));
    } else if (run.state === 'followed') {
      this.say(t(S.followed), fill(t(tip), { n: mission.chase!.unseen! }));
    } else if (run.state === 'crashed') {
      this.say(fill(t(S.crashed), { id: run.at }), t(tip));
    } else if (!access) {
      this.say(t(S.lucky), t(tip));
    } else if (!this.game.earned) {
      this.say(t(S.lucky), t(tip));
    } else {
      const peak = Math.round(run.peak);
      const mark = this.progress.get(mission.id);
      const line = quietLine(mission);
      const closed = cities.filter((c) => !isOpen(c, this.progress.solved));
      const { found, change } = finished(mission, mark, this.game.world.used);
      this.sound.home();
      this.step('won');
      const trace = structuredClone(this.game.trace.list);
      if (mission.level === 'draft') void this.editor.fetch().then((p) => p?.finish(trace));
      else if (mission.level) void this.guestWin(mission.level, trace);
      // The shift of today has a door of its own, which also stops the clock.
      else if (!this.counts || this.account.state !== 'in') this.reportDrive(mark, trace);
      if (this.byHeart && unaided(this.byHeart.seen, found.map((w) => w.id))) change.alone = true;
      if (this.byHeart) this.byHeart.done = true;
      const had = this.progress.earned;
      this.progress.update(mission.id, { solved: true, quiet: Math.min(mark.quiet, peak), ...change });
      const fee = this.progress.earned - had;
      const ways = !mission.ways
        ? ''
        : ` ${found.length ? found.map((w) => `${t(w.name)}.`).join(' ') : t(S.ownWay)} ${fill(t(S.wayFound), {
            n: mission.ways.filter((w) => change.ways?.[w.id]?.done).length,
            all: mission.ways.length,
          })}`;
      const towns = closed.filter((c) => isOpen(c, this.progress.solved));
      if (towns.length) this.news = fill(t(S.opened), { city: towns.map((c) => t(c.name)).join(', ') });
      this.renderHead();
      if (!mark.solved || this.byHeart) this.speech.renew();
      if (this.tab === 'fix' || this.tab === 'task') this.show(this.tab);
      // One thing at a time: first the hole, then the paper.
      const hole = !!mission.fix && (!!this.byHeart || isOwed(mission, this.progress.get(mission.id)));
      const go = hole
        ? h('button', { type: 'button', class: 'key', onclick: () => (this.hideVerdict(), this.show('fix')) }, t(S.toFix))
        : h('button', { type: 'button', class: 'key', onclick: () => this.next() }, t(S.next));
      this.say(t(mission.chase ? S.escaped : mission.limit ? S.inTime : S.arrived), fill(t(mission.chase || mission.limit ? S.escapedText : S.arrivedText), { t: Math.round(run.t), p: peak }) + ways + ` ${peak <= line ? t(S.unheard) : fill(t(S.heard), { q: line })}`, go, this.gains(mission, fee), hole ? undefined : this.paperKey(mission));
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
    void account.endShift(mission.day!, hints, structuredClone(this.game.trace.list)).then((ok) => {
      const { table } = account;
      if (ok && table?.me?.seconds != null && table.day === mission.day) line.textContent = fill(t(S.placed), { place: table.me.place ?? '', all: table.total, time: timeOf(table.me.seconds) });
    });
  }

  /** Hints opened before the server kept count are told along, or an old run with hints would pass for one without. */
  private reportDrive(mark: Mark, trace: Entry[]) {
    const { id } = this.mission;
    const { me } = this.account;
    const told = (me && Object.hasOwn(me.proofs, id)) || this.progress.deeds.some((d) => d.id === id);
    if (!told && !mark.alone) {
      const list: [string | undefined, { hints: number; seen?: number }][] = this.mission.ways ? Object.entries(mark.ways ?? {}) : [[undefined, mark]];
      for (const [way, m] of list) for (let i = 0; i < 8; i++) if (opened(m) & (1 << i)) this.report({ do: 'hint', id, i, ...(way && { way }) });
    }
    this.report({ do: 'drive', id, trace });
  }

  private async guestWin(slug: string, trace: Entry[]) {
    if (this.account.state !== 'in') return;
    try {
      await this.account.guestWin(slug, trace);
      const shown = await this.account.level(slug);
      if (this.guest?.slug !== slug) return;
      // Now there is something to say about it.
      this.guest = shown;
      if (this.tab === 'task') this.show('task');
      else if (!shown.mine && shown.vote) this.verdict.querySelector('div')?.append(levelVotes(shown, this.account));
    } catch {
      /* the win is lost, the mission is not */
    }
  }

  /** The same hole outside the game. Most of the text of the site that nobody needs at first is in there. */
  private debrief(mission: Mission, ways?: string[]) {
    const { game } = this;
    return partLater(async () => (await debrief()).debriefView(mission, game, ways));
  }

  /** Tomorrow's paper about it. */
  private paperKey(m: Mission) {
    return storyOf(m) ? h('a', { class: 'key quiet', href: paperHash(m) }, t(S.paperToday)) : undefined;
  }

  private say(title: string, text: string, action?: HTMLElement, lamps?: HTMLElement, more?: HTMLElement) {
    this.verdict.replaceChildren(
      h('div', {}, h('b', {}, title), h('p', {}, ...refs(text)), lamps ?? null),
      ...(more ? [more] : []),
      ...(action ? [action] : []),
      h('button', { type: 'button', class: 'close', 'aria-label': t(S.close), onclick: () => this.hideVerdict() }, '×'),
    );
    this.verdict.classList.add('open');
    this.verdict.scrollIntoView({ block: 'nearest' });
  }

  /** The lamps, and what the passenger has paid. */
  private gains(mission: Mission, fee: number) {
    const lit = lampList(mission, this.progress.get(mission.id));
    return fee > 0 ? h('div', { class: 'gains' }, lit, h('a', { class: 'fee', href: GARAGE, title: t(S.shop) }, `+${dollars(fee)}`)) : lit;
  }

  /** Somebody from the car says it. */
  private told(who: Cast) {
    this.verdict.prepend(face(cast[who].look));
  }

  private hideVerdict() {
    this.paused = false;
    this.verdict.classList.remove('open');
    this.verdict.replaceChildren();
  }

  /** What the operators are doing to the player: the line over the map, the horn, and the first time a word from Rook. */
  private watchers() {
    const { world } = this.game;
    const { watchers, heat } = world;
    this.wire.update(watchers);
    this.alarmed = world.nerve > 0 && heat >= (this.alarmed ? 72 : 80);
    this.main.classList.toggle('alarm', this.alarmed);
    if (this.alarmed && !this.paused) this.sound.alarm();
    const news = Wire.news(watchers);
    if (!news || this.paused) return;
    const known = (load('wire') ?? '').split(' ');
    if (known.includes(news)) return;
    store('wire', [...known, news].join(' ').trim());
    this.paused = true;
    const [title, text] = { trace: [S.learnTrace, S.learnTraceText], changing: [S.learnChanging, S.learnChangingText], locked: [S.learnLocked, S.learnLockedText] }[news];
    this.say(t(title), t(text), h('button', { type: 'button', class: 'key', onclick: () => this.hideVerdict() }, t(S.learnOk)));
    this.told('rook');
  }

  /** To the console, with the list of machines on it. */
  private leave() {
    if (this.paused) this.hideVerdict();
    this.show('console');
    this.console.enter('/vpn');
    // A keyboard that covers half of a phone is no help here: the machines are keys.
    if (matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
    this.console.el.scrollIntoView({ block: 'nearest' });
  }

  /** They have come to the end of the line, or have seen too much: then `seen` says what. Nothing of this is left to chance or to a click: the computer goes off by itself. */
  private raid(seen = '') {
    const { game, console } = this;
    const { line, nets, nodes } = game.world.watchers.last;
    const way = [...line.map((id) => t(NODES[id])), t(S.wireYou)].join(' → ');
    const wrong = nodes.findLast((n) => n.burnt);
    const why = wrong ? fill(t(S.raidedWrong), { id: wrong.id, ip: wrong.ip, net: nets.find((net) => inside(wrong.ip, [net]))! }) : fill(t(S.raidedNever), { line: way });
    const [a, b = a, c = b] = game.needs.map((n) => n.id);
    this.hideVerdict();
    this.paused = true;
    this.show('console');
    console.blocked(true);
    console.el.scrollIntoView({ block: 'center' });
    this.breach.play({
      title: t(seen ? S.noticed : S.raided),
      text: t(seen ? S.noticedRaid : S.raidedText),
      lines: fill(t(seen ? S.noticedLog : S.raidLog), { line: way, node: line[0], host: game.hit?.host ?? 'bus', a, b, c }).split('\n'),
      why: seen || why,
      print: (text) => {
        console.print(text, 'bad');
        this.sound.no();
      },
      dark: () => this.sound.off(),
      close: () => this.goOn(),
    });
  }

  /** The car is at its gate, everything that has been found out works, and the town goes on. */
  private goOn() {
    this.console.blocked(false);
    this.console.print(t(S.raidedBack), 'note');
    this.toStart();
  }

  private knock() {
    if (this.paused) this.hideVerdict();
    if (!this.game.again()) return;
    this.sound.access();
    const { hit } = this.game;
    this.console.print(`${hit ? `${hit.method} http://${hit.host}${hit.target}: ` : ''}${t(S.wireSent)}`, 'echo');
  }

  /** Milliseconds from one picture to the next, on average, and how many have been counted. */
  private lag = { mean: 16, n: 0 };

  /** If the machine is too slow for the map, the map gives way and not the game. */
  private keepUp(gap: number) {
    // A pause of the whole tab says nothing.
    if (gap > 400 || this.main.hidden) return;
    const { lag } = this;
    lag.mean += (gap - lag.mean) * 0.04;
    if (++lag.n < 120 || lag.mean < 29) return;
    this.lag = { mean: 16, n: 0 };
    this.board.coarser();
  }

  private frame(now: number) {
    // Fast screens ask more often than anybody can see.
    if (now - this.last < 11) return void requestAnimationFrame((next) => this.frame(next));
    this.keepUp(now - this.last);
    // A background tab must not fast-forward the city when it comes back.
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { world } = this.game;
    if (world.wreck?.stage === 'crashed' && this.heard !== world.wreck) this.sound.crash();
    this.heard = world.wreck?.stage === 'crashed' ? world.wreck : null;
    if (world.bumped && !this.bumped) this.sound.crash();
    this.bumped = world.bumped;
    const first = this.coach?.stage === 'send' ? world.signals.get('M-15')! : null;
    const pace = first && (first.axis !== 'NS' || first.stage !== 'green' || first.rest < 2) ? SLOW : this.speed;
    this.clock += dt * pace;
    this.sound.live(!this.main.hidden, Number.isFinite(world.danger) ? Math.max(0, Math.min(1, 1 - (world.danger - 2) / 22)) : 0, world.running && world.patrols.length > 0);
    if (this.main.hidden) {
      // Nobody sees the city: it waits.
      this.clock = 0;
      requestAnimationFrame((next) => this.frame(next));
      return;
    }
    if (this.paused) this.clock = 0;
    this.watchers();
    while (this.clock >= STEP) {
      this.replay?.step();
      beforeStep();
      this.game.world.step(STEP);
      this.clock -= STEP;
    }
    if (!world.running) this.refreshTown();
    if (this.setup) carryOut(this.game, this.orders);
    if (this.coach?.stage === 'road') {
      const click = nextClick(this.game);
      this.board.hint = click?.id ?? '';
      coachLine(this.pane, this.game, click);
    }
    this.radio.update(dt * pace);
    this.board.draw(dt, now / 1000, STEP - this.clock);
    this.wall.update(dt * pace, now / 1000, this.shownView === 'wall');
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

  /** A thing the operators have looked up at, in a word. */
  private noted({ what, id, amount }: { what: Tool | 'refused' | 'hammer'; id: string; amount: number }) {
    return `${what === 'refused' ? t(S.noteRefused) : what === 'hammer' ? fill(t(S.noteHammer), { id }) : what === 'light' ? id : `${t(S[what])} ${id}`} +${Math.round(amount * 10) / 10}%`;
  }

  /** What the gauge means. Written anew each time somebody looks at it. */
  private explain() {
    const { world, mission } = this.game;
    const list = world.notes.slice(0, 3).map((n) => this.noted(n)).join(', ');
    const row = (at: number, text: Text) => h('span', { class: 'tip-row' }, h('b', {}, `${at}%`), h('span', {}, t(text)));
    this.about.replaceChildren(
      row(quietLine(mission), S.watchersQuiet),
      ...(world.nerve > 1 ? [row(TRACE.from, S.watchersSearch), row(KEYS.from, S.watchersKeys)] : []),
      row(100, S.watchersEnd),
      h('span', { class: 'tip-note' }, fill(t(S.watchersCost), { light: mission.chase ? 4.5 : 9 })),
      ...(list ? [h('span', { class: 'tip-note' }, fill(t(S.watchersLast), { list }))] : []),
    );
  }

  private idle(access: boolean): string {
    if (this.desk) return t(this.desk.question ? S.idleTrace : S.idlePatch);
    const { mission, owns } = this.game;
    if (!mission.gear) return t(access ? S.open : S.locked);
    if (!access) return t(S.lockedGear);
    const { aim } = this.gear;
    if (!owns(aim)) return t(S.openGear);
    return t({ light: S.aimLight, radio: S.aimRadio, truck: S.aimTruck, crash: S.aimCrash, taxi: S.aimTaxi }[aim]);
  }

  /** Where those the crew waits for are going. */
  private onTheHook(): string {
    const { world } = this.game;
    const prey = world.prey!;
    if (prey.stage === 'taken') return fill(t(S.taking), { n: Math.ceil(prey.wait) });
    const way = world.preyWay;
    const first = prey.cars[0];
    const on = way.includes(prey.lane) || prey.cars.some((c) => c.lane === prey.lane);
    return fill(t(on ? S.luringOn : S.luringOff), { who: t(prey.plan.name), id: first ? (first.inTurn && first.next ? first.next.to : first.lane.to) : prey.plan.from });
  }

  private onTheWay(id: string): string {
    if (this.desk) return fill(t(this.desk.question ? S.watching : CHECKS[this.mission.case!.check.kind].way), { id });
    const { patrols, danger, boarding, visited, hidden, run } = this.game.world;
    const stop = this.game.places[visited + 1];
    if (boarding && !(danger < 7)) return fill(t(S.boarding), { id: stop.letter, name: t(stop.place.name) });
    if (hidden) return t(S.inside);
    const { stunt } = this.mission.gear ?? {};
    if (stunt && !(danger < 4)) {
      const { hauler, jumps, car, limit } = this.game.world;
      if (stunt.kind === 'tow') return fill(t(S.towing), { id, n: Math.max(0, Math.ceil(limit - run.t)) });
      if (stunt.kind === 'jump') return fill(t(S.jumping), { id, n: jumps, all: stunt.least });
      if (!hauler || !car) return t(S.haulWait);
      return fill(t(S.hauling), { id, at: hauler.inTurn && hauler.next ? hauler.next.to : hauler.lane.to });
    }
    if (!patrols.length && this.mission.limit) return fill(t(S.timeLeft), { id, n: Math.max(0, Math.ceil(this.mission.limit - run.t)) });
    if (!patrols.length) return fill(t(S.driving), { id });
    return fill(t(danger < 7 ? S.near : S.chased), { id, n: Math.round(danger) });
  }

  private renderStatus() {
    this.renderTimer();
    const { world, access } = this.game;
    const { run, car, heat } = world;
    const { ambush } = this.mission;
    const text =
      run.state === 'countdown'
        ? fill(t(ambush ? S.countdownAmbush : run.t > COUNTDOWN ? S.waitGap : S.countdown), { n: Math.ceil(run.t), who: ambush ? t(ambush.name) : '' })
        : run.state === 'luring'
          ? this.onTheHook()
        : run.state === 'driving' && car
          ? this.onTheWay(world.ahead.startsWith('M-') ? world.ahead : this.goal)
          : this.idle(access);
    const lit = Math.min(CELLS, Math.ceil((heat / 100) * CELLS));
    const [fresh] = world.notes;
    const note = fresh && world.ticks - fresh.at < 75 ? this.noted(fresh) : '';
    const key = `${text}|${lit}|${world.running}|${!!this.desk}|${note}`;
    if (key === this.shown) return;
    this.shown = key;
    this.status.textContent = text;
    this.status.classList.toggle('hot', world.patrols.length > 0 && world.danger < 7);
    const { desk } = this;
    this.launch.textContent = t(!desk ? (ambush ? S.launchAmbush : S.launch) : world.running ? S.nightSkip : desk.question ? S.nightWas : CHECKS[this.mission.case!.check.kind].go);
    this.launch.disabled = world.running && !desk;
    this.gauge.parentElement!.hidden = !!desk || !!this.setup;
    const line = quietLine(this.mission);
    [...this.gauge.children].forEach((c, i) => {
      c.className = `${i < lit ? (i * 5 < line ? 'on' : i * 5 < 70 ? 'on wary' : 'on alarm') : ''}${i * 5 === line ? ' mark' : ''}`;
    });
    this.gauge.setAttribute('aria-valuenow', String(Math.round(heat)));
    this.mood.textContent = note || `${t(S.attention)}: ${t(heat <= line ? S.calm : heat < 70 ? S.wary : S.alarm)}`;
  }
}
