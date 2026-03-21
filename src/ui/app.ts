import { nodes, WIDTH, type Axis } from '../city/map';
import { Traffic } from '../city/traffic';
import type { Run } from '../city/world';
import { Game } from '../game';
import { missions } from '../missions';
import { Progress } from '../progress';
import { Board } from './board';
import { Console } from './console';
import { h } from './dom';
import { fixView } from './fix';
import { getLang, setLang, t } from './i18n';
import { RequestForm } from './request';
import { fill, S } from './strings';
import { Strip } from './strip';
import { taskView } from './task';

const TABS = ['task', 'console', 'request', 'fix'] as const;
type Tab = (typeof TABS)[number];

const STEP = 1 / 30;
const CELLS = 20;

export class App {
  private progress = new Progress();
  private index = 0;
  private game!: Game;
  private tab: Tab = 'task';
  private tried: number[] = [];
  private slow = false;
  private clock = 0;
  private last = 0;
  private shown = '';

  private board: Board;
  private strip = new Strip((id, axis) => this.pick(id, axis));
  private scroll = h('div', { class: 'scroll' });
  private console = new Console();
  private request = new RequestForm();

  private head = h('header', {});
  private tabs = h('div', { class: 'tabs', role: 'tablist' });
  private pane = h('div', { class: 'pane', role: 'tabpanel', id: 'pane', tabindex: '-1' });
  private verdict = h('div', { class: 'verdict', role: 'status' });
  private launch = h('button', { type: 'button', class: 'launch', onclick: () => this.start() });
  private pace = h('button', { type: 'button', class: 'pace', onclick: () => this.togglePace() });
  private status = h('p', { class: 'status' });
  private gauge = h('div', { class: 'gauge', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  private mood = h('span', {});

  constructor(root: HTMLElement) {
    this.board = new Board((id, axis) => this.pick(id, axis), t(S.board));
    this.scroll.append(this.board.el);
    for (let i = 0; i < CELLS; i++) this.gauge.append(h('i', {}));
    root.append(
      this.head,
      h(
        'main',
        {},
        h(
          'section',
          { class: 'panel' },
          h('div', { class: 'frame' }, this.scroll, this.verdict),
          this.strip.el,
          h(
            'div',
            { class: 'controls' },
            this.launch,
            this.status,
            h('div', { class: 'attention' }, this.mood, this.gauge),
            this.pace,
          ),
        ),
        h('section', { class: 'desk' }, this.tabs, this.pane),
      ),
    );
    const saved = missions.findIndex((m) => !this.progress.get(m.id).solved);
    this.open(saved < 0 ? 0 : saved);
    document.fonts.addEventListener('loadingdone', () => this.board.paintBase());
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
    if (import.meta.env.DEV) Object.assign(window, { app: this });
  }

  private get mission() {
    return missions[this.index];
  }

  private open(index: number) {
    this.index = index;
    this.tried = [];
    this.game = new Game(this.mission, {
      access: (id) => {
        // After the answer to the command that did it.
        queueMicrotask(() => this.console.print(fill(t(S.gotAccess), { id }), 'good'));
        this.board.ping(id);
        this.hideVerdict();
      },
      runEnd: (run) => this.finish(run),
      replay: (what, answer) => this.console.print(`${what}: ${answer}`, 'echo'),
    });
    this.board.show(this.game);
    this.strip.show(this.game);
    this.follow(true);
    this.console.start(this.game);
    this.request.start(this.game, this.firstUrl());
    this.hideVerdict();
    this.renderHead();
    this.show('task');
  }

  private firstUrl() {
    return this.mission.known.map((k) => /http:[^}\s]+/.exec(k.en)?.[0]).find(Boolean) ?? '';
  }

  private renderHead() {
    const refocus = this.head.contains(document.activeElement)
      ? document.activeElement!.closest('.lang')
        ? '[aria-pressed=true]'
        : '[aria-current]'
      : '';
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
      h(
        'nav',
        { 'aria-label': t(S.mission) },
        ...missions.map((m, i) => {
          const mark = this.progress.get(m.id);
          const fixed = mark.solved && (mark.fixed || !m.fix);
          const state = fixed ? t(S.fixed) : mark.solved ? t(S.solved) : '';
          const label = `${t(S.mission)} ${i}: ${t(m.title)}${state ? `, ${state}` : ''}`;
          return h(
            'button',
            {
              type: 'button',
              class: `pick${mark.solved ? ' solved' : ''}${fixed ? ' fixed' : ''}`,
              'aria-label': label,
              title: label,
              'aria-current': i === this.index ? 'true' : undefined,
              onclick: () => this.open(i),
            },
            String(i),
          );
        }),
      ),
      h(
        'div',
        { class: 'lang' },
        ...(['en', 'ru'] as const).map((l) =>
          h('button', { type: 'button', 'aria-pressed': String(getLang() === l), onclick: () => this.switchLang(l) }, l.toUpperCase()),
        ),
      ),
    );
    if (refocus) this.focusIn(this.head, refocus);
  }

  /** Rebuilt parts lose keyboard focus, so hand it back. */
  private focusIn(root: HTMLElement, selector: string) {
    root.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }

  private switchLang(lang: 'en' | 'ru') {
    if (lang === getLang()) return;
    setLang(lang);
    this.console.relabel();
    this.request.relabel();
    this.board.paintBase();
    this.strip.show(this.game);
    this.hideVerdict();
    this.shown = '';
    this.renderHead();
    this.show(this.tab);
  }

  private show(tab: Tab) {
    const changed = tab !== this.tab;
    const inTabs = this.tabs.contains(document.activeElement);
    const inPane = this.pane.contains(document.activeElement);
    this.tab = tab;
    this.tabs.replaceChildren(
      ...TABS.map((name) =>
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
    if (tab === 'request') {
      this.request.refresh();
      return this.request.el;
    }
    if (tab === 'task') {
      return taskView(
        mission,
        mark,
        (code) => {
          this.show('console');
          this.console.suggest(code);
        },
        () => {
          this.progress.update(mission.id, { hints: mark.hints + 1 });
          this.show('task');
        },
      );
    }
    return fixView(
      mission,
      { solved: mark.solved, tried: this.tried, last: this.index === missions.length - 1 },
      (i) => {
        this.tried.push(i);
        if (mission.fix!.options[i].ok) {
          this.progress.update(mission.id, { fixed: true });
          this.renderHead();
        }
        this.show('fix');
      },
      () => this.open(this.index + 1),
    );
  }

  private pick(id: string, axis: Axis) {
    if (this.game.aim(id, axis)) this.board.ping(id);
    else this.say(t(S.locked), t(S.noAccess));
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
    } else if (run.state === 'noticed') {
      this.say(t(S.noticed), t(S.noticedText), again);
    } else if (!access) {
      this.say(t(S.lucky), t(S.luckyText));
    } else {
      const peak = Math.round(run.peak);
      const mark = this.progress.get(mission.id);
      this.progress.update(mission.id, { solved: true, quiet: Math.min(mark.quiet, peak) });
      this.renderHead();
      if (this.tab === 'fix') this.show('fix');
      const go = mission.fix
        ? h('button', { type: 'button', class: 'key', onclick: () => (this.hideVerdict(), this.show('fix')) }, t(S.toFix))
        : h('button', { type: 'button', class: 'key', onclick: () => this.open(this.index + 1) }, t(S.next));
      this.say(t(S.arrived), fill(t(S.arrivedText), { t: Math.round(run.t), p: peak }), go);
      this.verdict.classList.add('good');
    }
  }

  private say(title: string, text: string, action?: HTMLElement) {
    this.verdict.classList.remove('good');
    this.verdict.replaceChildren(
      h('div', {}, h('b', {}, title), h('p', {}, text)),
      action ?? h('button', { type: 'button', class: 'key', onclick: () => this.hideVerdict() }, t(S.close)),
    );
    this.verdict.classList.add('open');
    this.scroll.scrollIntoView({ block: 'nearest' });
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
    while (this.clock >= STEP) {
      this.game.world.step(STEP);
      this.clock -= STEP;
    }
    this.board.draw(dt, now / 1000);
    this.strip.update();
    this.follow(false);
    this.renderStatus();
    requestAnimationFrame((next) => this.frame(next));
  }

  /** On a phone the board is wider than the screen: keep the car in the middle. */
  private follow(toStart: boolean) {
    const { scroll } = this;
    if (scroll.scrollWidth <= scroll.clientWidth) return;
    const { car, route } = this.game.world;
    if (!car && !toStart) return;
    const x = car ? Traffic.pose(car)[0] : nodes.get(route[0])!.x;
    scroll.scrollLeft = (x / WIDTH) * scroll.scrollWidth - scroll.clientWidth / 2;
  }

  private renderStatus() {
    const { world, access } = this.game;
    const { run, car, heat } = world;
    const text =
      run.state === 'countdown'
        ? fill(t(S.countdown), { n: Math.ceil(run.t) })
        : run.state === 'driving' && car
          ? fill(t(S.driving), { id: world.ahead.startsWith('J') ? world.ahead : t({ en: 'B', ru: 'Б' }) })
          : t(access ? S.open : S.locked);
    const lit = Math.min(CELLS, Math.ceil((heat / 100) * CELLS));
    const key = `${text}|${lit}|${world.running}`;
    if (key === this.shown) return;
    this.shown = key;
    this.status.textContent = text;
    this.launch.textContent = t(S.launch);
    this.launch.disabled = world.running;
    [...this.gauge.children].forEach((c, i) => c.classList.toggle('on', i < lit));
    this.gauge.setAttribute('aria-valuenow', String(Math.round(heat)));
    this.mood.textContent = `${t(S.attention)}: ${t(heat < 35 ? S.calm : heat < 70 ? S.wary : S.alarm)}`;
  }
}
