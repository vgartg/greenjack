import type { Desk } from '../cases/desk';
import { filterRows, parseFilter, pieces, tally } from '../cases/filter';
import type { Row } from '../cases/types';
import { h, refs } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

/** Enough to see the picture, few enough to read. */
const CHIPS = 9;

const quoted = (word: string) => (/\s/.test(word) ? `"${word}"` : word);

/** The logs as a printout, with a question above and a filter in between. */
export class Logs {
  readonly el = h('div', { class: 'logs' });
  private desk!: Desk;
  private top = h('div', { class: 'asked', 'aria-live': 'polite' });
  private streams = h('div', { class: 'streams', role: 'group' });
  private input = h('input', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', oninput: () => this.onInput() });
  private clear = h('button', { type: 'button', class: 'mini', onclick: () => this.setFilter('') });
  private count = h('p', { class: 'count', role: 'status' });
  private chips = h('div', { class: 'tally', role: 'group' });
  private paper = h('ol', { class: 'paper' });

  constructor(
    private onFound: (n: number) => void,
    private toPatch: () => void,
  ) {
    const sieve = h('div', { class: 'sieve' }, h('div', { class: 'sieve-line' }, this.input, this.clear), this.chips, this.count);
    this.el.append(this.top, this.streams, sieve, h('div', { class: 'printer' }, this.paper));
  }

  show(desk: Desk) {
    this.desk = desk;
    this.render();
  }

  /** Called by a click on a filter in a hint. */
  look(filter: string) {
    const { question } = this.desk;
    if (question) this.desk.log = question.log;
    this.desk.filter = filter;
    this.render();
  }

  render() {
    this.input.placeholder = t(S.sieveHint);
    this.input.setAttribute('aria-label', t(S.sieve));
    this.clear.textContent = t(S.sieveClear);
    this.chips.setAttribute('aria-label', t(S.tally));
    this.streams.setAttribute('aria-label', t(S.logs));
    this.input.value = this.desk.filter;
    this.renderTop();
    this.renderStreams();
    this.renderRows();
  }

  private onInput() {
    this.desk.filter = this.input.value;
    this.renderRows();
  }

  private setFilter(text: string) {
    this.input.value = text;
    this.onInput();
    this.input.focus({ preventScroll: true });
  }

  /** Adds a word to the filter, or takes it out if it is there. */
  private toggle(word: string, not: boolean) {
    const piece = `${not ? '-' : ''}${quoted(word)}`;
    const had = this.desk.filter.split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/).filter(Boolean);
    const rest = had.filter((x) => x !== piece && x !== (not ? quoted(word) : `-${quoted(word)}`));
    this.desk.filter = (had.includes(piece) ? rest : [...rest, piece]).join(' ');
    this.input.value = this.desk.filter;
    this.renderRows();
  }

  private renderTop() {
    const { desk } = this;
    const { questions, logs } = desk.mission.case!;
    const q = desk.question;
    const told = desk.found.length
      ? h('ol', { class: 'told' }, ...desk.found.map((row, i) => h('li', {}, h('button', { type: 'button', title: t(S.toLine), onclick: () => this.goTo(row) }, row.time), ' ', t(questions[i].told))))
      : null;
    if (!q) {
      this.top.replaceChildren(
        h('p', { class: 'asked-n' }, t(S.traced)),
        told!,
        h('button', { type: 'button', class: 'key', onclick: () => this.toPatch() }, t(S.toPatch)),
      );
      return;
    }
    const log = logs.find((l) => l.id === q.log)!;
    this.top.replaceChildren(
      h('p', { class: 'asked-n' }, fill(t(S.questionOf), { n: desk.found.length + 1, all: questions.length })),
      h('p', { class: 'asked-q' }, t(q.ask)),
      h('p', { class: 'note' }, desk.hard ? t(S.pointAny) : fill(t(S.pointAt), { log: t(log.name) })),
      ...(told ? [told] : []),
    );
  }

  /** Back to a line found before, whatever the filter says now. */
  private goTo(row: Row) {
    this.desk.log = row.log;
    this.desk.filter = '';
    this.desk.open = row;
    this.render();
    this.paper.querySelector('.open')?.scrollIntoView({ block: 'center' });
  }

  private renderStreams() {
    const { desk } = this;
    this.streams.replaceChildren(
      ...desk.mission.case!.logs.map(({ id, name }) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(id === desk.log),
            class: !desk.hard && desk.question?.log === id ? 'asked-here' : undefined,
            onclick: () => {
              desk.log = id;
              desk.open = null;
              this.render();
              this.streams.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
            },
          },
          t(name),
          h('small', {}, String(desk.logs[id].length)),
        ),
      ),
    );
  }

  private renderRows() {
    const { desk } = this;
    const all = desk.logs[desk.log];
    const rows = filterRows(all, desk.filter);
    const words = parseFilter(desk.filter);
    this.clear.hidden = !desk.filter;
    this.count.textContent = rows.length === all.length ? fill(t(S.rowsAll), { n: all.length }) : fill(t(S.rowsSome), { n: rows.length, all: all.length });
    const on = (word: string, not: boolean) => words.some((w) => w.not === not && w.word === word.toLowerCase());
    const kept = tally(rows).slice(0, CHIPS);
    // What is filtered out stays in reach, or there is no way back but the keyboard.
    const out = words.filter((w) => w.not).map((w) => ({ text: w.word, n: 0 }));
    this.chips.replaceChildren(
      ...[...kept, ...out].map(({ text, n }) =>
        h(
          'span',
          { class: `chip${n ? '' : ' gone'}` },
          h('button', { type: 'button', 'aria-pressed': String(on(text, false)), title: fill(t(S.only), { id: text }), onclick: () => this.toggle(text, !n) }, text, n ? h('small', {}, String(n)) : null),
          n ? h('button', { type: 'button', class: 'minus', title: fill(t(S.without), { id: text }), 'aria-label': fill(t(S.without), { id: text }), onclick: () => this.toggle(text, true) }, '−') : null,
        ),
      ),
    );
    const marks = words.filter((w) => !w.not).map((w) => w.word);
    this.paper.replaceChildren(...rows.map((r) => this.row(r, marks)));
    if (!rows.length) this.paper.append(h('li', { class: 'nothing' }, t(S.rowsNone)));
  }

  private row(row: Row, marks: string[]): HTMLElement {
    const { desk } = this;
    const open = desk.open === row;
    const n = desk.found.indexOf(row) + 1;
    const excuse = desk.missed === row ? desk.excuse : null;
    const li: HTMLElement = h(
      'li',
      { class: [open && 'open', n && 'hit', excuse && 'miss'].filter(Boolean).join(' ') },
      h(
        'button',
        {
          type: 'button',
          class: 'row',
          'aria-expanded': String(open),
          onclick: () => {
            // Somebody who selects text to copy it does not want the line to close.
            if (String(getSelection())) return;
            desk.open = open ? null : row;
            this.swap();
          },
        },
        h('time', {}, ...marked(row.time, marks)),
        h('span', { class: 'line' }, ...print(row.text, marks)),
        n ? h('b', { class: 'stamp', title: t(S.found) }, String(n)) : null,
      ),
      open ? this.unfolded(row, excuse) : null,
    );
    return li;
  }

  private unfolded(row: Row, excuse: ReturnType<() => Desk['excuse']>): HTMLElement {
    const { desk } = this;
    const q = desk.question;
    return h(
      'div',
      { class: 'unfolded' },
      row.more && h('pre', {}, ...refs(row.more)),
      q && !desk.found.includes(row)
        ? row.log === q.log || (desk.hard && desk.missed !== row)
          ? h('button', { type: 'button', class: 'key', disabled: !!excuse, onclick: () => this.answer(row) }, t(S.thisOne))
          : h('p', { class: desk.hard ? 'excuse' : 'note', role: desk.hard ? 'alert' : undefined }, desk.hard ? t(S.wrongLog) : fill(t(S.otherLog), { log: t(desk.mission.case!.logs.find((l) => l.id === q.log)!.name) }))
        : null,
      excuse && h('p', { class: 'excuse', role: 'alert' }, ...refs(t(excuse))),
    );
  }

  private answer(row: Row) {
    const right = this.desk.answer(row);
    if (right) this.desk.open = null;
    this.swap();
    if (!right) return;
    this.renderTop();
    this.renderStreams();
    this.top.classList.remove('fresh');
    void this.top.offsetWidth;
    this.top.classList.add('fresh');
    this.top.scrollIntoView({ block: 'nearest' });
    this.onFound(this.desk.found.length);
  }

  /** Draws the lines again without losing the place or the focus. */
  private swap() {
    this.renderRows();
    this.paper.querySelector<HTMLElement>('.open .row')?.focus({ preventScroll: true });
    this.paper.querySelector('.open')?.scrollIntoView({ block: 'nearest' });
  }
}

/** Words of the filter as if drawn over with a marker. */
function marked(text: string, marks: string[]): (Node | string)[] {
  if (!marks.length) return [text];
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.split(re).map((part, i) => (i % 2 ? h('mark', {}, part) : part));
}

/** A line with its address, answer and names of junctions set apart. */
function print(text: string, marks: string[]): (Node | string)[] {
  const out: (Node | string)[] = [];
  let at = 0;
  const plain = (s: string) => refs(s).forEach((x) => out.push(...(typeof x === 'string' ? marked(x, marks) : [x])));
  for (const p of pieces(text)) {
    plain(text.slice(at, p.at));
    const bad = /^[45]\d\d$/.test(p.text);
    out.push(h('span', { class: bad ? 'bad' : /^\d+\./.test(p.text) ? 'who' : 'piece' }, ...marked(p.text, marks)));
    at = p.at + p.text.length;
  }
  plain(text.slice(at));
  return out;
}
