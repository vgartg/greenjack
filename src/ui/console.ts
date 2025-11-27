import type { Game } from '../game';
import { run } from '../shell/shell';
import { h } from './dom';
import { t } from './i18n';
import { S } from './strings';

const KEEP = 300;

export class Console {
  readonly el: HTMLElement;
  private out = h('div', { class: 'out', role: 'log', tabindex: '0' });
  private input = h('input', {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'send',
  });
  private go = h('button', { type: 'submit' });
  private past: string[] = [];
  private at = 0;
  private game!: Game;

  constructor() {
    this.input.addEventListener('keydown', (e) => this.recall(e));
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
      h('div', { class: 'prompt' }, h('span', { 'aria-hidden': 'true' }, '>'), this.input, this.go),
    );
    this.relabel();
  }

  relabel() {
    this.input.setAttribute('aria-label', t(S.input));
    this.go.textContent = t(S.run);
  }

  start(game: Game) {
    this.game = game;
    this.out.replaceChildren();
    this.input.value = '';
    this.print(t(S.greet), 'note');
  }

  print(text: string, kind: 'in' | 'answer' | 'bad' | 'note' | 'good' | 'echo') {
    const { out } = this;
    out.append(h('pre', { class: kind }, text));
    while (out.childElementCount > KEEP) out.firstElementChild!.remove();
    out.scrollTop = out.scrollHeight;
  }

  /** Puts a command on the prompt without running it. */
  suggest(line: string) {
    this.input.value = line;
    this.input.focus();
  }

  focus() {
    this.input.focus({ preventScroll: true });
    this.out.scrollTop = this.out.scrollHeight;
  }

  private submit() {
    const line = this.input.value.trim();
    if (!line) return;
    this.input.value = '';
    if (this.past[this.past.length - 1] !== line) this.past.push(line);
    this.at = this.past.length;
    if (line === 'clear') {
      this.out.replaceChildren();
      return;
    }
    this.print(line, 'in');
    try {
      const answer = run(this.game, line);
      if (answer) this.print(answer, /^HTTP [45]/.test(answer) ? 'bad' : 'answer');
    } catch (e) {
      this.print(e instanceof Error ? e.message : String(e), 'bad');
    }
  }

  private recall(e: KeyboardEvent) {
    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!step || !this.past.length) return;
    e.preventDefault();
    this.at = Math.max(0, Math.min(this.past.length, this.at + step));
    this.input.value = this.past[this.at] ?? '';
  }
}
