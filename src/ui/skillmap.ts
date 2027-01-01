import { cities, cityOf, gradeOf, grades, isOpen, missions } from '../cities';
import { lamps } from '../marks';
import type { Mission } from '../missions/types';
import type { Progress } from '../progress';
import { missionsOf, skills, type Skill } from '../skills';
import { SKILLS } from './addresses';
import { h } from './dom';
import { t } from './i18n';
import { Page } from './page';
import { fill, S } from './strings';

export type Lamps = Record<string, [boolean, boolean, boolean]>;

/** On one's own map the junctions lead to their missions. */
interface Own {
  solved: (id: string) => boolean;
  pick: (m: Mission) => void;
}

const inOrder = (a: Mission, b: Mission) => cities.indexOf(cityOf(a)) - cities.indexOf(cityOf(b));

/** Half of the missions done, and two of them without a hint. */
function stateOf(skill: Skill, lit: Lamps) {
  const list = missionsOf(skill).sort(inOrder);
  const done = list.filter((m) => lit[m.id]?.[0]);
  const clean = done.filter((m) => lit[m.id][2]);
  return { list, done: done.length, clean: clean.length, known: done.length * 2 >= list.length && clean.length >= Math.min(2, list.length) };
}

/** Ten streets, one for a kind of hole. They run from the easy towns to the hard ones, and every junction is a mission. */
export function skillMap(lit: Lamps, own: Own | null): HTMLElement {
  const open = (m: Mission) => !!own && isOpen(cityOf(m), own.solved);
  const all = skills.map((skill) => ({ skill, ...stateOf(skill, lit) }));
  const ahead = all
    .filter((x) => !x.known)
    .flatMap((x) => {
      const next = x.list.find((m) => !lit[m.id]?.[0] && open(m));
      return next ? [{ x, next, grade: gradeOf(cityOf(next)) }] : [];
    })
    // The easiest first, and of those the kind that has been practised least.
    .sort((a, b) => a.grade - b.grade || a.x.done / a.x.list.length - b.x.done / b.x.list.length);
  const best = own ? ahead[0] : undefined;
  const known = all.filter((x) => x.known).length;
  const begun = all.filter((x) => !x.known && x.done).length;
  return h(
    'div',
    { class: 'skill-map' },
    h(
      'div',
      { class: 'sum' },
      h('p', {}, h('b', {}, fill(t(S.mapKnown), { n: known, all: skills.length })), ` ${fill(t(S.mapBegun), { n: begun })}`),
      !!best && h('button', { type: 'button', class: 'key', 'data-key': 'next', onclick: () => own!.pick(best.next) }, `${t(S.mapNext)}: ${t(best.next.title)}`),
      !!best && h('small', {}, `${t(best.x.skill.name)}, ${t(cityOf(best.next).name)}`),
    ),
    h(
      'ul',
      { class: 'legend' },
      ...(
        [
          ['clean', S.mapClean],
          ['helped', S.mapHelped],
          ['', S.mapAhead],
        ] as const
      ).map(([cls, text]) => h('li', {}, h('i', { class: `node ${cls}` }), t(text))),
    ),
    h('div', { class: 'levels-row', 'aria-hidden': 'true' }, h('span', {}), ...grades.map((g, i) => h('span', {}, h('b', {}, String(i + 1)), ` ${t(g.name)}`))),
    h(
      'ul',
      { class: 'streets' },
      ...all.map(({ skill, list, done, known: knows }) =>
        h(
          'li',
          { class: knows ? 'known' : '' },
          h('div', { class: 'name' }, h('b', {}, t(skill.name)), h('small', {}, t(skill.about)), h('span', {}, knows ? `${t(S.mapKnows)}, ${done}/${list.length}` : `${done}/${list.length}`)),
          ...grades.map((g, i) => {
            const here = list.filter((m) => gradeOf(cityOf(m)) === i);
            return h(
              'div',
              { class: 'block', 'data-level': `${i + 1}. ${t(g.name)}` },
              ...here.map((m) => {
                const on = lit[m.id];
                const cls = `node ${!on?.[0] ? '' : on[2] ? 'clean' : 'helped'}${m === best?.next ? ' next' : ''}`;
                // What is ahead stays a secret: the name of the mission says enough.
                const label = `${t(cityOf(m).name)}: ${t(m.title)}. ${t(!on?.[0] ? S.mapAhead : on[2] ? S.mapClean : S.mapHelped)}`;
                return open(m) ? h('button', { type: 'button', class: cls, title: label, 'aria-label': label, onclick: () => own!.pick(m) }) : h('i', { class: `${cls} shut`, title: own ? `${label} (${t(S.shutShort)})` : label });
              }),
            );
          }),
        ),
      ),
    ),
    h('p', { class: 'note' }, t(S.mapRule)),
  );
}

/** The map on a page of its own, for guests as well. */
export class SkillsPage extends Page {
  constructor(
    private progress: Progress,
    private onPick: (m: Mission) => void,
  ) {
    super();
  }

  match = (hash: string) => hash === SKILLS;

  enter() {
    this.refresh();
  }

  refresh() {
    const lit = Object.fromEntries(missions.filter((m) => this.progress.solved(m.id)).map((m) => [m.id, lamps(this.progress.get(m.id), m)]));
    this.fill(t(S.skillMap), skillMap(lit, { solved: this.progress.solved, pick: this.onPick }));
  }
}
