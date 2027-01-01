import type { Game, Sent } from '../game';
import { makeReq, reason, type Req, type Res } from '../net/http';
import { parseCurl, toCurl } from '../shell/curl';
import { latinM } from '../shell/shell';
import { words } from '../shell/words';
import { answerBody, copyButton } from './answer';
import { h } from './dom';
import { Field } from './field';
import { t } from './i18n';
import { fill, S } from './strings';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const COMMON = ['Authorization', 'Content-Type', 'Cookie', 'X-Api-Key', 'X-Forwarded-For', 'X-Real-IP', 'Origin', 'Referer'];
const PARTS = ['params', 'headers', 'body', 'cookies', 'history'] as const;
type Part = (typeof PARTS)[number];

interface Row {
  on: boolean;
  name: string;
  value: string;
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
};
/** Encodes what would break the address and leaves the rest readable. */
const encode = (s: string) => s.replace(/[%&+#\s]/g, (c) => encodeURIComponent(c));

/** Builds a request by hand, looks at the answer, changes one thing, sends again. */
export class RequestForm {
  readonly el: HTMLElement;
  private method = 'GET';
  private url = new Field({ enterkeyhint: 'send' });
  private headers: Row[] = [];
  private body = new Field();
  private part: Part = 'params';
  private last: { res: Res | null; host: string } | null = null;
  private error = '';
  private view: 'body' | 'headers' = 'body';
  /** A value from the answer that is about to become a variable. */
  private saving = '';
  private game!: Game;

  private bar = h('div', { class: 'bar' });
  private tabs = h('div', { class: 'parts', role: 'tablist' });
  private editor = h('div', { class: 'editor' });
  private answer = h('div', { class: 'reply', 'aria-live': 'polite' });

  constructor(private toConsole: (line: string) => void) {
    this.url.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      this.submit();
    });
    this.url.input.addEventListener('input', () => {
      if (/^\s*curl\s/.test(this.url.value)) this.fromCurl();
      else if (/\n/.test(this.url.value)) this.url.value = this.url.value.replace(/\s*\n\s*/g, '');
      this.renderTabs();
      if (this.part === 'params') this.renderEditor();
    });
    this.body.input.addEventListener('input', () => {
      this.renderTabs();
      this.renderBodyNote();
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
      this.bar,
      this.tabs,
      this.editor,
      this.answer,
      h('datalist', { id: 'header-names' }, ...COMMON.map((c) => h('option', { value: c }))),
    );
  }

  relabel() {
    this.url.input.setAttribute('aria-label', t(S.url));
    this.url.input.placeholder = t(S.urlHint);
    this.body.input.setAttribute('aria-label', t(S.body));
    this.body.input.placeholder = '{"phase":"NS"}';
    if (!this.game) return;
    this.renderBar();
    this.renderTabs();
    this.renderEditor();
    this.renderAnswer();
  }

  start(game: Game, url: string) {
    this.game = game;
    this.fill('GET', url, [], '');
    this.part = 'params';
    this.last = null;
    this.error = '';
    this.saving = '';
    this.relabel();
  }

  keep() {
    const { method, url, headers, body, part } = this;
    return { method, url: url.value, headers: headers.filter((r) => r.name || r.value), body: body.value, part };
  }

  resume(kept: ReturnType<RequestForm['keep']>) {
    this.fill(kept.method, kept.url, [], kept.body);
    this.headers = kept.headers;
    if (PARTS.includes(kept.part)) this.part = kept.part;
    this.relabel();
  }

  /** The console may have added requests, cookies and variables since the tab was last open. */
  refresh() {
    this.renderTabs();
    if (this.part === 'cookies' || this.part === 'history') this.renderEditor();
  }

  load(req: Req) {
    this.fill(req.method, `http://${req.host}${req.target}`, Object.entries(req.headers), req.body);
    this.part = req.body ? 'body' : Object.keys(req.headers).length ? 'headers' : 'params';
    this.relabel();
  }

  private fill(method: string, url: string, headers: [string, string][], body: string) {
    this.method = METHODS.includes(method) ? method : 'GET';
    this.url.value = url;
    this.headers = headers.map(([name, value]) => ({ on: true, name, value }));
    this.body.value = body;
  }

  private fromCurl() {
    try {
      this.load(parseCurl(words(this.url.value.trim(), this.game.vars).slice(1)).req);
    } catch {
      /* not finished yet: keep it as text */
    }
  }

  private pickedHeaders(): [string, string][] {
    return this.headers.filter((r) => r.on && r.name.trim()).map((r) => [r.name.trim(), r.value.trim()]);
  }

  /** $NAME from the console works in every field. An unknown name stays as it is. */
  private expand = (s: string) =>
    latinM(s).replace(/\$(?:\{(\w+)\}|([A-Za-z_]\w*))/g, (all, a, b) => (Object.hasOwn(this.game.vars, a ?? b) ? this.game.vars[a ?? b] : all));

  private submit() {
    this.error = '';
    this.saving = '';
    this.view = 'body';
    try {
      const headers = Object.fromEntries(this.pickedHeaders().map(([k, v]) => [k, this.expand(v)]));
      const req = makeReq(this.method, this.expand(this.url.value), headers, this.expand(this.body.value.trim()));
      this.last = { res: this.game.request(req), host: req.host };
    } catch {
      this.last = null;
      this.error = t(S.badUrl);
    }
    this.renderAnswer();
    this.refresh();
    this.answer.scrollIntoView({ block: 'nearest' });
  }

  private renderBar() {
    const method = h(
      'select',
      { 'aria-label': t(S.method), 'data-method': this.method },
      ...METHODS.map((m) => h('option', { selected: m === this.method }, m)),
    );
    method.addEventListener('change', () => {
      this.method = method.value;
      method.dataset.method = method.value;
    });
    const curl = () => toCurl(this.method, this.url.value, this.pickedHeaders(), this.body.value.trim());
    this.bar.replaceChildren(
      h('div', { class: 'address' }, method, this.url.el, h('button', { type: 'submit', class: 'key' }, t(S.send))),
      h(
        'div',
        { class: 'also' },
        h('button', { type: 'button', class: 'mini', onclick: () => this.toConsole(curl()) }, t(S.toConsole)),
        copyButton(curl, t(S.copyCurl), t(S.copied)),
      ),
    );
  }

  private counts(): Record<Part, number> {
    return {
      params: this.query().length,
      headers: this.pickedHeaders().length,
      body: this.body.value.trim() ? 1 : 0,
      cookies: Object.keys(this.game.jar).length,
      history: this.game.history.length,
    };
  }

  private renderTabs() {
    const counts = this.counts();
    const had = this.tabs.contains(document.activeElement);
    this.tabs.replaceChildren(
      ...PARTS.map((p) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': String(p === this.part),
            onclick: () => {
              this.part = p;
              this.renderTabs();
              this.renderEditor();
            },
          },
          t(S[p]),
          counts[p] ? h('i', {}, p === 'body' ? '•' : String(counts[p])) : null,
        ),
      ),
    );
    if (had) this.tabs.querySelector<HTMLElement>('[aria-selected=true]')!.focus({ preventScroll: true });
  }

  /** Raw pieces between ? and #, so that editing one parameter leaves the others untouched. */
  private query(): string[] {
    const q = this.url.value.indexOf('?');
    return q < 0 ? [] : this.url.value.slice(q + 1).split('&').filter(Boolean);
  }

  private setQuery(parts: string[]) {
    const q = this.url.value.indexOf('?');
    const base = q < 0 ? this.url.value : this.url.value.slice(0, q);
    this.url.value = parts.length ? `${base}?${parts.join('&')}` : base;
    this.renderTabs();
  }

  private renderEditor() {
    const views: Record<Part, () => (Node | null)[]> = {
      params: () => this.viewParams(),
      headers: () => this.viewHeaders(),
      body: () => this.viewBody(),
      cookies: () => this.viewCookies(),
      history: () => this.viewHistory(),
    };
    this.editor.replaceChildren(...views[this.part]().filter((x) => x !== null));
  }

  private cell(value: string, label: string, onInput: (v: string) => void, list = ''): HTMLElement {
    const field = list
      ? h('input', { type: 'text', value, list, 'aria-label': label, placeholder: label, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' })
      : null;
    if (field) {
      field.addEventListener('input', () => onInput(field.value));
      return field;
    }
    const area = new Field({ 'aria-label': label, placeholder: label });
    area.value = value;
    area.input.addEventListener('input', () => onInput(area.value));
    return area.el;
  }

  private remove(what: string, onclick: () => void) {
    return h('button', { type: 'button', class: 'drop', 'aria-label': `${t(S.remove)} ${what}`, title: t(S.remove), onclick }, '×');
  }

  private viewParams() {
    const parts = this.query();
    const rows = [...parts, ''].map((raw, i) => {
      const eq = raw.indexOf('=');
      let name = decode(eq < 0 ? raw : raw.slice(0, eq));
      let value = eq < 0 ? '' : decode(raw.slice(eq + 1));
      const save = () => {
        const now = this.query();
        if (name || value) now[i] = `${encode(name).replace(/=/g, '%3D')}=${encode(value)}`;
        else now.splice(i, 1);
        this.setQuery(now);
      };
      return h(
        'div',
        { class: 'row' },
        this.cell(name, t(S.name), (v) => ((name = v), save())),
        this.cell(value, t(S.value), (v) => ((value = v), save())),
        i < parts.length
          ? this.remove(name, () => {
              this.setQuery(this.query().filter((_, k) => k !== i));
              this.renderEditor();
            })
          : null,
      );
    });
    return [...rows, h('p', { class: 'aside' }, t(S.paramsNote))];
  }

  private viewHeaders() {
    if (!this.headers.length || this.headers.at(-1)!.name) this.headers.push({ on: true, name: '', value: '' });
    const rows = this.headers.map((r, i) => {
      const box = h('input', { type: 'checkbox', 'aria-label': fill(t(S.use), { id: r.name }), checked: r.on });
      box.addEventListener('change', () => {
        r.on = box.checked;
        this.renderTabs();
      });
      return h(
        'div',
        { class: 'row' },
        box,
        this.cell(r.name, t(S.name), (v) => ((r.name = v), this.renderTabs()), 'header-names'),
        this.cell(r.value, t(S.value), (v) => ((r.value = v), this.renderTabs())),
        r.name
          ? this.remove(r.name, () => {
              this.headers.splice(i, 1);
              this.renderTabs();
              this.renderEditor();
            })
          : null,
      );
    });
    const more = h('button', { type: 'button', class: 'mini' }, t(S.addHeader));
    more.addEventListener('click', () => {
      this.headers.push({ on: true, name: '', value: '' });
      this.renderEditor();
      this.editor.querySelector<HTMLElement>('.row:nth-last-of-type(1) input[type=text]')?.focus();
    });
    return [...rows, more];
  }

  private note = h('div', { class: 'aside' });

  private viewBody() {
    this.renderBodyNote();
    return [h('div', { class: 'body-box' }, this.body.el), this.note];
  }

  /** Says how a server will read the body, before it is sent. */
  private renderBodyNote() {
    const text = this.body.value.trim();
    if (!text) return this.note.replaceChildren(t(S.bodyEmpty));
    if (text[0] === '{' || text[0] === '[') {
      try {
        const data = JSON.parse(text);
        const pretty = JSON.stringify(data, null, 2);
        const tidy = () => {
          this.body.value = pretty;
          this.renderBodyNote();
        };
        return this.note.replaceChildren(
          h('b', { class: 'fine' }, t(S.jsonOk)),
          ...(pretty === text ? [] : [' ', h('button', { type: 'button', class: 'mini', onclick: tidy }, t(S.tidy))]),
        );
      } catch (e) {
        return this.note.replaceChildren(h('b', { class: 'broken' }, t(S.jsonBad)), ` ${(e as Error).message}`);
      }
    }
    if (text[0] === '<') return this.note.replaceChildren('XML');
    const fields = text.split('&').map((p) => {
      const i = p.indexOf('=');
      return h('li', {}, h('code', {}, `${decode(i < 0 ? p : p.slice(0, i))} = ${i < 0 ? '' : decode(p.slice(i + 1))}`));
    });
    return this.note.replaceChildren(t(S.formAs), h('ul', {}, ...fields));
  }

  private viewCookies() {
    const { jar } = this.game;
    const names = Object.keys(jar);
    return [
      ...names.map((name) =>
        h(
          'div',
          { class: 'row' },
          h('code', {}, name),
          this.cell(jar[name], t(S.value), (v) => (jar[name] = v)),
          this.remove(name, () => {
            delete jar[name];
            this.renderTabs();
            this.renderEditor();
          }),
        ),
      ),
      h('p', { class: 'aside' }, t(names.length ? S.cookiesNote : S.cookiesNone)),
    ];
  }

  private viewHistory() {
    const { history } = this.game;
    if (!history.length) return [h('p', { class: 'aside' }, t(S.historyNone))];
    const line = ({ req, status }: Sent) =>
      h(
        'button',
        { type: 'button', onclick: () => this.load(req) },
        h('b', { class: status >= 200 && status < 400 ? 'fine' : 'broken' }, status ? String(status) : '—'),
        h('span', { class: 'verb' }, req.method),
        h('span', { class: 'where' }, `${req.host}${req.target}`, req.body ? h('small', {}, req.body.slice(0, 160)) : null),
      );
    return [h('div', { class: 'past' }, ...history.map(line))];
  }

  private renderAnswer() {
    if (this.error) return this.answer.replaceChildren(h('p', { class: 'aside' }, this.error));
    if (!this.last) return this.answer.replaceChildren(h('p', { class: 'aside' }, t(S.noAnswer)));
    const { res, host } = this.last;
    if (!res) return this.answer.replaceChildren(h('p', { class: 'status-line broken' }, fill(t(S.noHost), { id: host })));
    const tab = (view: 'body' | 'headers', label: string) =>
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': String(this.view === view),
          onclick: () => {
            this.view = view;
            this.renderAnswer();
            this.answer.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
          },
        },
        label,
      );
    const names = Object.entries(res.headers);
    const pick = (value: string) => {
      this.saving = value;
      this.renderAnswer();
      this.answer.querySelector<HTMLInputElement>('.keep input')?.select();
    };
    const content =
      this.view === 'headers'
        ? names.flatMap(([k, v]) => [h('span', { class: 'key-name' }, k), `: ${v}\n`])
        : res.body
          ? answerBody(res.body, pick, t(S.keep))
          : [t(S.emptyBody)];
    this.answer.replaceChildren(
      h(
        'div',
        { class: 'status-line' },
        h('b', { class: res.status < 400 ? 'fine' : 'broken' }, `${res.status} ${reason(res.status)}`),
        h('span', {}, fill(t(S.bytes), { n: new TextEncoder().encode(res.body).length })),
        tab('body', t(S.answerBody)),
        tab('headers', `${t(S.headers)} ${names.length}`),
        copyButton(() => res.body, t(S.copy), t(S.copied)),
      ),
      ...(this.saving ? [this.keeper()] : []),
      h('pre', { class: 'answer', tabindex: '0' }, ...content),
    );
  }

  private keeper(): HTMLElement {
    const name = h('input', { type: 'text', value: 'T', 'aria-label': t(S.name), spellcheck: 'false', autocapitalize: 'off', maxlength: '20' });
    const save = () => {
      const id = name.value.trim().replace(/^\$/, '');
      if (!/^[A-Za-z_]\w*$/.test(id)) return name.focus();
      this.game.vars[id] = this.saving;
      this.saving = '';
      this.renderAnswer();
      this.answer.querySelector('.status-line')!.after(h('p', { class: 'aside kept' }, fill(t(S.kept), { id })));
    };
    name.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      save();
    });
    return h(
      'div',
      { class: 'keep' },
      h('span', {}, t(S.keepAs)),
      h('span', { class: 'dollar' }, '$', name),
      h('button', { type: 'button', class: 'mini', onclick: save }, t(S.save)),
      h('code', {}, this.saving),
    );
  }
}
