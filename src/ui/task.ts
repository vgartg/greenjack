import { LEVELS } from '../cases/levels';
import type { Game } from '../game';
import { opened, type Mark, type WayMark } from '../marks';
import { cities, cityOf } from '../cities';
import { nextHint, type Hint } from '../missions/steps';
import type { Mission, Way } from '../missions/types';
import { chapterOf, storyOf } from '../story';
import { cast } from '../story/cast';
import type { Story } from '../story/types';
import { missionHash } from './addresses';
import { copyButton } from './answer';
import { h, refs, rich, type Uses } from './dom';
import { face } from './face';
import { getLang, t } from './i18n';
import { lampHelp, lampList } from './lamps';
import { addressOf, sureKey } from './page';
import type { Speech } from './speech';
import { fill, S } from './strings';

/** Where the files of the site lie. The address of the page will not do: `/m/…` is one folder deeper. */
const ROOT = import.meta.env.DEV ? '/' : import.meta.url.replace(/assets\/[^/]*$/, '');

export interface TaskActions {
  use: Uses;
  speech: Speech;
  onHint: (index: number, way?: string) => void;
  /** Above the text: the clock of a shift of the day. */
  banner?: HTMLElement;
  /** Starts the mission afresh to earn the third lamp back. */
  onByHeart: () => void;
  /** Forgets this attempt: requests, notes and hints opened in it. Lamps stay. */
  onRestart: () => void;
  /** Writes to the author of the game. Missing where there is no server. */
  onLetter?: () => void;
}

/** `byHeart`: hints opened before are hidden, and only those opened now count. */
export function taskView(game: Game, mark: Mark, byHeart: { seen: Record<string, number>; done: boolean } | null, act: TaskActions): HTMLElement {
  const { mission } = game;
  const story = storyOf(mission);
  const place = whereabouts(mission);
  const letters = game.places.map((p) => p.letter);
  const seen = (m: { hints: number; seen?: number }, way = '') => (byHeart ? (byHeart.seen[way] ?? 0) : opened(m));
  // A case is over when the hole is closed, not when the trace is found.
  const over = mission.case ? mark.fixed || !!mark.missed : mark.solved;
  const missed = !!mission.case && !!mark.missed && !mark.fixed;
  const hinted = !mark.alone && (!mission.case || mark.hints > 0);
  const costs = !mark.alone && (byHeart ? !Object.keys(byHeart.seen).length : !(mission.case ? mark.fixed : over) && !mark.hints);
  return h(
    'div',
    { class: 'task' },
    h('h2', {}, t(mission.title)),
    h('p', { class: 'link-line' }, !!story && copyButton(() => addressOf(missionHash(mission)), t(S.missionLink), t(S.copied)), ' ', sureKey(t(S.restart), t(S.restartSure), act.onRestart)),
    place && h('p', { class: 'where' }, place),
    h('div', { class: 'lamp-line' }, lampList(mission, mark), lampHelp(mission)),
    act.banner ?? null,
    !!mission.big && h('p', { class: 'big-job' }, h('b', {}, `${t(S.bigJob)}.`), ` ${t(S.bigJobText)}`),
    byHeart && h('p', { class: 'memo' }, t(mission.case ? S.byHeartCase : S.byHeartOn)),
    !byHeart &&
      over &&
      (hinted || missed) &&
      h('div', { class: 'memo' }, h('p', {}, t(!hinted ? S.lampMissed : missed ? S.lampBoth : S.lampLost)), h('button', { type: 'button', class: 'key', onclick: act.onByHeart }, t(S.byHeart))),
    story && cityOf(mission).missions[0] === mission && h('p', { class: 'intro' }, t(chapterOf(mission)!.intro)),
    story && spoken(mission, story, mark.solved && (!byHeart || byHeart.done), act.speech),
    h('p', { class: 'brief' }, ...refs(t(mission.brief))),
    h(
      'ol',
      { class: 'way', 'aria-label': t(S.way) },
      ...[mission.from, ...(mission.via ?? []).map((v) => v.place), mission.to].map((p, i) => h('li', {}, h('b', {}, letters[i]), t(p.name))),
    ),
    h('p', { class: 'goal' }, fill(t(mission.case ? S.caseGoal : mission.ambush ? S.goalAmbush : mission.gear?.stunt?.kind === 'hauler' ? S.goalHaul : mission.chase ? S.goalChase : mission.limit ? S.goalLimit : S.goal), { a: letters[0], z: letters[letters.length - 1], n: mission.limit ?? 0, ...(mission.ambush && { who: t({ en: mission.ambush.name.en.toLowerCase(), ru: mission.ambush.name.ru }), at: mission.ambush.at.replace(':', t({ en: ' and ', ru: ' и ' })) }) }), ...(mission.gear?.cameras ? [' ', t(S.goalUnseen)] : []), ...(mission.chase?.unseen ? [' ', fill(t(S.goalAlone), { z: letters[letters.length - 1], n: mission.chase.unseen })] : [])),
    !!mission.big && h('h3', {}, t(S.plan)),
    !!mission.big && h('ol', { class: 'plan' }, ...mission.big.plan.map((step, i) => h('li', { class: i < game.planned ? 'done' : i === game.planned ? 'now' : '' }, t(step), i < game.planned ? h('span', { class: 'spoken' }, ` (${t(S.ready)})`) : null))),
    !!mission.case && h('h3', {}, t(S.caseHow)),
    !!mission.case && h('ol', {}, ...[S.caseHow1, S.caseHow2, S.caseHow3].map((x) => h('li', {}, fill(t(x), { n: mission.case!.questions.length })))),
    !!mission.case && h('p', { class: 'note' }, h('b', {}, `${t(LEVELS[mission.case.level].name)}.`), ` ${t(LEVELS[mission.case.level].how)}`),
    !mission.case && mark.solved && h('p', { class: 'best' }, fill(t(S.best), { p: mark.quiet })),
    h('h3', {}, t(S.known)),
    h('ul', {}, ...mission.known.map((k) => h('li', {}, ...rich(t(k), act.use)))),
    ...(mission.ways
      ? [
          h('h3', {}, t(S.ways)),
          h('p', { class: 'note' }, t(S.waysNote)),
          ...mission.ways.map((w) => {
            const m = mark.ways?.[w.id];
            return wayCard(w, m, hintBox(w.hints, game.passed(w.id), seen(m ?? { hints: 0 }, w.id), false, act, w.id));
          }),
        ]
      : [h('h3', {}, t(S.hints)), hintBox(mission.hints, game.passed(), seen(mark), costs, act, undefined, !!mission.case)]),
    !!act.onLetter && h('p', { class: 'wrong' }, h('button', { type: 'button', class: 'mini', onclick: act.onLetter }, t(S.letterKey))),
  );
}

/** Three missions leave the town, and the cases lie in different ones: the map changes, so it is said. */
export function whereabouts(mission: Mission) {
  // Shifts of the day and missions of players belong to no town.
  const home = cities.find((c) => c.missions.includes(mission));
  const site = mission.site;
  if (!home || !site || (site.map === home.map && !mission.case)) return null;
  const town = cities.find((c) => c.map === site.map);
  return town ? fill(t(S.elsewhere), { city: t(town.name) }) : fill(t(S.outside), { city: t(home.name), site: t(site.name).replace(/^./, (x) => x.toLowerCase()) });
}

/** Browsers keep a clip for a day. A new recording of the lines needs a new number. */
const CAST = 3;

/** Rook drives in every mission, and the player helps Rook. Whoever speaks is the passenger of this trip. */
function spoken({ id, case: kase }: Mission, { who, say, home }: Story, over: boolean, speech: Speech) {
  const { name, role } = cast[who];
  const alone = who === 'rook';
  const head = kase ? S.rideCase : alone ? (over ? S.rideAloneOver : S.rideAlone) : over ? S.rideOver : S.ride;
  const words = (part: 'say' | 'home') => ({ who, text: t(part === 'say' ? say : home), clip: `${ROOT}voices/${getLang()}/${id}-${part}.mp3?${CAST}` });
  // Afterwards the first words are kept as a recording.
  const before = over ? { ...words('say'), key: t(kase ? S.tapeCase : S.tape0), mark: t(kase ? S.tapeCaseMark : S.tapeMark), back: t(S.tape1) } : null;
  return h(
    'blockquote',
    { class: 'rider' },
    h('header', {}, !kase && !alone && face(cast.rook.look, 'driver'), h('div', {}, h('b', {}, t(head)), h('span', {}, t(kase ? S.rideCaseNote : S.rideNote)))),
    speech.show(words(over ? 'home' : 'say'), () => h('footer', {}, h('b', {}, t(name)), t(role)), before),
  );
}

/** Hints that are open, then a key for the next one that would tell the player something new. */
function hintBox(hints: Hint[], passed: boolean[], seen: number, costs: boolean, act: TaskActions, way?: string, kase = false): HTMLElement {
  const next = nextHint(passed, seen);
  const step = passed.indexOf(false);
  const shown = hints.map((x, i) => [x, i] as const).filter(([, i]) => seen & (1 << i));
  // Hints about one step belong together: count the steps, not the hints.
  const ends = hints.map((x, i) => !!x.done || i === hints.length - 1 || x.part !== hints[i + 1].part);
  const number = ends.slice(0, Math.max(0, step)).filter(Boolean).length + 1;
  const all = ends.filter(Boolean).length;
  return h(
    'div',
    { class: 'hints' },
    shown.length > 0 && h('ol', {}, ...shown.map(([x, i]) => h('li', { class: passed[i] ? 'known' : '' }, ...rich(t(x), act.use)))),
    step < 0
      ? h('p', { class: 'note' }, t(kase ? S.hintsCase : S.hintsNone))
      : next < 0
        ? h('p', { class: 'note' }, t(S.hintsOut))
        : h(
            'div',
            { class: 'ask' },
            h('span', { class: 'steps', 'aria-hidden': 'true' }, ...Array.from({ length: all }, (_, i) => h('i', { class: i < number - 1 ? 'on' : i === number - 1 ? 'now' : '' }))),
            h('p', { class: 'note' }, fill(t(S.hintStep), { n: number, all }), costs && ` ${t(S.hintCost)}`),
            h('button', { type: 'button', class: 'key', onclick: () => act.onHint(next, way) }, t(S.hint)),
          ),
  );
}

/** One direction with hints of its own. What is behind the others stays unknown. */
function wayCard({ name, tools, weakness }: Way, mark: WayMark | undefined, hints: HTMLElement) {
  const done = !!mark?.done;
  return h(
    'section',
    { class: `road${done ? ' done' : ''}` },
    h('h4', {}, t(name), done && h('em', {}, t(S.wayDone))),
    h('p', {}, tools.map((x) => t(S[x])).join(' + '), done && `. ${t(weakness.name)}`),
    hints,
  );
}
