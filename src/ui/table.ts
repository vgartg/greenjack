import type { Account, Table } from '../account';
import { dateOf, endOf, mondayOf, thisWeek, today } from '../daily/days';
import { h } from './dom';
import { getLang, t } from './i18n';
import { nameOf } from './names';
import { fill, S } from './strings';

const two = (n: number) => String(n).padStart(2, '0');
/** 4:07 or 1:02:30. */
export const timeOf = (s: number) => (s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`);

export function untilNext(now = Date.now()): string {
  const minutes = Math.ceil((endOf(today(now)) - now) / 60000);
  return fill(t(S.nextShift), { h: Math.floor(minutes / 60), m: minutes % 60 });
}

/** How long the mission of the week still counts. */
export function untilMonday(now = Date.now()): string {
  const hours = Math.ceil((endOf(mondayOf(thisWeek(now) + 1) - 1) - now) / 3600000);
  return fill(t(S.weekLeft), { d: Math.floor(hours / 24), h: hours % 24 });
}

/** The day of the week and the time here, for so many seconds after Monday has begun. */
const momentOf = (seconds: number) => new Date(mondayOf(thisWeek()) * 86400000 + seconds * 1000).toLocaleString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export function weekView(account: Account, onSignIn: () => void): HTMLElement {
  const head = h('div', { class: 'table-head' }, h('h4', {}, t(S.weekFirst)));
  if (account.state === 'none') return h('div', { class: 'table' }, head, elsewhere());
  const table = account.week?.week === thisWeek() ? account.week : null;
  const far = table?.me?.place && !table.top.some((r) => r.me) ? table.me.place : null;
  return h(
    'div',
    { class: 'table' },
    head,
    !table
      ? h('p', { class: 'note' }, t(S.moment))
      : !table.total
        ? h('p', {}, t(S.weekEmpty))
        : h('ol', { class: 'rows' }, ...table.top.map((r, i) => h('li', { class: r.me ? 'me-row' : '' }, h('b', {}, String(i + 1)), h('span', {}, nameOf(r.name, r.handle, r.me)), h('small', {}, r.hints ? hintsText(r.hints) : t(S.noHints)), h('time', {}, momentOf(r.seconds))))),
    !!table?.total && h('div', { class: 'table-foot' }, h('p', {}, fill(t(S.weekTotal), { n: table.total }), far !== null && ` ${fill(t(S.weekPlace), { n: far })}`)),
    account.state === 'guest' && h('div', { class: 'table-foot' }, h('p', {}, t(S.weekGuest)), h('button', { type: 'button', class: 'key', onclick: onSignIn }, t(S.signIn))),
  );
}

const elsewhere = () => h('p', {}, `${t(S.tableElsewhere)} `, h('a', { href: 'https://greenjack.onrender.com', target: '_blank', rel: 'noreferrer' }, 'greenjack.onrender.com'));

const hintsText = (n: number) => (n ? `${n} ${{ one: t(S.hintOne), few: t(S.hintFew), many: t(S.hintMany), zero: '', two: '', other: t(S.hintFew) }[new Intl.PluralRules(getLang()).select(n)]}` : '');

/** The fastest of today, and what it takes to be among them. */
export function tableView(account: Account, onSignIn: () => void): HTMLElement {
  const head = h('div', { class: 'table-head' }, h('h4', {}, fill(t(S.tableOf), { date: t(dateOf(today())) })));
  if (account.state === 'none') {
    return h('div', { class: 'table' }, head, elsewhere());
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
    !!table?.me && table.me.streak > 1 && h('div', { class: 'table-foot' }, h('p', {}, fill(t(S.streak), { n: table.me.streak }))),
  );
}

function rows(table: Table): HTMLElement {
  if (!table.total) return h('p', {}, t(S.tableEmpty));
  const { me } = table;
  const line = (place: number, name: Node | string, seconds: number, hints: number, own: boolean) =>
    h('li', { class: own ? 'me-row' : '' }, h('b', {}, String(place)), h('span', {}, name), h('small', {}, hintsText(hints)), h('time', {}, timeOf(seconds)));
  const far = me?.place && me.seconds !== null && !table.top.some((r) => r.me);
  return h(
    'ol',
    { class: 'rows' },
    ...table.top.map((r, i) => line(i + 1, nameOf(r.name, r.handle, r.me), r.seconds, r.hints, r.me)),
    far ? line(me.place!, t(S.you), me.seconds!, me.hints, true) : null,
  );
}
