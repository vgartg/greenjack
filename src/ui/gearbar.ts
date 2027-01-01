import { toolsOf, type Tool } from '../city/gear';
import { CLASH, LASTS, TAPE } from '../city/world';
import type { Game } from '../game';
import { h } from './dom';
import { spots } from './devices';
import { t } from './i18n';
import { fill, S } from './strings';

/** Tools that need a target on the map. The others have a button of their own. */
export type Aimed = 'light' | 'radio' | 'truck' | 'crash' | 'taxi';
const AIMED: Tool[] = ['light', 'radio', 'truck', 'crash', 'taxi'];

interface Key {
  tool: Tool;
  id: string;
  el: HTMLButtonElement;
  state: HTMLElement;
  shown: string;
}

/** A key for everything in this mission that can be switched besides the lights. */
export class GearBar {
  readonly el = h('div', { class: 'gear', role: 'group' });
  /** What the next click on the map does. */
  aim: Aimed = 'light';
  private keys: Key[] = [];
  private game!: Game;

  constructor(private onFire: (tool: Tool, id: string) => void) {}

  show(game: Game, keep = false) {
    this.game = game;
    const tools = toolsOf(game.mission);
    const aimed = tools.filter((x): x is Aimed => AIMED.includes(x));
    if (!keep) this.aim = aimed[0] ?? 'light';
    const all = spots(game.world).filter((s) => !game.world.gear.cameras.some((c) => c.id === s.id && c.sealed));
    this.keys = tools.flatMap((tool): Key[] => {
      // One thing to aim and nothing else to choose from: a key all the same, it shows the state.
      if (AIMED.includes(tool)) return [this.key(tool, '')];
      return all.filter((s) => s.tool === tool).map((s) => this.key(tool, s.id));
    });
    this.el.setAttribute('aria-label', t(S.gear));
    this.el.hidden = tools.length === 1 && tools[0] === 'light';
    this.el.replaceChildren(...this.keys.map((k) => k.el));
    this.update();
  }

  private key(tool: Tool, id: string): Key {
    const state = h('small', {});
    const el = h(
      'button',
      {
        type: 'button',
        onclick: () => {
          if (id || !this.game.owns(tool)) return this.onFire(tool, id);
          this.aim = tool as Aimed;
          this.update();
        },
      },
      h('b', {}, id || t(S[`${tool}Short`])),
      h('span', {}, t(S[tool]), state),
    );
    el.dataset.tool = tool;
    return { tool, id, el, state, shown: '' };
  }

  update() {
    if (this.el.hidden) return;
    for (const k of this.keys) {
      const owned = this.game.owns(k.tool);
      const [text, part] = owned ? this.state(k) : [t(S.gearLocked), 0];
      const aiming = AIMED.includes(k.tool) && owned && this.aim === k.tool;
      const shown = `${text}|${part.toFixed(2)}|${aiming}|${owned}`;
      if (shown === k.shown) continue;
      k.shown = shown;
      k.state.textContent = text;
      k.el.classList.toggle('shut', !owned);
      k.el.style.setProperty('--left', String(part));
      if (AIMED.includes(k.tool)) k.el.setAttribute('aria-pressed', String(aiming));
    }
  }

  /** Words and the part of the time that is left. */
  private state({ tool, id }: Key): [string, number] {
    const { world } = this.game;
    const { gear } = world;
    const left = (n: number, all: number): [string, number] => [fill(t(S.seconds), { n: Math.ceil(n) }), n / all];
    const rest = (n: number): [string, number] => [fill(t(S.restFor), { n: Math.ceil(n) }), 0];
    const ready: [string, number] = [t(S.ready), 0];
    if (tool === 'radio') return world.decoy ? left(world.decoy.left, LASTS.radio) : world.radioRest ? rest(world.radioRest) : ready;
    if (tool === 'truck') return [fill(t(S.trucksLeft), { n: world.trucksLeft }), 0];
    if (tool === 'light') return ready;
    if (tool === 'crash') {
      const { wreck, crashRest } = world;
      if (!wreck) return crashRest ? rest(crashRest) : ready;
      return wreck.stage === 'open' ? [t(S.crashOpen), wreck.left / CLASH] : [fill(t(S.crashLeft), { n: Math.ceil(wreck.left) }), wreck.left / LASTS.crash];
    }
    if (tool === 'taxi') {
      const { taxi, taxiRest } = world;
      if (!taxi) return taxiRest ? rest(taxiRest) : ready;
      return taxi.known ? [t(S.taxiKnown), 0] : taxi.check ? [fill(t(S.taxiHeld), { n: Math.ceil(taxi.check) }), taxi.check / LASTS.taxi] : [t(S.taxiGoes), 1];
    }
    if (tool === 'sign') {
      const s = gear.signs.find((x) => x.id === id)!;
      return s.left ? left(s.left, LASTS.sign) : ready;
    }
    if (tool === 'bridge') {
      const b = gear.bridges.find((x) => x.id === id)!;
      return b.stage === 'bell' ? [t(S.bell), 1] : b.stage === 'up' ? left(b.left, LASTS.bridge) : ready;
    }
    if (tool === 'post') {
      const p = gear.posts.find((x) => x.id === id)!;
      return p.left ? [fill(t(S.postDown), { n: Math.ceil(p.left) }), p.left / LASTS.post] : ready;
    }
    if (tool === 'camera') {
      const c = gear.cameras.find((x) => x.id === id)!;
      if (c.left) return [fill(t(S.taping), { n: Math.ceil(c.left) }), c.left / LASTS.camera];
      return [t(c.ago < TAPE ? S.onTape : S.onAir), 0];
    }
    if (tool === 'tram') {
      const { stage, left } = gear.tram!;
      if (stage === 'stuck') return [fill(t(S.tramStuck), { n: Math.ceil(left) }), left / LASTS.tram];
      return [t(stage === 'ready' ? S.tramReady : stage === 'rolling' ? S.tramRolling : S.tramComing), stage === 'rolling' ? 1 : 0];
    }
    if (tool === 'power') return gear.power!.out ? left(gear.power!.out, LASTS.power) : gear.power!.rest ? rest(gear.power!.rest) : ready;
    return gear.garage!.open ? left(gear.garage!.open, LASTS.garage) : ready;
  }
}
