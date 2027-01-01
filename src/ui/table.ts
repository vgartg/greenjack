import type { Account, Table } from '../account';
import { dateOf, endOf, today } from '../daily/days';
import { h } from './dom';
import { getLang, t } from './i18n';
import { fill, S } from './strings';

const two = (n: number) => String(n).padStart(2, '0');
/** 4:07 or 1:02:30. */
export const timeOf = (s: number) => (s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`);

export function untilNext(now = Date.now()): string {
  const minutes = Math.ceil((endOf(today(now)) - now) / 60000);
  return fill(t(S.nextShift), { h: Math.floor(minutes / 60), m: minutes % 60 });
}

const hintsText = (n: number) => (n ? `${n} ${{ one: t(S.hintOne), few: t(S.hintFew), many: t(S.hintMany), zero: '', two: '', other: t(S.hintFew) }[new Intl.PluralRules(getLang()).select(n)]}` : '');

/** The fastest of today, and what it takes to be among them. */
export function tableView(account: Account, onSignIn: () => void): HTMLElement {
  const head = h('div', { class: 'table-head' }, h('h4', {}, fill(t(S.tableOf), { date: t(dateOf(today())) })));
  if (account.state === 'none') {
    return h('div', { class: 'table' }, head, h('p', {}, `${t(S.tableElsewhere)} `, h('a', { href: 'https://greenjack.onrender.com', target: '_blank', rel: 'noreferrer' }, 'greenjack.onrender.com')));
  }
  const table = account.table;
  return h(
    'div',
    { class: 'table' },
    head,
    !table
      ? h('p', { class: 'note' }, t(account.tableFailed ? S.errOffline : S.moment))
      : table.day !== today()
        ? h('p', { class: 'note' }, t(S.moment))
        : rows(table),
    account.state === 'guest' && h('div', { class: 'table-foot' }, h('p', {}, t(S.tableGuest)), h('button', { type: 'button', class: 'key', onclick: onSignIn }, t(S.signIn))),
    !!table?.me && mine(table.me, account),
  );
}

function rows(table: Table): HTMLElement {
  if (!table.total) return h('p', {}, t(S.tableEmpty));
  const { me } = table;
  const line = (place: number, name: string, seconds: number, hints: number, own: boolean) =>
    h('li', { class: own ? 'me-row' : '' }, h('b', {}, String(place)), h('span', {}, name), h('small', {}, hintsText(hints)), h('time', {}, timeOf(seconds)));
  const far = me?.place && me.seconds !== null && !table.top.some((r) => r.me);
  return h(
    'ol',
    { class: 'rows' },
    ...table.top.map((r, i) => line(i + 1, r.me ? `${r.name ?? t(S.nameless)} (${t(S.you)})` : (r.name ?? t(S.nameless)), r.seconds, r.hints, r.me)),
    far ? line(me.place!, t(S.you), me.seconds!, me.hints, true) : null,
  );
}

function mine(me: NonNullable<Table['me']>, account: Account): HTMLElement {
  const box = h('input', { type: 'checkbox', checked: me.listed, onchange: () => void account.setListed(box.checked) });
  return h(
    'div',
    { class: 'table-foot' },
    me.streak > 1 && h('p', {}, fill(t(S.streak), { n: me.streak })),
    h('label', {}, box, h('span', {}, t(S.listMe))),
  );
}
