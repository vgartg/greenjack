import { h } from './dom';

export type Kind = 'cmd' | 'opt' | 'str' | 'url' | 'var' | 'hot';

const TOKENS =
  /(?<str>'[^']*'?|"(?:\\[\s\S]|[^"\\])*"?)|(?<hot>\bFUZZ\b)|(?<var>\$\(|\$\{?\w+\}?|^[A-Za-z_]\w*(?==))|(?<url>\bhttps?:\/\/[^\s"'<>]+)|(?<opt>(?<=\s)--?[A-Za-z][\w-]*)|(?<cmd>\b(?:curl|jwt|fuzz|together|each|b64|url|bus|crc|xor|sniff|route|echo|help|vars|cookies|clear)\b)/gm;

/** A command in colours: a quote that is not closed shows at once. */
export function paint(text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  let at = 0;
  let head = true;
  for (const m of text.matchAll(TOKENS)) {
    const kind = Object.entries(m.groups!).find(([, v]) => v !== undefined)![0] as Kind;
    const gap = text.slice(at, m.index);
    // Command names count only where a command starts.
    if (kind === 'cmd' && !(head && !gap.trim()) && !/(^|\n|\$\(|\bfuzz\s+\S+\s+)\s*$/.test(text.slice(0, m.index))) continue;
    head = false;
    if (gap) out.push(gap);
    if (kind === 'str') out.push(h('span', { class: 'str' }, ...inside(m[0])));
    else out.push(h('span', { class: kind }, m[0]));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** Variables work inside double quotes, so they stay visible there. */
function inside(s: string): (Node | string)[] {
  if (s[0] !== '"') return s.split(/(\bFUZZ\b)/).map((p) => (p === 'FUZZ' ? h('span', { class: 'hot' }, p) : p));
  return s.split(/(\$\{?\w+\}?|\$\(|\bFUZZ\b)/).map((p, i) => (i % 2 ? h('span', { class: p === 'FUZZ' ? 'hot' : 'var' }, p) : p));
}

/**
 * A text area that wraps and grows with its text. The coloured copy underneath
 * sets the size, so both always break lines in the same places.
 */
export class Field {
  readonly input: HTMLTextAreaElement;
  readonly el: HTMLElement;
  private copy = h('pre', { 'aria-hidden': 'true' });

  constructor(
    props: Record<string, unknown> = {},
    private colour = false,
  ) {
    this.input = h('textarea', {
      rows: '1',
      spellcheck: 'false',
      autocomplete: 'off',
      autocapitalize: 'off',
      autocorrect: 'off',
      ...props,
    });
    this.input.addEventListener('input', () => this.redraw());
    this.el = h('div', { class: 'field' }, this.copy, this.input);
  }

  get value() {
    return this.input.value;
  }
  set value(v: string) {
    this.input.value = v;
    this.redraw();
  }

  /** Puts text in place of the selection, as if it had been typed. */
  insert(text: string, from = this.input.selectionStart, to = this.input.selectionEnd) {
    this.input.setRangeText(text, from, to, 'end');
    this.input.dispatchEvent(new Event('input'));
    this.input.focus();
  }

  toEnd() {
    this.input.setSelectionRange(this.value.length, this.value.length);
    this.el.scrollTop = this.el.scrollHeight;
  }

  private redraw() {
    // A trailing line break needs something after it to take up space.
    this.copy.replaceChildren(...(this.colour ? paint(this.value) : [this.value]), '\u200b');
  }
}
