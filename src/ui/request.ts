import type { Game } from '../game';
import { makeReq, type Req } from '../net/http';
import { formatRes } from '../shell/shell';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

/** A form for people who would rather edit a request than type curl. */
export class RequestForm {
  readonly el: HTMLElement;
  private method = h('select', {}, ...['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => h('option', {}, m)));
  private url = h('input', { type: 'text', spellcheck: 'false', autocapitalize: 'off' });
  private headers = h('textarea', { rows: '3', spellcheck: 'false', autocapitalize: 'off' });
  private body = h('textarea', { rows: '3', spellcheck: 'false', autocapitalize: 'off' });
  private recent = h('select', {});
  private answer = h('pre', { class: 'answer', tabindex: '0', 'aria-live': 'polite' });
  private send = h('button', { type: 'submit', class: 'key' });
  private labels: [HTMLElement, () => string][] = [];
  private game!: Game;

  constructor() {
    const field = (el: HTMLElement, text: () => string, cls = '') => {
      const span = h('span', {});
      this.labels.push([span, text]);
      return h('label', { class: cls }, span, el);
    };
    this.recent.addEventListener('change', () => {
      const req = this.game.history[Number(this.recent.value)];
      if (req) this.load(req);
    });
    this.el = h(
      'form',
      {
        class: 'request',
        onsubmit: (e: Event) => {
          e.preventDefault();
          this.submit();
        },
      },
      field(this.recent, () => t(S.recent)),
      h('div', { class: 'line' }, field(this.method, () => t(S.method)), field(this.url, () => t(S.url), 'grow')),
      field(this.headers, () => t(S.headers)),
      field(this.body, () => t(S.body)),
      this.send,
      field(this.answer, () => t(S.answer)),
    );
    this.relabel();
  }

  relabel() {
    for (const [el, text] of this.labels) el.textContent = text();
    this.send.textContent = t(S.send);
    if (!this.answer.dataset.full) this.answer.textContent = t(S.noAnswer);
    if (this.game) this.refresh();
  }

  start(game: Game, url: string) {
    this.game = game;
    this.method.value = 'GET';
    this.url.value = url;
    this.headers.value = '';
    this.body.value = '';
    delete this.answer.dataset.full;
    this.relabel();
  }

  /** The console may have added requests since the tab was last open. */
  refresh() {
    const items = this.game.history.map((r, i) =>
      h('option', { value: i }, `${r.method} ${r.host}${r.target}${r.body ? ` ${r.body}` : ''}`),
    );
    this.recent.replaceChildren(h('option', { value: '' }, t(S.pick)), ...items);
    this.recent.disabled = !items.length;
  }

  private load(req: Req) {
    this.method.value = req.method;
    this.url.value = `http://${req.host}${req.target}`;
    this.headers.value = Object.entries(req.headers)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    this.body.value = req.body;
  }

  private submit() {
    const headers: Record<string, string> = {};
    for (const line of this.headers.value.split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    this.answer.dataset.full = '1';
    try {
      const req = makeReq(this.method.value, this.url.value, headers, this.body.value.trim());
      const res = this.game.request(req);
      this.answer.textContent = res ? formatRes(res, true) : fill(t(S.noHost), { id: req.host });
    } catch {
      this.answer.textContent = t(S.badUrl);
    }
    this.refresh();
  }
}
