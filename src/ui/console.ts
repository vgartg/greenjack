import { startOf } from '../city/nodes';
import type { Game } from '../game';
import type { Req } from '../net/http';
import { common, complete, SLASH } from '../shell/complete';
import { parseCurl } from '../shell/curl';
import { TOPICS } from '../shell/help';
import { latinM, run } from '../shell/shell';
import { commands, words } from '../shell/words';
import { answerBody, copyButton } from './answer';
import { h, refs } from './dom';
import { Field, paint } from './field';
import { t } from './i18n';
import { fill, S } from './strings';

const KEEP = 300;
const OFFER = 8;
/** So many letters of it outlive the page, the newest ones. */
const LETTERS = 150_000;
const LINES = 100;

type Kind = 'answer' | 'bad' | 'note' | 'good' | 'echo';

export class Console {
  readonly el: HTMLElement;
  private out = h('div', { class: 'out', role: 'log', tabindex: '0' });
  private field = new Field({ enterkeyhint: 'send' }, true);
  private choices = h('div', { class: 'choices', role: 'status' });
  private go = h('button', { type: 'submit' });
  /** What was typed, in all missions. */
  past: string[] = [];
  /** What stands on the screen, to be written there again. */
  private log: [kind: Kind | 'line' | 'reply' | 'help', text: string][] = [];
  private at = 0;
  /** What was typed before walking into the history. */
  private draft = '';
  private urls: string[] = [];
  private game!: Game;

  constructor(private toForm: (req: Req) => void) {
    const { input } = this.field;
    input.addEventListener('keydown', (e) => this.onKey(e));
    input.addEventListener('input', () => this.offerSlash());
    this.el = h(
      'form',
      {
        class: 'console',
        onsubmit: (e: Event) => {
          e.preventDefault();
          this.submit();
        },
      },
      this.out,
      this.choices,
      h('div', { class: 'prompt' }, h('span', { 'aria-hidden': 'true' }, '>'), this.field.el, this.go),
    );
    // The whole strip is the prompt, not only its first line.
    this.el.querySelector('.prompt')!.addEventListener('click', (e) => {
      if (e.target !== this.go && document.activeElement !== input) input.focus();
    });
    this.relabel();
  }

  relabel() {
    this.field.input.setAttribute('aria-label', t(S.input));
    this.go.textContent = t(S.run);
  }

  start(game: Game, urls: string[]) {
    this.game = game;
    this.urls = urls;
    this.wipe();
    this.choices.replaceChildren();
    this.field.value = '';
    this.draft = '';
    this.at = this.past.length;
    this.print(t(S.greet), 'note');
  }

  private wipe() {
    this.out.replaceChildren();
    this.log = [];
  }

  /** Nothing while the screen belongs to somebody else. */
  keep() {
    if (this.field.input.disabled) return null;
    let room = LETTERS;
    const from = this.log.findLastIndex(([, text]) => (room -= text.length) < 0) + 1;
    return { log: this.log.slice(from), past: this.past.slice(-LINES), draft: this.field.value };
  }

  resume({ log, past, draft }: NonNullable<ReturnType<Console['keep']>>) {
    this.wipe();
    for (const [kind, text] of log) {
      if (kind === 'line') this.entry(text);
      else if (kind === 'reply') this.showAnswer(text);
      else if (kind === 'help') this.showHelp(text);
      else this.print(text, kind);
    }
    this.past = past;
    this.at = past.length;
    this.field.value = draft;
  }

  print(text: string, kind: Kind) {
    this.log.push([kind, text]);
    this.add(h('pre', { class: kind }, ...(kind === 'good' ? refs(text) : [text])));
  }

  /** A slash alone opens the list of commands, more letters narrow it down. */
  private offerSlash() {
    const { value } = this.field;
    const about = { '/help': S.slashHelp, '/route': S.slashRoute, '/vpn': S.slashVpn, '/cookies': S.slashCookies, '/vars': S.slashVars, '/clear': S.slashClear } as const;
    const fit = /^\/\w*$/.test(value) ? SLASH.filter((x) => x.startsWith(value)) : [];
    this.choices.replaceChildren(
      ...fit.map((x) =>
        h(
          'button',
          {
            type: 'button',
            class: 'slash',
            onclick: () => {
              this.field.value = x;
              this.submit();
              this.field.input.focus();
            },
          },
          h('b', {}, x),
          h('span', {}, t(about[x as keyof typeof about])),
        ),
      ),
    );
  }

  /** The machines as keys, for those without a keyboard. */
  private offerNodes() {
    const { nodes, nets } = this.game.world.watchers;
    this.choices.replaceChildren(
      ...(nodes.length ? [h('span', { class: 'nets' }, fill(t(S.wireSearch), { nets: nets.map((net) => `${startOf(net)}*`).join(', ') }))] : []),
      ...nodes.filter((n) => !n.burnt).map((n) => h('button', { type: 'button', class: 'mini node', onclick: () => this.enter(`/vpn ${n.id}`) }, h('b', {}, n.id), ` ${n.ip}`)),
    );
    // The keys have taken some of the room.
    this.out.scrollTop = this.out.scrollHeight;
  }

  /** Nothing can be typed and everything turns red, or back to normal. */
  blocked(on: boolean) {
    this.el.classList.toggle('blocked', on);
    this.field.input.disabled = on;
    this.choices.replaceChildren();
    if (!on) this.wipe();
  }

  /** Puts a command on the prompt without running it. */
  suggest(line: string) {
    this.choices.replaceChildren();
    this.field.value = line;
    this.field.input.focus();
    this.field.toEnd();
  }

  /** As if it had been typed. */
  enter(line: string) {
    this.field.value = line;
    this.submit();
  }

  focus() {
    this.field.input.focus({ preventScroll: true });
    this.out.scrollTop = this.out.scrollHeight;
  }

  private add(el: HTMLElement) {
    const { out } = this;
    out.append(el);
    while (out.childElementCount > KEEP) out.firstElementChild!.remove();
    if (this.log.length > KEEP) this.log.splice(0, this.log.length - KEEP);
    out.scrollTop = out.scrollHeight;
  }

  private submit() {
    const text = this.field.value.trim();
    this.choices.replaceChildren();
    if (!text) return;
    this.field.value = '';
    this.draft = '';
    if (this.past[this.past.length - 1] !== text) this.past.push(text);
    this.at = this.past.length;
    for (const line of commands(text)) this.exec(line);
  }

  private exec(line: string) {
    if (/^\/?clear$/.test(line)) {
      this.wipe();
      return;
    }
    this.entry(line);
    if (/^\/?help$/.test(line)) return this.showHelp(TOPICS[0].id);
    try {
      const answer = run(this.game, line);
      if (answer) this.showAnswer(answer);
    } catch (e) {
      this.print(e instanceof Error ? e.message : String(e), 'bad');
    }
    if (/^\s*\/?vpn\b/.test(line)) this.offerNodes();
  }

  /** A card with one topic at a time. An example goes to the prompt, and nothing runs by itself. */
  private showHelp(id: string) {
    const kept: (typeof this.log)[number] = ['help', id];
    this.log.push(kept);
    const card = h('section', { class: 'manual' });
    const url = this.urls[0] ?? 'http://host/path';
    const draw = (id: string) => {
      kept[1] = id;
      const topic = TOPICS.find((x) => x.id === id) ?? TOPICS[0];
      card.replaceChildren(
        h(
          'div',
          { class: 'topics', role: 'group', 'aria-label': t(S.helpTopics) },
          ...TOPICS.map((x) =>
            h(
              'button',
              {
                type: 'button',
                'aria-pressed': String(x === topic),
                onclick: () => {
                  draw(x.id);
                  card.querySelector<HTMLElement>('[aria-pressed=true]')!.focus({ preventScroll: true });
                },
              },
              t(x.name),
            ),
          ),
        ),
        h('p', { class: 'how' }, t(S.helpHow)),
        h(
          'ul',
          {},
          ...topic.entries.map(({ about, line, extra = [] }) => {
            const ready = line.replace('{url}', url);
            return h(
              'li',
              {},
              h('p', {}, t(about)),
              h('button', { type: 'button', class: 'sample', onclick: () => this.suggest(ready) }, ...paint(ready)),
              extra.length ? h('dl', {}, ...extra.map(([code, what]) => h('div', {}, h('dt', {}, code), h('dd', {}, t(what))))) : null,
            );
          }),
        ),
        h('p', { class: 'keys' }, t(S.helpKeys)),
      );
    };
    draw(id);
    this.add(card);
    // Begin at the top of the card, whatever its length.
    this.out.scrollTop = card.offsetTop - this.out.offsetTop - 8;
  }

  private entry(line: string) {
    this.log.push(['line', line]);
    const tools = [
      h('button', { type: 'button', class: 'mini', onclick: () => this.suggest(line) }, t(S.edit)),
      copyButton(() => line, t(S.copy), t(S.copied)),
    ];
    const req = this.requestOf(line);
    if (req) tools.unshift(h('button', { type: 'button', class: 'mini', onclick: () => this.toForm(req) }, t(S.toForm)));
    this.add(h('div', { class: 'entry' }, h('pre', { class: 'in' }, ...paint(line)), h('div', { class: 'tools' }, ...tools)));
  }

  private requestOf(line: string): Req | null {
    if (!/^curl\s/.test(line) || line.includes('$(')) return null;
    try {
      return parseCurl(words(latinM(line), this.game.vars).slice(1)).req;
    } catch {
      return null;
    }
  }

  private showAnswer(answer: string) {
    const cut = answer.startsWith('HTTP ') ? answer.indexOf('\n\n') : -1;
    const bad = /^HTTP [45]/.test(answer);
    if (cut < 0) return this.print(answer, bad ? 'bad' : 'answer');
    this.log.push(['reply', answer]);
    const pick = (value: string) => {
      this.choices.replaceChildren();
      this.field.insert(value);
    };
    this.add(
      h(
        'pre',
        { class: bad ? 'bad' : 'answer' },
        h('b', {}, answer.slice(0, cut)),
        '\n\n',
        ...answerBody(answer.slice(cut + 2), pick, t(S.insert)),
      ),
    );
  }

  private onKey(e: KeyboardEvent) {
    // While an input method is composing, Enter belongs to it.
    if (e.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.submit();
    } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      // With nothing to complete, Tab leaves the field as everywhere else.
      if (this.complete()) e.preventDefault();
    } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) {
      e.preventDefault();
      this.wipe();
    } else if (e.key === 'Escape') this.choices.replaceChildren();
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') this.recall(e, e.key === 'ArrowUp' ? -1 : 1);
  }

  private complete(): boolean {
    const { input, value } = this.field;
    if (input.selectionStart !== input.selectionEnd) return false;
    const caret = input.selectionStart;
    const urls = [...new Set([...this.game.history.map(({ req }) => `http://${req.host}${req.path}`), ...this.urls])];
    const found = complete(value, caret, { urls, vars: Object.keys(this.game.vars), nodes: this.game.world.watchers.nodes.map((n) => n.id) });
    if (!found) return false;
    const { from, options } = found;
    const put = (text: string) => this.field.insert(text, from, input.selectionStart);
    if (options.length === 1) {
      put(options[0]);
      return true;
    }
    const head = common(options);
    if (head.length > caret - from) put(head);
    this.choices.replaceChildren(
      ...options.slice(0, OFFER).map((o) =>
        h(
          'button',
          {
            type: 'button',
            class: 'mini',
            onclick: () => {
              put(o);
              this.choices.replaceChildren();
            },
          },
          o,
        ),
      ),
    );
    return true;
  }

  /** Arrows move inside a long command first and reach the history from its edge. */
  private recall(e: KeyboardEvent, step: -1 | 1) {
    if (e.shiftKey || e.altKey || e.ctrlKey || !this.past.length) return;
    const { input, value } = this.field;
    const untouched = value === (this.past[this.at] ?? '') && input.selectionStart === value.length;
    const edge = step < 0 ? input.selectionStart === 0 : input.selectionStart === value.length;
    const line = parseFloat(getComputedStyle(input).lineHeight);
    const single = input.clientHeight < line * 3;
    if (!untouched && !edge && !single) return;
    const next = Math.max(0, Math.min(this.past.length, this.at + step));
    if (next === this.at) return;
    e.preventDefault();
    if (this.at === this.past.length) this.draft = value;
    this.at = next;
    this.choices.replaceChildren();
    this.field.value = this.past[next] ?? this.draft;
    this.field.toEnd();
  }
}
