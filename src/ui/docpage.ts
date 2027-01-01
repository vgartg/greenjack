import { docs } from '../legal/docs';
import { t } from './i18n';
import { docView, isDoc } from './legal';
import { Page } from './page';

export class DocPage extends Page {
  match = (hash: string) => !!isDoc(hash);
  enter() {
    this.refresh();
  }
  refresh() {
    const id = isDoc(location.hash);
    if (id) this.fill(t(docs[id].title), docView(id));
  }
}
