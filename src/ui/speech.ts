import type { Cast } from '../story/cast';
import { cast } from '../story/cast';
import { h } from './dom';
import { face, HEADS_HELD, pull, rehearse } from './face';
import { t } from './i18n';
import type { Clip, Sound } from './sound';
import { S } from './strings';

/** What is said, by whom, and the recording of it if there is one. */
export interface Words {
  who: Cast;
  text: string;
  clip: string;
}

/** What the same person said before the trip, and the keys that lead there and back. */
export interface Before extends Words {
  key: string;
  mark: string;
  back: string;
}

/** Letters a second without a recording. */
const PACE = 42;
/** Longer than this nobody waits for a recording. */
const WAIT = 1500;
/** Does the browser let the page be heard? */
const allowed = () => navigator.userActivation?.hasBeenActive !== false;
const VOWEL = /[aeiouyаеёиоуыэюя]/i;

/** How much time a letter takes compared to others: people breathe at the end of a sentence. */
const weight = (c: string) => (/[.!?…]/.test(c) ? 9 : /[,:;—]/.test(c) ? 5 : 1);

/**
 * Somebody on the back seat talks: the text comes letter by letter, the face moves, and if the sound is on
 * there is a voice. When the last letter is there, they are quiet and sit still.
 */
export class Speech {
  private card: HTMLElement | null = null;
  private key = '';
  /** The next card that is asked for is talked through from the start. */
  private fresh = false;
  private stop: () => void = () => {};
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(
    private sound: Sound,
    /** The key that switches the sound on has to change with it. */
    private onSound: () => void,
  ) {}

  /** A mission has been opened or won. */
  renew() {
    this.fresh = true;
  }

  /** The panel is built again and again while somebody talks: the card stays the same one. */
  show(words: Words, foot: () => HTMLElement, before: Before | null = null): HTMLElement {
    const key = `${words.clip} ${words.text}`;
    if (this.card && key === this.key && !this.fresh) return this.card;
    // Another language is no reason to start talking again.
    const talk = this.fresh || !this.card;
    this.stop();
    this.fresh = false;
    this.key = key;
    return (this.card = this.build(words, foot, talk, before));
  }

  /** The other recording takes the place of the card and is played at once. */
  private swap(words: Words, foot: () => HTMLElement, before: Before, old: boolean) {
    const was = this.card!;
    this.stop();
    this.card = this.build(words, foot, true, before, old);
    was.replaceWith(this.card);
    this.card.querySelector<HTMLElement>('.tape-key')!.focus({ preventScroll: true });
  }

  private build(words: Words, foot: () => HTMLElement, talk: boolean, before: Before | null = null, old = false) {
    const spoken = old ? before! : words;
    const { look } = cast[words.who];
    const img = face(look);
    const said = h('span', {});
    const rest = h('span', { class: 'unsaid' });
    const again = h('button', { type: 'button', class: 'again' }, t(S.listen));
    const card = h(
      'div',
      { class: 'rider-talk' },
      img,
      h(
        'div',
        {},
        old ? h('small', { class: 'tape-mark' }, before!.mark) : null,
        h('p', {}, h('span', { class: 'spoken' }, spoken.text), h('span', { 'aria-hidden': 'true' }, said, rest)),
        foot(),
        h('div', { class: 'talk-keys' }, again, before ? h('button', { type: 'button', class: 'again tape-key', onclick: () => this.swap(words, foot, before, !old) }, old ? before.back : before.key) : null),
      ),
    );
    const put = (n: number) => {
      said.textContent = spoken.text.slice(0, n);
      rest.textContent = spoken.text.slice(n);
    };
    const play = (aloud: boolean) => {
      this.stop();
      this.stop = this.talk(spoken, card, img, put, aloud, (talking) => {
        card.classList.toggle('talking', talking);
        again.textContent = t(talking ? S.hush : S.listen);
      });
    };
    again.addEventListener('click', () => {
      if (card.classList.contains('talking')) return this.stop();
      if (!this.sound.on) {
        this.sound.toggle();
        this.onSound();
      }
      play(true);
    });
    // Who reads faster than people talk has the whole text at once.
    card.querySelector('p')!.addEventListener('click', () => this.stop());
    put(spoken.text.length);
    if (talk && this.sound.on && !allowed()) this.holdOn(card, () => play(true));
    else if (talk) play(false);
    return card;
  }

  /**
   * After a reload the browser keeps the page silent until the first click or key. Nobody starts talking without a voice then:
   * the text is there to read, and the first touch of the page lets them speak from the beginning.
   */
  private holdOn(card: HTMLElement, go: () => void) {
    const events = ['click', 'keydown'] as const;
    const leave = () => events.forEach((e) => removeEventListener(e, heard, true));
    const heard = () =>
      // First whatever the click was meant for: another mission, the loudspeaker or the key of this card.
      setTimeout(() => {
        if (over || !allowed()) return;
        this.stop();
        if (this.card === card && card.isConnected && this.sound.on && !card.classList.contains('talking')) go();
      });
    let over = false;
    for (const e of events) addEventListener(e, heard, true);
    this.stop = () => {
      over = true;
      leave();
    };
  }

  /** Returns what ends it early: the whole text, a closed mouth, no voice. `asked`: the player has pressed the key. */
  private talk({ who, text, clip }: Words, card: HTMLElement, img: HTMLImageElement, put: (n: number) => void, asked: boolean, on: (talking: boolean) => void): () => void {
    const { look } = cast[who];
    const calm = this.calm.matches;
    const sums: number[] = [];
    for (const c of text) sums.push((sums[sums.length - 1] ?? 0) + weight(c));
    const all = sums[sums.length - 1];
    let over = false;
    let voice: Clip | null = null;
    let begun = 0;
    let seen = false;
    let turned = 0;
    let moved = 0;
    let blink = 1200 + Math.random() * 2000;
    let pose = { mouth: 0 as 0 | 1 | 2, head: 0, blink: false };
    const end = () => {
      if (over) return;
      over = true;
      voice?.stop();
      put(text.length);
      pull(img, look);
      on(false);
    };
    const step = (now: number) => {
      if (over) return;
      const visible = card.isConnected && card.offsetParent !== null;
      if (!visible && seen) return end();
      requestAnimationFrame(step);
      // Another page lies over the map: nobody would hear it.
      if (!visible || !begun) return;
      const past = voice ? voice.at() : (now - begun) / 1000;
      const part = voice ? past / voice.length : (past * PACE) / all;
      if (part >= 1) return end();
      let n = sums.findIndex((x) => x > part * all);
      if (n < 0) n = text.length;
      if (!calm) put(n);
      if (calm || now - turned < 85) return;
      turned = now;
      const c = text[n] ?? '';
      const loud = voice ? voice.loud() : VOWEL.test(c) ? 1 : /\p{L}/u.test(c) ? 0.4 : 0;
      pose = { ...pose, mouth: loud > 0.55 ? 2 : loud > 0.14 ? 1 : 0, blink: false };
      if (now - begun > blink) {
        pose.blink = true;
        if (now - begun > blink + 130) blink = now - begun + 1500 + Math.random() * 2600;
      }
      if (now - moved > 340 + Math.random() * 500) {
        moved = now;
        pose.head = (pose.head + 1 + Math.floor(Math.random() * (HEADS_HELD - 1))) % HEADS_HELD;
      }
      pull(img, look, pose);
    };
    if (!calm) rehearse(look);
    on(true);
    if (!calm) put(0);
    const first = (now: number) => {
      if (over) return;
      if (!card.isConnected || card.offsetParent === null) return void requestAnimationFrame(first);
      seen = true;
      void this.sound.clip(clip, asked ? WAIT * 4 : WAIT).then((got) => {
        if (over) return got?.stop();
        voice = got;
        begun = performance.now();
        // Nothing to hear and nothing that may move.
        if (!voice && calm) end();
      });
      step(now);
    };
    requestAnimationFrame(first);
    return end;
  }
}
