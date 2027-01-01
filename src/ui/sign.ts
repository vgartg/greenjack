import { ApiError, type Account, type Ticks } from '../account';
import { cities } from '../cities';
import { rankOf } from '../marks';
import { isObvious } from '../passwords';
import type { Progress } from '../progress';
import { copyButton } from './answer';
import { Dialog } from './dialog';
import { h } from './dom';
import { getLang, t } from './i18n';
import { countLamps } from './region';
import { consentBoxes, docLink, type Boxes } from './legal';
import { ME } from './names';
import { fill, S } from './strings';

type Page = 'login' | 'register' | 'recover' | 'me' | 'name' | 'password' | 'newCode' | 'unlink' | 'delete' | 'asks' | 'join' | 'panel';
type Key = keyof typeof S;
type Values = Record<string, string>;

/** What the server may answer, and the field it is about. Without a field it is said above the button. */
const ERRORS: Record<string, [Key, string?]> = {
  name: ['errName', 'name'],
  password: ['errPassword', 'password'],
  obvious: ['errObvious', 'password'],
  rude: ['errRude', 'name'],
  blocked: ['errBlocked'],
  taken: ['errTaken', 'name'],
  consent: ['errConsent'],
  late: ['errLate'],
  login: ['errLogin'],
  code: ['errCode'],
  wrong: ['errWrong', 'old'],
  mismatch: ['errMismatch', 'name'],
  only: ['errOnly'],
  wait: ['errWait'],
  offline: ['errOffline'],
  session: ['errSession'],
};

const NOTICES: Record<string, Key> = { linked: 'ghLinked', taken: 'ghTaken', denied: 'ghDenied', wait: 'ghWait', failed: 'ghFailed' };

interface Field {
  name: string;
  el: HTMLElement;
  input: HTMLInputElement;
  /** What is wrong with the value, or null. */
  check: (value: string) => Key | null;
  say: (text: string) => void;
}

const NAME = /^[\p{L}\p{N}_.-]{3,24}$/u;
const needed = (key: Key) => (v: string) => (v.trim() ? null : key);
const goodName = (v: string): Key | null => (!v.trim() ? 'errNoName' : NAME.test(v.trim()) ? null : 'errName');

/** 0 to 3: too short or well known, fine, good, very good. */
function strength(password: string, name: string) {
  if (password.length < 8 || isObvious(password, name)) return 0;
  const kinds = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter((r) => r.test(password)).length;
  const score = password.length + kinds * 2;
  return score >= 22 ? 3 : score >= 16 ? 2 : 1;
}

/** Signing in and up, and the page of the account. There is no e-mail: a code shown once brings a lost password back. */
export class SignDialog {
  private dialog = new Dialog('sign');
  private page: Page = 'login';
  private code = '';
  private notice: Key | '' = '';

  constructor(
    private account: Account,
    private progress: Progress,
  ) {}

  get open() {
    return this.dialog.open;
  }

  show(page: Page = this.account.state === 'in' ? (this.account.me!.asks ? 'asks' : 'me') : this.account.progressIsHere() ? 'register' : 'login') {
    this.page = page;
    this.notice = '';
    this.render();
    // From one page of the sheet to the next the focus would get lost.
    const first = this.dialog.el.querySelector<HTMLElement>('form input') ?? this.dialog.el.querySelector<HTMLElement>('.sheet .key, .close');
    first?.focus({ preventScroll: true });
  }

  /** What came of the trip to GitHub. */
  tell(result: string) {
    if (result === 'new') return this.show('join');
    this.show();
    this.notice = NOTICES[result] ?? 'ghFailed';
    this.render();
  }

  /** Something has changed elsewhere. A form that is being filled in stays as it is. */
  refresh() {
    const { state } = this.account;
    const outside = ['login', 'register', 'recover', 'join'].includes(this.page);
    if (this.code) return;
    if (this.page === 'asks' && state === 'in' && this.account.me!.asks) return;
    if (state === 'in' && (this.page === 'me' || this.page === 'asks' || outside)) this.page = this.account.me!.asks ? 'asks' : 'me';
    else if (state === 'in' || outside) return;
    else this.page = 'login';
    const ticking = document.activeElement?.matches('.me-page input');
    this.render();
    if (ticking) this.dialog.el.querySelector<HTMLElement>('.me-page input')?.focus({ preventScroll: true });
  }

  private render() {
    const { account } = this;
    if (this.code) return this.dialog.show(t(S.codeTitle), this.viewCode());
    const views: Record<Page, () => HTMLElement> = {
      login: () => this.viewLogin(),
      register: () => this.viewRegister(),
      recover: () => this.viewRecover(),
      me: () => this.viewMe(),
      name: () => this.viewName(),
      password: () => this.viewPassword(),
      newCode: () => this.viewNewCode(),
      unlink: () => this.viewUnlink(),
      delete: () => this.viewDelete(),
      asks: () => this.viewAsks(),
      join: () => this.viewJoin(),
      panel: () => this.viewPanel(),
    };
    const titles: Record<Page, string> = {
      login: t(S.account),
      register: t(S.account),
      recover: t(S.recover),
      me: account.name,
      name: t(S.rename),
      password: t(account.me?.password ? S.changePassword : S.setPassword),
      newCode: t(S.newCode),
      unlink: t(S.unlink),
      delete: t(S.remove_),
      asks: t(S.asksTitle),
      panel: t(S.adminPanel),
      join: t(S.account),
    };
    const notice = this.notice && h('p', { class: `notice${this.notice === 'ghLinked' ? ' good' : ''}`, role: 'status' }, t(S[this.notice]));
    this.dialog.show(titles[this.page], notice || null, views[this.page]());
  }

  private choice(page: Page) {
    return h(
      'div',
      { class: 'choice' },
      ...(['login', 'register'] as const).map((p) => h('button', { type: 'button', 'aria-pressed': String(p === page), onclick: () => this.show(p) }, t(S[p]))),
    );
  }

  /** Checks the fields itself: the browser would speak its own language in its own bubble. */
  private form(fields: Field[], button: string, run: (v: Values, ticks: Ticks) => Promise<void>, danger = false, boxes: Boxes | null = null) {
    const error = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { type: 'submit', class: `key${danger ? ' danger' : ''}` }, button);
    const form = h('form', { novalidate: true }, ...fields.map((f) => f.el), boxes?.el ?? null, error, go);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (go.disabled) return;
      error.textContent = '';
      let bad: Field | null = null;
      for (const f of fields) {
        const wrong = f.check(f.input.value);
        f.say(wrong ? t(S[wrong]) : '');
        if (wrong) bad ??= f;
      }
      const ticks = boxes ? boxes.read() : { terms: false, data: false, show: false };
      if (bad) return bad.input.focus();
      if (!ticks) return;
      go.disabled = true;
      go.style.minWidth = `${go.offsetWidth}px`;
      go.textContent = t(S.moment);
      // A free server may need a minute to wake up. Say so instead of looking frozen.
      const slow = setTimeout(() => (error.textContent = t(S.waking)), 3000);
      try {
        await run(Object.fromEntries(fields.map((f) => [f.name, f.input.value])), ticks);
      } catch (err) {
        clearTimeout(slow);
        const { code, wait } = err instanceof ApiError ? err : new ApiError('server');
        const [key, about] = ERRORS[code] ?? ['errServer'];
        const text = fill(t(S[key]), { n: Math.ceil(wait / 60) });
        const field = fields.find((f) => f.name === about);
        error.textContent = field ? '' : text;
        field?.say(text);
        // Ready to type it again.
        const again = field?.input ?? form.querySelector<HTMLInputElement>('.password input');
        go.disabled = false;
        again?.focus();
        again?.select();
      } finally {
        clearTimeout(slow);
        go.disabled = false;
        go.textContent = button;
      }
    });
    return form;
  }

  private field(name: string, label: string, check: Field['check'], props: Record<string, unknown> = {}, note = ''): Field {
    const id = `sign-${name}`;
    const input = h('input', { id, name, type: 'text', spellcheck: 'false', autocapitalize: 'off', 'aria-describedby': `${id}-note`, ...props });
    const below = h('small', { id: `${id}-note` }, note);
    const el = h('div', { class: 'entry-field' }, h('label', { for: id }, label), h('div', { class: 'box' }, input), below);
    const say = (text: string) => {
      below.textContent = text || note;
      el.classList.toggle('bad', !!text);
      input.setAttribute('aria-invalid', String(!!text));
    };
    // Once something was wrong, say at once when it is right.
    input.addEventListener('input', () => {
      if (!el.classList.contains('bad')) return;
      const wrong = check(input.value);
      say(wrong ? t(S[wrong]) : '');
    });
    return { name, el, input, check, say };
  }

  private password(name: string, label: string, check: Field['check'], autocomplete: string, note = ''): Field {
    const f = this.field(name, label, check, { type: 'password', autocomplete, maxlength: '200' }, note);
    f.el.classList.add('password');
    const eye = h('button', { type: 'button', class: 'eye', 'aria-pressed': 'false' }, t(S.showIt));
    eye.addEventListener('click', () => {
      const hidden = f.input.type === 'password';
      f.input.type = hidden ? 'text' : 'password';
      eye.textContent = t(hidden ? S.hideIt : S.showIt);
      eye.setAttribute('aria-pressed', String(hidden));
    });
    f.input.after(eye);
    return f;
  }

  private nameField = (check: Field['check'] = needed('errNoName'), note = '', value = '') =>
    this.field('name', t(S.login_), check, { autocomplete: 'username', maxlength: '24', value }, note);

  private oldPassword = (name = 'old') => this.password(name, t(name === 'old' ? S.currentPassword : S.password), needed('errNoPassword'), 'current-password');

  /** With a gauge that fills while typing. */
  private newPassword(nameOf: () => string, label = t(S.password)): Field {
    const check = (v: string): Key | null => (!v ? 'errNoPassword' : v.length < 8 ? 'errPassword' : isObvious(v, nameOf().trim()) ? 'errObvious' : null);
    const f = this.password('password', label, check, 'new-password', t(S.passwordNote));
    const word = h('span', {});
    const gauge = h('div', { class: 'strength', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}), word);
    f.el.querySelector('.box')!.after(gauge);
    f.input.addEventListener('input', () => {
      const n = strength(f.input.value, nameOf().trim());
      gauge.dataset.level = String(n);
      word.textContent = !f.input.value ? '' : t(f.input.value.length < 8 ? S.short : [S.weak, S.fair, S.good, S.strong][n]);
    });
    return f;
  }

  /** The way in through GitHub, if this server has one. */
  private github(label: string, link = false) {
    if (!this.account.github) return null;
    const error = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { type: 'button', class: 'github' }, label);
    go.addEventListener('click', async () => {
      go.disabled = true;
      try {
        await this.account.toGithub(link);
      } catch (e) {
        go.disabled = false;
        const { code, wait } = e instanceof ApiError ? e : new ApiError('server');
        error.textContent = fill(t(S[(ERRORS[code] ?? ['errServer'])[0]]), { n: Math.ceil(wait / 60) });
      }
    });
    return h('div', { class: 'by-github' }, go, error);
  }

  private or = () => this.account.github && h('p', { class: 'or' }, t(S.or));

  private viewLogin() {
    return h(
      'div',
      {},
      this.choice('login'),
      this.github(t(S.ghLogin)),
      this.or(),
      this.form([this.nameField(), this.oldPassword('password')], t(S.login), async (v) => {
        await this.account.login(v.name, v.password);
        this.dialog.close();
      }),
      h('button', { type: 'button', class: 'plain', onclick: () => this.show('recover') }, t(S.forgot)),
    );
  }

  private viewRegister() {
    const name = this.nameField(goodName, t(S.nameNote));
    return h(
      'div',
      {},
      this.choice('register'),
      h('p', {}, t(S.registerNote)),
      this.github(t(S.ghRegister)),
      this.or(),
      this.form([name, this.newPassword(() => name.input.value)], t(S.register), async (v, ticks) => this.showCode(await this.account.register(v.name, v.password, ticks)), false, consentBoxes()),
    );
  }

  /** Back from GitHub for the first time: nothing is stored yet. */
  private viewJoin() {
    return h(
      'div',
      {},
      h('p', {}, t(S.asksNew)),
      this.form([], t(S.goOn), async (_, ticks) => {
        await this.account.joinGithub(ticks);
        this.dialog.close();
      }, false, consentBoxes()),
      this.back('login'),
    );
  }

  private viewAsks() {
    return h(
      'div',
      {},
      h('p', {}, t(S.asksNote)),
      this.form([], t(S.accept), async (_, ticks) => {
        await this.account.accept(ticks);
        this.dialog.close();
      }, false, consentBoxes()),
      this.back('me'),
    );
  }

  private viewRecover() {
    const name = this.nameField();
    const code = this.field('code', t(S.code), needed('errNoCode'), { autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX', maxlength: '60' });
    return h(
      'div',
      {},
      h('p', {}, t(S.recoverNote)),
      this.form([name, code, this.newPassword(() => name.input.value, t(S.newPassword))], t(S.recover), async (v) =>
        this.showCode(await this.account.recover(v.name, v.code, v.password)),
      ),
      this.back('login'),
    );
  }

  private showCode(code: string) {
    this.code = code;
    this.page = 'me';
    this.render();
    this.dialog.el.querySelector<HTMLElement>('.code-page .key')?.focus();
  }

  private viewCode() {
    const done = () => {
      this.code = '';
      this.dialog.close();
    };
    return h(
      'div',
      { class: 'code-page' },
      h('p', {}, t(S.codeText)),
      h('output', {}, this.code),
      h('div', { class: 'buttons' }, copyButton(() => this.code, t(S.copy), t(S.copied)), h('button', { type: 'button', class: 'key', onclick: done }, t(S.codeSaved))),
    );
  }

  private back = (page: Page = 'me') => h('button', { type: 'button', class: 'plain', onclick: () => this.show(page) }, t(S.back));

  private viewMe() {
    const { account, progress } = this;
    const me = account.me!;
    const all = cities.flatMap((c) => c.missions);
    const count = countLamps(progress, all);
    const error = h('p', { class: 'error', role: 'alert' });
    /** A button that does something at once. */
    const act = (cls: string, label: string, run: () => Promise<void>, sorry: Key) => {
      const b = h('button', { type: 'button', class: cls }, label);
      b.addEventListener('click', async () => {
        b.disabled = true;
        error.textContent = '';
        try {
          await run();
        } catch {
          error.textContent = t(S[sorry]);
          b.disabled = false;
        }
      });
      return b;
    };
    const row = (label: string, value: string, ...keys: (HTMLElement | null)[]) => h('div', {}, h('dt', {}, label), h('dd', {}, h('span', {}, value), ...keys));
    const to = (page: Page, label: string) => h('button', { type: 'button', class: 'mini', onclick: () => this.show(page) }, label);
    const tick = h('input', { type: 'checkbox', checked: me.listed });
    tick.addEventListener('change', async () => {
      error.textContent = '';
      try {
        await account.setListed(tick.checked);
      } catch (e) {
        tick.checked = me.listed;
        error.textContent = t(e instanceof ApiError && e.code === 'rude' ? S.errRude : e instanceof ApiError && e.code === 'muted' ? S.errMuted : e instanceof ApiError && e.code === 'consent' ? S.asksNote : S.errOffline);
      }
    });
    const since = new Date(me.since).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return h(
      'div',
      { class: 'me-page' },
      me.asks ? h('div', { class: 'notice' }, h('p', {}, t(S.asksNote)), h('button', { type: 'button', class: 'key', onclick: () => this.show('asks') }, t(S.asksTitle))) : h('p', { class: `sync ${account.sync}` }, t(S[account.sync])),
      h('a', { class: 'key to-page', href: ME, onclick: () => this.dialog.close() }, t(S.myPage)),
      me.admin ? h('button', { type: 'button', class: 'key to-page', onclick: () => this.show('panel') }, t(S.adminPanel)) : null,
      h(
        'div',
        { class: 'record' },
        h('b', {}, t(rankOf(count).name)),
        h('span', {}, fill(t(S.lampsOf), { n: count, all: all.length * 3 })),
        h(
          'ul',
          {},
          ...cities.map((c) => {
            const [n, max] = [countLamps(progress, c.missions), c.missions.length * 3];
            return h('li', {}, h('span', {}, t(c.name)), h('progress', { max: String(max), value: String(n), 'aria-label': t(c.name) }), h('span', {}, `${n}/${max}`));
          }),
        ),
      ),
      h(
        'dl',
        {},
        row(t(S.login_), me.name, to('name', t(S.edit))),
        row(t(S.password), t(me.password ? S.isSet : S.notSet), to('password', t(me.password ? S.edit : S.setIt))),
        me.password ? row(t(S.code), t(S.codeOnce), to('newCode', t(S.newOne))) : null,
        account.github || me.github
          ? row(
              'GitHub',
              me.github ?? t(S.notLinked),
              !me.github
                ? act('mini', t(S.link), () => account.toGithub(true), 'errOffline')
                : me.password
                  ? to('unlink', t(S.unlinkIt))
                  : null,
            )
          : null,
        h('div', {}, h('dt', {}, t(S.listed)), h('dd', {}, h('label', {}, tick, t(S.listMe)))),
        row(t(S.devices), String(me.sessions), me.sessions > 1 ? act('mini', t(S.closeOthers), () => account.closeOthers(), 'errOffline') : null),
        row(t(S.since), since),
      ),
      me.password ? null : h('p', { class: 'fine-print' }, t(S.onlyGithub)),
      error,
      h(
        'div',
        { class: 'buttons' },
        act('key', t(S.logout), async () => {
          await account.logout();
          this.dialog.close();
        }, 'errLogout'),
        h('button', { type: 'button', class: 'plain', onclick: () => this.show('delete') }, t(S.remove_)),
      ),
      h('p', { class: 'fine-print' }, t(S.logoutNote)),
      h('p', { class: 'fine-print doc-links' }, docLink('terms'), docLink('privacy'), docLink('consent')),
    );
  }

  private viewName() {
    return h(
      'div',
      {},
      h('p', {}, t(S.renameNote)),
      this.form([this.nameField(goodName, t(S.nameNote), this.account.name)], t(S.save_), async (v) => {
        await this.account.rename(v.name);
        this.show('me');
      }),
      this.back(),
    );
  }

  private viewPassword() {
    const fresh = this.newPassword(() => this.account.name, t(S.newPassword));
    const had = this.account.me!.password;
    return h(
      'div',
      {},
      h('p', {}, t(had ? S.changeNote : S.setNote)),
      this.form(had ? [this.oldPassword(), fresh] : [fresh], t(S.save_), async (v) => this.showCode(await this.account.setPassword(v.password, v.old))),
      this.back(),
    );
  }

  private viewNewCode() {
    return h(
      'div',
      {},
      h('p', {}, t(S.newCodeNote)),
      this.form([this.oldPassword()], t(S.newCode), async (v) => this.showCode(await this.account.newCode(v.old))),
      this.back(),
    );
  }

  private viewUnlink() {
    return h(
      'div',
      {},
      h('p', {}, t(S.unlinkNote)),
      this.form([this.oldPassword()], t(S.unlink), async (v) => {
        await this.account.unlink(v.old);
        this.show('me');
      }),
      this.back(),
    );
  }

  private viewPanel() {
    return h('div', {}, h('p', {}, t(S.adminNote)), this.form([this.oldPassword()], t(S.adminOpen), (v) => this.account.openPanel(v.old)), this.back());
  }

  private viewDelete() {
    const had = this.account.me!.password;
    return h(
      'div',
      {},
      h('p', {}, t(S.removeNote)),
      this.form(
        [had ? this.oldPassword() : this.nameField(needed('errNoName'), t(S.typeName))],
        t(S.remove_),
        async (v) => {
          await this.account.remove(had ? { password: v.old } : { name: v.name });
          this.dialog.close();
        },
        true,
      ),
      this.back(),
    );
  }
}
