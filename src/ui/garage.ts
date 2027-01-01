import { BIG_PAY, dollars, FARE_RANGE, ITEMS, SHIFT_PAY, SLOTS, WEEK_PAY, type Item, type Slot, type Wear } from '../garage';
import type { Progress } from '../progress';
import { GARAGE } from './addresses';
import { garagePicture, thingPicture } from './car';
import { h } from './dom';
import { t, type Text } from './i18n';
import { Page } from './page';
import { fill, S } from './strings';

const GROUPS: { name: Text; slots: Slot[] }[] = [
  { name: S.shopPaint, slots: ['paint'] },
  { name: S.shopStripe, slots: ['stripe'] },
  { name: S.shopRoof, slots: ['roof'] },
  { name: S.shopWheels, slots: ['wheels'] },
  { name: S.shopGlow, slots: ['glow'] },
  { name: S.shopTrail, slots: ['trail'] },
  { name: S.shopHorn, slots: ['horn'] },
  { name: S.shopRoom, slots: ['wall', 'corner', 'floor'] },
];

/** Where Rook spends the money. A thing is tried on first and paid for afterwards. */
export class GaragePage extends Page {
  private group = 0;
  /** What is being tried on and is not ours yet. */
  private trial: Item | null = null;

  constructor(
    private progress: Progress,
    private onHorn: (kind: string) => void,
  ) {
    super();
  }

  match = (hash: string) => hash === GARAGE;

  enter() {
    this.trial = null;
    this.refresh();
  }

  private pick(x: Item) {
    const { progress } = this;
    if (x.slot === 'horn') this.onHorn(x.id);
    if (progress.owns(x)) {
      this.trial = null;
      progress.wear(x.slot, progress.wears(x) ? null : x.id);
    } else this.trial = this.trial === x ? null : x;
    this.refresh();
  }

  private buy(x: Item) {
    if (!this.progress.buy(x)) return;
    this.trial = null;
    this.refresh();
    // The key that was pressed is gone: on to the thing itself.
    this.el.querySelector<HTMLElement>(`[data-key="${x.slot}-${x.id}"]`)?.focus({ preventScroll: true });
  }

  private things(slots: Slot[]) {
    const { progress } = this;
    return ITEMS.filter((x) => slots.includes(x.slot)).map((x) => {
      const [owned, worn, tried] = [progress.owns(x), progress.wears(x), this.trial === x];
      const state = worn ? t(S.shopOn) : owned ? t(S.shopOwned) : tried ? `${dollars(x.price)}, ${t(S.shopTrying)}` : dollars(x.price);
      return h(
        'button',
        { type: 'button', 'data-key': `${x.slot}-${x.id}`, class: `${worn ? 'worn' : owned ? 'owned' : progress.money < x.price ? 'dear' : ''}${tried ? ' tried' : ''}`, 'aria-pressed': String(worn || tried), onclick: () => this.pick(x) },
        thingPicture(x.slot, x.id),
        h('b', {}, t(x.name)),
        h('small', {}, t(x.about)),
        h('span', {}, state),
      );
    });
  }

  /** What to do with the thing that is being tried on. */
  private till() {
    const { trial: x, progress } = this;
    if (!x) return h('p', { class: 'till', role: 'status' }, t(SLOTS.some((s) => progress.garage.wear[s]) ? S.shopHint : S.shopFirst));
    const short = x.price - progress.money;
    return h(
      'p',
      { class: 'till on', role: 'status' },
      h('span', {}, h('b', {}, t(x.name)), ` ${short > 0 ? fill(t(S.shopShort), { n: dollars(short) }) : t(S.shopTrying)}`),
      short <= 0 && h('button', { type: 'button', class: 'key', 'data-key': 'buy', onclick: () => this.buy(x) }, `${t(S.shopBuy)} ${dollars(x.price)}`),
      h('button', { type: 'button', class: 'key quiet', 'data-key': 'off', onclick: () => this.pick(x) }, t(S.shopOff)),
    );
  }

  refresh() {
    const { progress, trial } = this;
    const wear: Wear = { ...progress.garage.wear, ...(trial && { [trial.slot]: trial.id }) };
    this.fill(
      t(S.shop),
      h(
        'div',
        { class: 'garage' },
        h(
          'div',
          { class: 'hall' },
          garagePicture(wear, t(S.shopView)),
          this.till(),
          h('p', { class: 'purse' }, t(S.shopMoney), ' ', h('b', {}, dollars(progress.money))),
          h(
            'details',
            { open: !progress.earned },
            h('summary', {}, t(S.shopHow)),
            h('p', {}, fill(t(S.shopFees), { from: dollars(FARE_RANGE[0]), to: dollars(FARE_RANGE[1]), shift: dollars(SHIFT_PAY), week: dollars(WEEK_PAY), big: dollars(BIG_PAY * 2) })),
            h('p', {}, t(S.shopPlay)),
          ),
        ),
        h(
          'div',
          { class: 'shop' },
          h(
            'div',
            { class: 'racks', role: 'group', 'aria-label': t(S.shopRacks) },
            ...GROUPS.map((g, i) =>
              h(
                'button',
                {
                  type: 'button',
                  'data-key': `rack-${i}`,
                  'aria-pressed': String(i === this.group),
                  onclick: () => {
                    this.group = i;
                    this.trial = null;
                    this.refresh();
                  },
                },
                t(g.name),
              ),
            ),
          ),
          h('div', { class: 'things' }, ...this.things(GROUPS[this.group].slots)),
        ),
      ),
    );
  }
}
