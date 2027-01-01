import { ApiError, type Account } from '../account';
import { KINDS, LETTER, type Kind } from '../letters';
import { Dialog } from './dialog';
import { h } from './dom';
import { getLang, t } from './i18n';
import { docLink } from './legal';
import { fill, S } from './strings';

const NAMES = { stuck: S.letterStuck, task: S.letterTask, look: S.letterLook, idea: S.letterIdea, other: S.letterOther };
const ASKS = { stuck: S.letterStuckHow, task: S.letterTaskHow, look: S.letterLookHow, idea: S.letterIdeaHow, other: S.letterOtherHow };

/** The browser and the system by their names, without the long line browsers send. */
function device(): string {
  const ua = navigator.userAgent;
  const of = (list: [string, RegExp][]) => list.flatMap(([name, re]) => (re.exec(ua) ? [`${name}${re.exec(ua)![1] ? ` ${re.exec(ua)![1]}` : ''}`] : []))[0] ?? '?';
  const browser = of([['Edge', /Edg\/(\d+)/], ['Yandex', /YaBrowser\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Firefox', /Firefox\/(\d+)/], ['Chrome', /Chrome\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]]);
  const system = of([['Android', /Android (\d+)/], ['iOS', /(?:iPhone|iPad).*?OS (\d+)/], ['Windows', /Windows/], ['macOS', /Mac OS X/], ['Linux', /Linux/]]);
  return `${browser}, ${system}, ${innerWidth}×${innerHeight}, ${getLang()}`;
}

export interface About {
  id: string;
  title: string;
  /** What was typed in the console, the latest last. */
  commands: string[];
}

/** A message to the author of the game. Two things are needed: what it is about and what has happened. */
export class LetterDialog {
  private dialog = new Dialog('letter');
  /** Survives closing the sheet by mistake. */
  private draft = { kind: '' as Kind | '', text: '', contact: '' };

  constructor(private account: Account) {}

  show(about: About) {
    const { draft } = this;
    const error = h('p', { class: 'error', role: 'alert' });
    const kindBad = h('small', { class: 'error', role: 'alert' });
    const textBad = h('small', { class: 'error', role: 'alert' });
    const agreeBad = h('small', { class: 'error', role: 'alert' });
    const text = h('textarea', { rows: '5', maxlength: String(LETTER.text[1]), required: true, id: 'letter-text', 'aria-describedby': 'letter-how' });
    text.value = draft.text;
    const how = h('small', { id: 'letter-how' });
    const contact = h('input', { type: 'text', maxlength: String(LETTER.contact), id: 'letter-contact', autocomplete: 'off', placeholder: t(S.letterContactLike) });
    contact.value = draft.contact;
    const agree = h('input', { type: 'checkbox' });
    const agreeRow = h('div', { class: 'agree' }, h('label', { class: 'tick' }, agree, h('span', {}, `${t(S.letterAgree)} `, docLink('privacy', t(S.letterAgreeDoc)))), agreeBad);
    const attach = h('input', { type: 'checkbox' });
    const last = about.commands.slice(-LETTER.commands).map((c) => c.slice(0, LETTER.command));
    const attachRow = h('details', { class: 'attach' }, h('summary', {}, fill(t(S.letterSee), { n: last.length })), h('pre', {}, last.join('\n')));
    const kinds = KINDS.map((k) => {
      const input = h('input', { type: 'radio', name: 'kind', value: k, checked: draft.kind === k });
      input.addEventListener('change', () => {
        draft.kind = k;
        kindBad.textContent = '';
        fit();
      });
      return h('label', {}, input, h('span', {}, t(NAMES[k])));
    });
    const commands = h('div', {}, h('label', { class: 'tick' }, attach, h('span', {}, t(S.letterAttach))), attachRow);
    const fit = () => {
      how.textContent = t(draft.kind ? ASKS[draft.kind] : S.letterHow);
      agreeRow.hidden = !contact.value.trim();
      commands.hidden = !last.length || (draft.kind !== 'stuck' && draft.kind !== 'task');
    };
    text.addEventListener('input', () => {
      draft.text = text.value;
      textBad.textContent = '';
    });
    contact.addEventListener('input', () => {
      draft.contact = contact.value;
      fit();
    });
    agree.addEventListener('change', () => (agreeBad.textContent = ''));
    fit();
    const where = device();
    const { me } = this.account;
    const send = h('button', { type: 'submit', class: 'key main' }, t(S.letterSend));
    const form = h(
      'form',
      { novalidate: true },
      h('fieldset', { class: 'kinds' }, h('legend', {}, t(S.letterKind), h('em', {}, t(S.letterNeeded))), ...kinds, kindBad),
      h('div', { class: 'letter-field' }, h('label', { for: 'letter-text' }, t(S.letterText), h('em', {}, t(S.letterNeeded))), how, text, textBad),
      commands,
      h('div', { class: 'letter-field' }, h('label', { for: 'letter-contact' }, t(S.letterContact), h('em', {}, t(S.letterFree))), contact, agreeRow),
      h('p', { class: 'note' }, `${t(S.letterAlong)} ${[about.title && fill(t(S.quoted), { text: about.title }), where, me && fill(t(S.letterName), { name: me.name })].filter(Boolean).join('; ')}.`),
      error,
      send,
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const short = text.value.trim().length < LETTER.text[0];
      const unasked = !!contact.value.trim() && !agree.checked;
      kindBad.textContent = draft.kind ? '' : t(S.letterNoKind);
      textBad.textContent = short ? t(S.letterShort) : '';
      agreeBad.textContent = unasked ? t(S.letterNoAgree) : '';
      const bad = !draft.kind ? form.querySelector<HTMLElement>('[name=kind]') : short ? text : unasked ? agree : null;
      if (bad) return bad.focus();
      send.disabled = true;
      error.textContent = '';
      try {
        await this.account.write({ kind: draft.kind as Kind, text: text.value, contact: contact.value, about: about.id, device: where, commands: attach.checked && !commands.hidden ? last : [] }, agree.checked);
        this.draft = { kind: '', text: '', contact: '' };
        const ok = h('button', { type: 'button', class: 'key', onclick: () => this.dialog.close() }, t(S.letterBack));
        this.dialog.show(t(S.letterDone), h('p', {}, t(contact.value.trim() ? S.letterThanksReply : S.letterThanks)), ok);
        ok.focus();
      } catch (e) {
        const { code, wait } = e instanceof ApiError ? e : new ApiError('server');
        error.textContent = code === 'wait' ? fill(t(S.letterMany), { n: Math.ceil(wait / 60) }) : t(S.errOffline);
        send.disabled = false;
      }
    });
    this.dialog.show(t(S.letter), form);
    form.querySelector<HTMLElement>('[name=kind]')?.focus({ preventScroll: true });
  }
}
