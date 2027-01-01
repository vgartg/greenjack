import { load, store } from '../storage';

type Voice = { to: AudioNode; at: number };

/** Somebody is talking. */
export interface Clip {
  /** Seconds since the first word, and how many there are. */
  at(): number;
  length: number;
  /** How loud it is at this moment, 0 to 1. */
  loud(): number;
  stop(): void;
}

/**
 * All of it is made on the spot from noise and a few oscillators, as a control room would sound: relays, a radio,
 * a town behind the window. Off until the player asks for it.
 */
export class Sound {
  on = load('sound') === 'on';
  /** 0 to 1. It is kept while the sound is off. */
  level = Math.min(1, Math.max(0.05, Number(load('volume') ?? 0.7) || 0.7));
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private town!: GainNode;
  private siren!: { gain: GainNode; tone: BiquadFilterNode };
  private last = new Map<string, number>();

  constructor() {
    // A browser plays nothing before the first key or click, even if the player wanted sound last time.
    const wake = () => {
      if (this.on) this.start();
    };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.on) return;
      void (document.hidden ? this.ctx.suspend() : this.ctx.resume());
    });
  }

  toggle() {
    this.on = !this.on;
    store('sound', this.on ? 'on' : '');
    if (this.on) {
      this.start();
      this.relay();
    } else if (this.ctx) {
      this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      window.setTimeout(() => !this.on && void this.ctx!.suspend(), 250);
    }
  }

  /** What the next switching on goes back to. */
  keep(level: number) {
    this.level = level;
    store('volume', String(level));
  }

  /** Nothing at all at the bottom. Any other place turns the sound on as well. */
  setLevel(level: number) {
    if (level > 0) {
      this.level = Math.min(1, level);
      store('volume', String(this.level));
    }
    if (level > 0 !== this.on) this.toggle();
    else if (this.on && this.ctx) this.out.gain.setTargetAtTime(this.gain, this.ctx.currentTime, 0.03);
  }

  /** A click to judge the loudness by. */
  sample() {
    if (this.on) this.start();
    this.relay();
  }

  /** The ear hears in steps of ten, so the middle of the slider is about half as loud and not almost as loud. */
  private get gain() {
    return 1.05 * this.level ** 1.8;
  }

  private start() {
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
    this.out.gain.setTargetAtTime(this.gain, ctx.currentTime, 0.08);
  }

  private build() {
    const ctx = (this.ctx = new AudioContext());
    // Nothing may ever jump at the player.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -20;
    limit.ratio.value = 8;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(limit).connect(ctx.destination);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      // Between white and brown: soft without booming.
      brown = (brown + 0.06 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = brown * 2.4 + (Math.random() * 2 - 1) * 0.08;
    }

    // The town: tyres far away, slowly coming and going.
    this.town = ctx.createGain();
    this.town.gain.value = 0;
    const wash = this.play(this.noise, 0, true);
    const dull = this.filter('lowpass', 420, 0.3);
    const swell = ctx.createOscillator();
    const depth = ctx.createGain();
    swell.frequency.value = 0.07;
    depth.gain.value = 120;
    swell.connect(depth).connect(dull.frequency);
    swell.start();
    wash.connect(dull).connect(this.town).connect(this.out);

    // One siren for all patrols, streets away: what is heard is how near they are.
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const tone = this.filter('lowpass', 500, 0.5);
    const horn = ctx.createOscillator();
    const second = ctx.createOscillator();
    const wail = ctx.createOscillator();
    const range = ctx.createGain();
    horn.type = second.type = 'triangle';
    horn.frequency.value = 620;
    second.frequency.value = 623;
    wail.frequency.value = 0.28;
    range.gain.value = 170;
    wail.connect(range);
    range.connect(horn.frequency);
    range.connect(second.frequency);
    horn.connect(tone);
    second.connect(tone);
    tone.connect(gain).connect(this.out);
    for (const o of [horn, second, wail]) o.start();
    this.siren = { gain, tone };
  }

  private filter(type: BiquadFilterType, hz: number, q = 0.7) {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  }

  private play(buffer: AudioBuffer, at = 0, loop = false, seconds?: number) {
    const s = this.ctx!.createBufferSource();
    s.buffer = buffer;
    s.loop = loop;
    s.start(at || this.ctx!.currentTime, Math.random() * 2, seconds);
    return s;
  }

  /** A gain that rises and falls once. */
  private swell({ to, at }: Voice, peak: number, attack: number, fall: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + fall);
    g.connect(to);
    return g;
  }

  private tone(hz: number, v: Voice, peak: number, attack: number, fall: number, type: OscillatorType = 'sine', end = hz) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, v.at);
    if (end !== hz) o.frequency.exponentialRampToValueAtTime(end, v.at + attack + fall);
    o.connect(this.swell(v, peak, attack, fall));
    o.start(v.at);
    o.stop(v.at + attack + fall + 0.05);
  }

  private hiss(hz: number, q: number, v: Voice, peak: number, attack: number, fall: number, type: BiquadFilterType = 'bandpass') {
    const f = this.filter(type, hz, q);
    this.play(this.noise, v.at, false, attack + fall + 0.05).connect(f).connect(this.swell(v, peak, attack, fall));
  }

  /** Null while there is nothing to play or the same has just been played. */
  private voice(name: string, rest = 0.05, delay = 0): Voice | null {
    const { ctx } = this;
    if (!this.on || !ctx || ctx.state !== 'running') return null;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -9) < rest) return null;
    this.last.set(name, now);
    return { to: this.out, at: now + 0.005 + delay };
  }

  private clips = new Map<string, Promise<AudioBuffer | null>>();

  /** Plays a recording. Null if the sound is off, if the browser does not allow it yet, or if it does not come in time. */
  async clip(url: string, wait: number): Promise<Clip | null> {
    if (!this.on || !url || navigator.userActivation?.hasBeenActive === false) return null;
    this.start();
    const ctx = this.ctx!;
    const late = <T>(p: Promise<T>) => Promise.race([p, new Promise<null>((r) => window.setTimeout(r, wait, null))]);
    let got = this.clips.get(url);
    if (!got) {
      got = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => ctx.decodeAudioData(data))
        .catch(() => (this.clips.delete(url), null));
      this.clips.set(url, got);
      // A few of the last ones, for those who listen twice.
      if (this.clips.size > 6) this.clips.delete(this.clips.keys().next().value!);
    }
    const buffer = await late(got);
    if (!buffer || !this.on || ctx.state === 'closed') return null;
    if (ctx.state !== 'running') await late(ctx.resume());
    if (ctx.state !== 'running') return null;
    const source = ctx.createBufferSource();
    const ear = ctx.createAnalyser();
    const gain = ctx.createGain();
    gain.gain.value = 1.5;
    ear.fftSize = 512;
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(ear);
    gain.connect(this.out);
    const from = ctx.currentTime + 0.03;
    source.start(from);
    const wave = new Float32Array(ear.fftSize);
    return {
      length: buffer.duration,
      at: () => Math.max(0, ctx.currentTime - from),
      loud: () => {
        ear.getFloatTimeDomainData(wave);
        return Math.min(1, Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length) * 5);
      },
      stop: () => {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
        source.stop(ctx.currentTime + 0.15);
      },
    };
  }

  /** A light obeys: a contactor in a grey cabinet, closing and settling. */
  relay() {
    const v = this.voice('relay');
    if (!v) return;
    const pitch = 0.94 + Math.random() * 0.12;
    for (const [delay, loud] of [[0, 1], [0.034, 0.45]]) {
      const w = { to: v.to, at: v.at + delay };
      this.hiss(2300 * pitch, 2.5, w, 1.5 * loud, 0.001, 0.022);
      this.tone(190 * pitch, w, 0.3 * loud, 0.001, 0.045, 'sine', 90);
    }
  }

  /** Something obeys for the first time: a radio opens, two low pips, and it closes. */
  access() {
    const v = this.voice('access', 0.4);
    if (!v) return;
    this.hiss(1700, 0.9, v, 0.7, 0.008, 0.11);
    this.tone(587, { ...v, at: v.at + 0.13 }, 0.1, 0.008, 0.1);
    this.tone(880, { ...v, at: v.at + 0.25 }, 0.1, 0.008, 0.18);
    this.hiss(1500, 0.9, { ...v, at: v.at + 0.46 }, 0.45, 0.004, 0.06);
  }

  /** The car pulls away. */
  leave() {
    const v = this.voice('leave', 0.5);
    if (!v) return;
    this.hiss(260, 0.8, v, 1.1, 0.25, 0.9, 'lowpass');
    this.tone(58, v, 0.16, 0.2, 0.9, 'triangle', 96);
  }

  /** The horn from the garage. */
  horn(kind: string) {
    const v = this.voice('horn', 0.4);
    if (!v) return;
    const at = (s: number) => ({ ...v, at: v.at + s });
    const beep = (hz: number, s: number, fall: number, end = hz) => {
      this.tone(hz, at(s), 0.1, 0.015, fall, 'triangle', end);
      this.tone(hz * 1.26, at(s), 0.07, 0.015, fall, 'triangle', end * 1.26);
    };
    if (kind === 'double') [0, 0.2].forEach((s) => beep(440, s, 0.13));
    else if (kind === 'duck') [0, 0.19].forEach((s) => (this.tone(520, at(s), 0.12, 0.01, 0.15, 'sawtooth', 300), this.hiss(900, 3, at(s), 0.3, 0.01, 0.12)));
    else if (kind === 'tram') [0, 0.16, 0.32].forEach((s) => this.bell(1318, at(s), 0.13));
    else if (kind === 'ship') [98, 147, 98.6].forEach((hz) => this.tone(hz, v, 0.15, 0.18, 1.3, 'triangle'));
    else if (kind === 'fanfare') [392, 523.25, 659.25, 783.99, 659.25, 783.99].forEach((hz, i) => beep(hz / 1, [0, 0.14, 0.28, 0.42, 0.62, 0.76][i], i === 5 ? 0.5 : 0.13));
  }

  /** Home: three quiet bells, one after another. */
  home() {
    const v = this.voice('home', 0.5);
    if (!v) return;
    [392, 493.88, 587.33].forEach((hz, i) => this.bell(hz, { ...v, at: v.at + i * 0.13 }, 0.15));
  }

  private bell(hz: number, v: Voice, peak: number) {
    this.tone(hz, v, peak, 0.006, 1.5);
    this.tone(hz * 2.01, v, peak * 0.28, 0.004, 0.7);
    this.tone(hz * 3.9, v, peak * 0.1, 0.002, 0.22);
  }

  /** It did not work out: tyres, and a door shut. No trumpet. */
  fail() {
    const v = this.voice('fail', 0.5);
    if (!v) return;
    this.hiss(900, 3, v, 0.6, 0.03, 0.22);
    this.tone(105, { ...v, at: v.at + 0.2 }, 0.34, 0.003, 0.22, 'sine', 52);
  }

  /** The horn in the control room, two rooms away. */
  alarm() {
    const v = this.voice('alarm', 2);
    if (!v) return;
    for (const at of [0, 0.62]) {
      this.tone(415, { ...v, at: v.at + at }, 0.05, 0.04, 0.46, 'triangle', 408);
      this.tone(277, { ...v, at: v.at + at }, 0.05, 0.04, 0.46, 'triangle', 272);
    }
  }

  /** The computer goes off: the fan runs down. */
  off() {
    const v = this.voice('off', 1);
    if (!v) return;
    this.tone(180, v, 0.12, 0.01, 1.1, 'triangle', 30);
    this.hiss(700, 1, v, 0.25, 0.01, 0.9);
  }

  /** Over to another relay: the line goes dead, clicks, and hums again. */
  over() {
    const v = this.voice('over', 0.5);
    if (!v) return;
    this.tone(440, v, 0.08, 0.002, 0.1, 'sine', 120);
    for (let i = 0; i < 5; i++) this.hiss(2600, 3, { ...v, at: v.at + 0.3 + i * 0.16 + (i % 2) * 0.05 }, 0.6, 0.001, 0.02);
    this.tone(440, { ...v, at: v.at + 1.3 }, 0.07, 0.05, 0.3);
  }

  /** Two cars that both had green: brakes, tin, and glass after it. */
  crash() {
    const v = this.voice('crash', 1);
    if (!v) return;
    this.hiss(2600, 9, v, 0.35, 0.02, 0.16);
    const hit = { ...v, at: v.at + 0.16 };
    this.hiss(420, 0.8, hit, 1.6, 0.002, 0.26);
    this.tone(82, hit, 0.6, 0.002, 0.24, 'sine', 40);
    for (const [late, f] of [[0.09, 5200], [0.16, 6400], [0.27, 4700]]) this.hiss(f, 7, { ...v, at: hit.at + late }, 0.5, 0.001, 0.09);
  }

  /** A wrong answer, a key that does nothing yet. */
  no() {
    const v = this.voice('no', 0.12);
    if (v) this.tone(150, v, 0.2, 0.003, 0.09, 'sine', 100);
  }

  /** The bell of a bridge before it goes up. */
  bridge() {
    const v = this.voice('bridge', 1);
    if (v) for (let i = 0; i < 4; i++) this.bell(i % 2 ? 660 : 698, { ...v, at: v.at + i * 0.32 }, 0.07);
  }

  /** Posts go into the ground: air, steel on steel, and a thud at the end. */
  posts() {
    const v = this.voice('posts', 0.25);
    if (!v) return;
    this.hiss(1900, 0.8, v, 0.5, 0.03, 0.5);
    for (let i = 0; i < 5; i++) this.tone(430 - i * 28, { ...v, at: v.at + 0.06 + i * 0.07 }, 0.05, 0.002, 0.07, 'triangle', 300 - i * 20);
    this.tone(92, { ...v, at: v.at + 0.55 }, 0.3, 0.003, 0.2, 'sine', 54);
  }

  /** The bell of a tram, twice, and its wheels in the curve. */
  tram() {
    const v = this.voice('tram', 0.8);
    if (!v) return;
    for (const at of [0, 0.19, 0.6, 0.79]) this.bell(1244.5, { ...v, at: v.at + at }, 0.075);
    this.hiss(3100, 14, { ...v, at: v.at + 1 }, 0.3, 0.35, 0.8);
  }

  /** A tape is put in. */
  shutter() {
    const v = this.voice('shutter', 0.15);
    if (!v) return;
    this.hiss(3200, 2, v, 0.9, 0.001, 0.02);
    this.hiss(1500, 2, { ...v, at: v.at + 0.09 }, 0.9, 0.001, 0.035);
    this.tone(1960, { ...v, at: v.at + 0.16 }, 0.035, 0.01, 0.16);
  }

  /** A motor and a chain: garage, substation, lorry. */
  motor() {
    const v = this.voice('motor', 0.6);
    if (!v) return;
    this.tone(74, v, 0.16, 0.12, 0.8, 'triangle', 62);
    for (let i = 0; i < 7; i++) this.hiss(1300, 4, { ...v, at: v.at + 0.1 + i * 0.1 }, 0.35, 0.002, 0.03);
  }

  /** An award: a coin of enamel put down on glass. */
  award() {
    const v = this.voice('award', 0.5);
    if (!v) return;
    this.bell(783.99, v, 0.12);
    this.bell(1174.66, { ...v, at: v.at + 0.1 }, 0.1);
  }

  /** Once a frame. `near`: 0 no patrol, 1 right behind. Nothing is heard while the town waits or is out of sight. */
  live(shown: boolean, near: number, siren: boolean) {
    const { ctx } = this;
    if (!this.on || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.town.gain.setTargetAtTime(shown ? 0.16 : 0, now, 0.6);
    this.siren.gain.gain.setTargetAtTime(shown && siren ? 0.012 + 0.07 * near * near : 0, now, 0.35);
    this.siren.tone.frequency.setTargetAtTime(380 + 1500 * near, now, 0.35);
  }
}
