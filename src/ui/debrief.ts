import { debriefOf } from '../debrief';
import type { Game } from '../game';
import type { Mission } from '../missions/types';
import { holesOf } from '../skills';
import { slugs, vulnAddress } from '../vulns/slugs';
import { h } from './dom';
import { cwe } from './fix';
import { t } from './i18n';
import { S } from './strings';

/** The request that made the city obey, as the player wrote it. */
function deedOf(game: Game): string {
  const { hit } = game;
  if (!hit) return '';
  const more = hit.body ? `\n\n${hit.body}` : '';
  const headers = Object.entries(hit.headers).filter(([k]) => k !== 'content-type' && k !== 'host');
  return `${hit.method} http://${hit.host}${hit.target}${headers.map(([k, v]) => `\n${k}: ${v}`).join('')}${more}`.slice(0, 900);
}

/** After the mission: the same hole outside the game. The first is open, others of a chain can be unfolded. */
export function debriefView(mission: Mission, game: Game, found: string[] = []): HTMLElement | null {
  const ways = (mission.ways ?? []).filter((w) => found.includes(w.id)).map((w) => w.weakness.cwe);
  const list = [...new Set(mission.ways ? [...(mission.weakness ? [mission.weakness.cwe] : []), ...ways] : holesOf(mission))].filter(debriefOf);
  if (!list.length) return null;
  const did = mission.case ? '' : deedOf(game);
  return h(
    'section',
    { class: 'debrief' },
    h('h3', {}, t(S.debrief)),
    !!did && h('div', { class: 'did' }, h('h4', {}, t(S.debriefDid)), h('pre', {}, did)),
    ...list.map((id, i) => {
      const d = debriefOf(id)!;
      return h(
        'details',
        { open: !i },
        h('summary', {}, `CWE-${id}, ${d.lang}`),
        h('div', { class: 'sample bad' }, h('h4', {}, t(S.debriefBad)), h('pre', {}, d.bad)),
        h('div', { class: 'sample good' }, h('h4', {}, t(S.debriefGood)), h('pre', {}, d.good)),
        h('h4', {}, t(S.debriefLook)),
        h('p', {}, t(d.look), ' ', h('small', {}, t(S.debriefNote))),
        h('h4', {}, t(S.debriefRead)),
        h('ul', {}, slugs[id] ? h('li', {}, h('a', { href: vulnAddress(id), target: '_blank' }, t(S.debriefPage))) : null, ...d.read.map(([name, url]) => h('li', {}, h('a', { href: url, target: '_blank', rel: 'noreferrer' }, name))), h('li', {}, cwe(id))),
      );
    }),
  );
}
