import { ApiError, type Account } from '../account';
import { copyButton } from './answer';
import { Dialog } from './dialog';
import { h } from './dom';
import { t } from './i18n';
import { fill, S } from './strings';

type Page = 'login' | 'register' | 'recover' | 'delete';

const ERRORS: Record<string, keyof typeof S> = {
  name: 'errName',
  password: 'errPassword',
  obvious: 'errObvious',
  taken: 'errTaken',
  login: 'errLogin',
  code: 'errCode',
  wait: 'errWait',
  offline: 'errOffline',
  session: 'errSession',
};

/** Signing in and up. There is no e-mail: a code shown once brings a lost password back. */
export class SignDialog {
  private dialog = new Dialog('sign');
  private page: Page = 'login';
  private code = '';

  constructor(private account: Account) {}

  get open() {
    return this.dialog.open;
  }

  show(page: Page = this.account.progressIsHere() ? 'register' : 'login') {
    this.page = page;
    this.render();
  }

  render() {
    const { account } = this;
    if (this.code) return this.dialog.show(t(S.codeTitle), this.viewCode());
    if (account.state === 'in') {
      return this.dialog.show(account.name, this.page === 'delete' ? this.viewDelete() : this.viewMe());
    }
    const views = { login: () => this.viewLogin(), register: () => this.viewRegister(), recover: () => this.viewRecover() };
    const page = this.page === 'delete' ? 'login' : this.page;
    this.dialog.show(t(S.account), this.choice(page), views[page]());
    this.dialog.el.querySelector<HTMLElement>('form input')?.focus();
  }

  private choice(page: Page) {
    return h(
      'div',
      { class: 'choice' },
      ...(['login', 'register'] as const).map((p) =>
        h('button', { type: 'button', 'aria-pressed': String(p === page), onclick: () => this.show(p) }, t(S[p])),
      ),
    );
  }

  private form(fields: HTMLElement[], button: string, run: (v: Record<string, string>) => Promise<void>, danger = false) {
    const error = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { type: 'submit', class: `key${danger ? ' danger' : ''}` }, button);
    const form = h('form', {}, ...fields, error, go);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (go.disabled) return;
      const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]));
      error.textContent = '';
      go.disabled = true;
      go.style.minWidth = `${go.offsetWidth}px`;
      go.textContent = t(S.moment);
      // A free server may need a minute to wake up. Say so instead of looking frozen.
      const slow = setTimeout(() => (error.textContent = t(S.waking)), 3000);
      try {
        await run(values);
      } catch (err) {
        clearTimeout(slow);
        const { code, wait } = err instanceof ApiError ? err : new ApiError('server');
        error.textContent = fill(t(S[ERRORS[code] ?? 'errServer']), { n: Math.ceil(wait / 60) });
        // Ready to type the password again.
        const again = form.querySelector<HTMLInputElement>('[type=password]');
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

  private input(name: string, label: string, props: Record<string, unknown> = {}, note = '') {
    return h(
      'label',
      {},
      h('span', {}, label),
      h('input', { name, type: 'text', required: true, spellcheck: 'false', autocapitalize: 'off', ...props }),
      note ? h('small', {}, note) : null,
    );
  }

  private nameField = (note = '') => this.input('name', t(S.login_), { autocomplete: 'username', maxlength: '24' }, note);
  private newPassword = () =>
    this.input('password', t(S.password), { type: 'password', autocomplete: 'new-password', minlength: '8', maxlength: '200' }, t(S.passwordNote));

  private viewLogin() {
    const password = this.input('password', t(S.password), { type: 'password', autocomplete: 'current-password' });
    return h(
      'div',
      {},
      this.form([this.nameField(), password], t(S.login), async (v) => {
        await this.account.login(v.name, v.password);
        this.dialog.close();
      }),
      h('button', { type: 'button', class: 'plain', onclick: () => this.show('recover') }, t(S.forgot)),
    );
  }

  private viewRegister() {
    return h(
      'div',
      {},
      h('p', {}, t(S.registerNote)),
      this.form([this.nameField(t(S.nameNote)), this.newPassword()], t(S.register), async (v) => {
        this.code = await this.account.register(v.name, v.password);
        this.render();
      }),
    );
  }

  private viewRecover() {
    const code = this.input('code', t(S.code), { autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX' });
    return h(
      'div',
      {},
      h('p', {}, t(S.recoverNote)),
      this.form([this.nameField(), code, this.newPassword()], t(S.recover), async (v) => {
        this.code = await this.account.recover(v.name, v.code, v.password);
        this.render();
      }),
    );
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

  private viewMe() {
    const { account } = this;
    const error = h('p', { class: 'error', role: 'alert' });
    const out = h('button', { type: 'button', class: 'key' }, t(S.logout));
    out.addEventListener('click', async () => {
      out.disabled = true;
      try {
        await account.logout();
        this.dialog.close();
      } catch {
        error.textContent = t(S.errLogout);
        out.disabled = false;
      }
    });
    return h(
      'div',
      {},
      h('p', {}, t(S[account.sync])),
      h('p', {}, t(S.logoutNote)),
      error,
      out,
      h('button', { type: 'button', class: 'plain', onclick: () => this.show('delete') }, t(S.remove_)),
    );
  }

  private viewDelete() {
    const password = this.input('password', t(S.password), { type: 'password', autocomplete: 'current-password' });
    return h(
      'div',
      {},
      h('p', {}, t(S.removeNote)),
      this.form(
        [password],
        t(S.remove_),
        async (v) => {
          await this.account.remove(v.password);
          this.page = 'login';
          this.dialog.close();
        },
        true,
      ),
      h('button', { type: 'button', class: 'plain', onclick: () => this.show('login') }, t(S.back)),
    );
  }
}
