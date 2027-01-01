import { docs } from '../legal/docs';
import { DOCS, titles, type DocId } from '../legal/titles';
import { TERMS } from '../legal/version';
import { isDoc } from './addresses';
import { h } from './dom';
import { getLang, t } from './i18n';
import { Page } from './page';
import { S } from './strings';

function docView(id: DocId): HTMLElement {
  const date = new Date(TERMS.slice(0, 10)).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return h(
    'article',
    { class: 'doc' },
    id !== 'fiction' && h('p', { class: 'note' }, `${t(S.docSince)} ${date}`),
    ...docs[id].parts.map(([head, ...rest]) => h('section', {}, h('h3', {}, t(head)), ...rest.map((p) => h('p', {}, t(p))))),
    h('nav', { class: 'doc-nav', 'aria-label': t(S.docs) }, ...DOCS.filter((d) => d !== id).map((d) => h('a', { href: `#${d}` }, t(titles[d])))),
  );
}

export class DocPage extends Page {
  match = (hash: string) => !!isDoc(hash);
  enter() {
    this.refresh();
  }
  refresh() {
    const id = isDoc(location.hash);
    if (id) this.fill(t(titles[id]), docView(id));
  }
}
