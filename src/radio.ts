import type { Pack } from './chat';
import { cast } from './story/cast';
import type { Chapter, Story } from './story/types';
import type { Game } from './game';
import { quietLine } from './marks';
import { dist } from './city/map';
import { Traffic, type Car } from './city/traffic';
import type { Text } from './ui/i18n';

/** Who is talking: the patrols, the control room, people in the street, and Rook in the orange car. */
export type Channel = 'police' | 'control' | 'town' | 'driver' | 'crew';
export interface Line {
  channel: Channel;
  text: Text;
  /** Whoever sits in the car, when it is not the driver who speaks. */
  name?: Text;
}

const b = (en: string, ru: string): Text => ({ en, ru });

/** Call signs in the order the cars come. */
const CARS = ['07', '12', '21', '30', '33'];

/**
 * 07 has seen everything and is hungry, 12 is new and keen, 21 says as little as possible.
 * Their own lists go in that order: two lines of 07, one of 12, one of 21, and one more of each of these two.
 * No list repeats before it is used up.
 */
const SAYS = {
  policeCall: [
    b('Base to all: orange car, old, driver in a dark suit, polite. Who is close?', 'База всем: оранжевая машина, старая, водитель в тёмном костюме, вежливый. Кто рядом?'),
    b('Base: it is the orange one again. Yes, again. Who has petrol?', 'База: опять оранжевая. Да, опять. У кого есть бензин?'),
    b('Base to all: orange car from {at}, and somebody is giving it green. Greenjack again.', 'База всем: оранжевая от {at}, и кто-то включает ей зелёный. Опять этот Greenjack.'),
    b('Base to all: orange car leaving {at}. No sirens in front of the school.', 'База всем: оранжевая выезжает от {at}. У школы без сирен.'),
  ],
  policeIn: [
    b('{car}, I am on it. Coming from {gate}.', '{car}, принимаю. Захожу от {gate}.'),
    b('{car} here, entering at {gate}. Keep my soup warm.', '{car} на связи, въезжаю у {gate}. Суп мой не выливайте.'),
    b('{car}: at {gate}, belt on, here I go!', '{car}: я у {gate}, пристегнулся, еду!'),
    b('{car}. {gate}. Going.', '{car}. {gate}. Еду.'),
    b('{car}: in through {gate}! Shall I take the left side or the right?', '{car}: заезжаю через {gate}! Мне левее или правее?'),
    b('{car}. At {gate}.', '{car}. Я у {gate}.'),
  ],
  policeSee: [
    b('{car}: I see it, orange, going for {id}.', '{car}: вижу, оранжевая, идёт на {id}.'),
    b('{car}: two car lengths. It has signalled. Who signals in a chase?', '{car}: два корпуса. Она включила поворотник. Кто в погоне включает поворотник?'),
    b('{car}: got it in front of me! {id}! Can I put the blue light on?', '{car}: она прямо передо мной! {id}! Можно мигалку?'),
    b('{car}: I see it. Near {id}.', '{car}: вижу. У {id}.'),
    b('{car}: there it is, there it is! Turning at {id}! I said it first!', '{car}: вон она, вон она! Поворачивает у {id}! Это я первый сказал!'),
    b('{car}: orange. {id}.', '{car}: оранжевая. {id}.'),
  ],
  policeRed: [
    b('{car}: standing at red, {id}. The mayor would be pleased.', '{car}: стою на красном, {id}. Мэр был бы доволен.'),
    b('{car}: red at {id}. I have been here long enough to read a poster.', '{car}: красный на {id}. Афишу уже прочитал.'),
    b('{car}: {id}, red. The orange one had green. Who does that?', '{car}: {id}, красный. А у оранжевой был зелёный. Кто это делает?'),
    b('{car}: red. {id}. Waiting.', '{car}: красный. {id}. Жду.'),
    b('{car}: red again, {id}! May I go through? … No? Understood.', '{car}: опять красный, {id}! Можно на красный? … Нельзя? Понял.'),
    b('{car}: {id}. Red. As usual.', '{car}: {id}. Красный. Как всегда.'),
  ],
  policeGone: [
    b('{car}: lost it behind the corner. There is a cat here, if that helps.', '{car}: ушла за угол. Тут кошка, если это важно.'),
    b('{car}: I do not see it any more. I can smell the exhaust.', '{car}: больше не вижу. Но выхлоп чувствую.'),
    b('Base, this is {car}. It is gone. Which way is “gone”, you ask. If I knew.', 'База, это {car}. Пропала. Куда пропала? Знал бы, не стоял бы.'),
  ],
  policeDecoy: [
    b('Base to all: report from {id}, orange car. Everybody there.', 'База всем: рапорт с {id}, оранжевая машина. Все туда.'),
    b('Base: it has been seen at {id}. I know, it is the other way. It says so here.', 'База: её видели у {id}. Да, в другой стороне. Тут так написано.'),
  ],
  policeFooled: [
    b('{car} at {id}. There is a pigeon here and no car.', '{car} на {id}. Тут голубь, а машины нет.'),
    b('{car}: {id}, nobody. Who writes these reports?', '{car}: {id}, никого. Кто пишет эти рапорты?'),
  ],
  policeBridge: [
    b('{car}: bridge {id} is going up! There is no ship. Where is the ship?', '{car}: мост {id} поднимается! Корабля нет. А где корабль?'),
    b('{car}: standing at bridge {id}. Nice view, by the way.', '{car}: стою у моста {id}. Вид, кстати, хороший.'),
  ],
  policeTram: [
    b('{car}: tram across the road. The driver is waving at me. I am waving back.', '{car}: трамвай поперёк дороги. Вожатый мне машет. Я ему тоже.'),
    b('{car}: there is a tram in front of me and it is not going anywhere.', '{car}: передо мной трамвай, и он никуда не собирается.'),
  ],
  policeTruck: [b('{car}: a rubbish truck in the middle of the street. They are discussing a sofa.', '{car}: посреди улицы мусоровоз. Обсуждают диван.'), b('{car}: behind a rubbish truck. Windows up.', '{car}: стою за мусоровозом. Окна закрыл.')],
  policeDark: [b('{car}: all the lights have gone out. I drive by memory.', '{car}: погасли все светофоры. Еду по памяти.'), b('{car}: dark here. Did we pay the bill?', '{car}: тут темно. За свет заплатили?')],
  policePosts: [b('{car}: posts up right in front of my bonnet. Going round.', '{car}: столбики выросли прямо перед капотом. Объезжаю.')],
  policeHid: [b('{car}: it turned in here somewhere. I see doors, doors and lilac.', '{car}: она где-то тут свернула. Вижу двери, двери и сирень.'), b('Base: nobody has seen it for a minute? Then lunch.', 'База: минуту никто не видел? Тогда обед.')],
  policeWon: [b('{car}: got him. He straightens his tie and says nothing.', '{car}: взял. Поправил галстук и молчит.'), b('{car}: that is it, he is standing. Good driver, though.', '{car}: всё, стоит. Но водит хорошо.')],
  policeLost: [b('Base to all: thank you, go home. It is somewhere else.', 'База всем: спасибо, по домам. Она уже не здесь.'), b('{car}: no orange car. I am writing “not found” with a clear conscience.', '{car}: оранжевой нет. С чистой совестью пишу «не обнаружена».'), b('Base: what shall I write in the report? … No, 12, not that.', 'База: что в рапорте писать? … Нет, 12, такое не надо.')],

  controlDoor: [
    b('Somebody at {host} does not know the password. It happens.', 'На {host} кто-то забыл пароль. Бывает.'),
    b('{host} has turned somebody away again. I am writing down the time.', '{host} опять кого-то не пустил. Записываю время.'),
    b('That is the third refusal at {host}. Is somebody new on duty?', 'Третий отказ на {host}. У нас кто-то новенький?'),
  ],
  controlUp: [
    b('Did you touch {id}? I did not touch {id}.', 'Ты {id} трогал? Я {id} не трогал.'),
    b('The phases are jumping about. Hand me the journal, and the biscuits.', 'Фазы скачут. Дай журнал. И печенье.'),
    b('That is no timetable. Somebody is switching by hand.', 'Это не по расписанию. Кто-то переключает вручную.'),
  ],
  controlHot: [
    b('One more and I am pulling the plug on the whole street.', 'Ещё раз, и я отключаю всю улицу.'),
    b('I am ringing the head of the shift. He is asleep. I am ringing again.', 'Звоню начальнику смены. Спит. Звоню ещё раз.'),
  ],
  controlCalm: [b('Everything is quiet again. Must have been the wind.', 'Снова тихо. Наверное, ветер.'), b('It has stopped. I am not going to touch anything.', 'Перестало. Ничего не трогаю.')],
  controlSeen: [b('There, on {id}! Orange! Stop, rewind, print it.', 'Вон, на {id}! Оранжевая! Стоп, отмотай, печатай.'), b('{id}: I know that car. My aunt got a toaster out of it.', '{id}: знаю я эту машину. Тётя из неё тостер купила.')],
  controlTape: [b('{id} is a quiet corner today. The same woman with the same bag. And again.', 'На {id} сегодня тихо. Опять та же женщина с той же сумкой. И опять.')],
  controlNoticed: [b('That is enough. All lights back to automatic. Who was it?', 'Хватит. Все светофоры на автомат. Кто это был?')],

  driverGo: [b('Moving.', 'Поехали.'), b('Out of the gate. Passenger is strapped in, so am I.', 'Выехал. Пассажир пристёгнут, я тоже.'), b('Clock is running. Which light is first? I see it.', 'Время пошло. Какой там первый? Вижу.')],
  driverLoaded: [b('Everybody is in. Doors shut. Now it is my turn.', 'Все сели, двери закрыты. Теперь моя очередь.'), b('Loaded. They are still asking each other what happened.', 'Погрузились. Они там ещё спрашивают друг друга, что это было.')],
  crewReady: [b('I see them at {gate}. We are standing where we agreed.', 'Вижу их у {gate}. Мы стоим, где договорились.'), b('They are in town, {gate}. Bring them round to us.', 'Въехали, {gate}. Веди их к нам.')],
  crewTurn: [b('They have changed their mind about the road. Good.', 'Передумали насчёт дороги. Хорошо.'), b('New way for them. Is it ours?', 'У них новая дорога. Наша?')],
  crewTaken: [b('Standing. Engine off, good evening, nobody runs. Five seconds.', 'Стоят. Мотор глушим, добрый вечер, никто не бежит. Пять секунд.'), b('We have them. Very polite people. One moment.', 'Остановили. Очень вежливые люди. Минутку.')],
  driverHit: [b('The safe has found a friend on the corner.', 'Сейф на повороте нашёл себе друга.'), b('One patrol fewer. I did not even touch the wheel.', 'Минус патруль. Я даже руль не трогал.'), b('That was a thirty-year-old safe. It was made to last.', 'Сейфу тридцать лет. Раньше делали на совесть.')],
  driverFlew: [b('We are flying! Nobody look down!', 'Летим! Вниз не смотреть!'), b('All four wheels are back. I have counted.', 'Все четыре колеса на месте, я пересчитал.'), b('Again! No, wait, let me breathe.', 'Ещё раз! Нет, погоди, дай отдышаться.')],
  driverLorry: [b('The lorry has left the town. Without us.', 'Фура ушла из города. Без нас.')],
  driverAboard: [b('I am in. It is dark here and smells of carpets.', 'Я внутри. Темно и пахнет коврами.')],
  crewMissed: [b('They have gone past. I waved.', 'Проехали мимо. Я помахал.'), b('Nobody came. We have eaten the sandwiches.', 'Никто не приехал. Бутерброды мы съели.')],
  policeBeat: [b('Patrol 12, just driving round. The light at {id} changed rather early, or is it me?', '12-й, просто катаюсь. Светофор на {id} рановато переключился, или мне кажется?'), b('Patrol 21. {id}. Odd.', '21-й. {id}. Странно.')],
  driverStop: [b('I am standing. Rule three. Back to the start, we do it again.', 'Стою. Правило три. Возвращаюсь, едем заново.'), b('Red. Somebody has looked into the car. Once more from the start.', 'Красный. В машину заглянули. Ещё раз с начала.')],
  driverStopPlain: [b('Standing at red. I am looking straight ahead.', 'Стою на красном. Смотрю прямо.')],
  driverCaught: [b('They have me. They have nothing on me. Again?', 'Взяли. Предъявить нечего. Ещё раз?'), b('Stopped. I was polite, they were polite. We try another way.', 'Остановили. Я был вежлив, они тоже. Попробуем иначе.')],
  driverSeen: [b('The camera has my good side. That was not the plan.', 'Камера сняла меня с хорошей стороны. В плане этого не было.')],
  driverLate: [b('Too late, they have closed. We have to leave quicker.', 'Не успели, закрыто. Надо быстрее.')],
  driverWay: [b('Round the corner instead. Understood.', 'В объезд. Понял.'), b('Not through there. Good, I did not like that street.', 'Там не едем. Хорошо, мне та улица не нравилась.')],
  driverInside: [b('Inside. Engine off. The passenger is holding their breath.', 'Внутри. Мотор заглушил. Пассажир не дышит.')],
  driverCrash: [b('I heard that from here. Nobody hurt?', 'Даже здесь слышно. Все целы?'), b('Both had green. Poor things. I am using the time.', 'У обоих был зелёный. Бедняги. Пользуюсь паузой.')],
  driverCrashed: [b('That was us. Next time give me green on one side only.', 'Это были мы. В следующий раз зелёный только мне.')],
  driverTaxi: [b('There is my double. He keeps his car cleaner than I do.', 'Вот и мой двойник. Машина у него чище.')],
  policeCrash: [b('{car}: accident at {id}, two cars, both had green. Both! I am going there.', '{car}: авария на {id}, две машины, и обе на зелёный. Обе! Еду туда.'), b('Base: accident at {id}. Nearest cars, leave the orange one and go.', 'База: авария на {id}. Ближайшие, бросайте оранжевую и туда.')],
  policeTaxi: [b('{car}: got him! Orange car, one driver, one meter … it is a taxi.', '{car}: взял! Оранжевая машина, водитель, счётчик … это такси.'), b('{car}: his papers are in order. He offers me a discount.', '{car}: документы в порядке. Предлагает мне скидку.')],
  controlBump: [b('Accident near {id}, nobody to blame but the drivers. Tow truck is on its way.', 'Авария возле {id}, светофор ни при чём. Эвакуатор выехал.')],
  controlClash: [b('{id} shows green on all sides. That cannot be. Look again.', 'На {id} зелёный со всех сторон. Так не бывает. Посмотри ещё раз.')],
} as const satisfies Record<string, readonly Text[]>;

type Topic = string;

/** Seconds between two lines, and between two that nobody has asked for. */
const GAP = 2.6;
const CHAT = 15;
/** Seconds one letter takes to read, and how long the longest line may keep the others waiting. */
const LETTER = 0.035;
const LONGEST = 4.6;

/** Enough of a line to know it again: a browser has to keep a thousand of them. */
function short(line: string): string {
  let n = 7;
  for (let i = 0; i < line.length; i++) n = (Math.imul(n, 31) + line.charCodeAt(i)) | 0;
  return (n >>> 0).toString(36);
}

/** Somebody who says who they are is shown by that name. */
function spoken(channel: Channel, { en, ru }: Text): Line {
  const [a, b] = [NAMED.exec(en), NAMED.exec(ru)];
  if (!a || !b || channel === 'police') return { channel, text: { en, ru } };
  return { channel, name: { en: a[1], ru: b[1] }, text: { en: en.slice(a[0].length), ru: ru.slice(b[0].length) } };
}
const NAMED = /^(\p{Lu}[\p{L}’.-]*(?: [\p{L}’.«»-]+){0,2}): /u;

export class Radio {
  /** Everything heard in this mission, the latest last. */
  readonly log: Line[] = [];
  private queue: { talk: Line[]; since: number }[] = [];
  /** What is left of a talk between two people. */
  private talk: Line[] = [];
  private gap = GAP;
  private used = new Map<string, number[]>();
  private clock = 0;
  private spoke = -GAP;
  private chatted = 0;
  private chats: Line[] = [];
  private was: Record<string, unknown> = {};
  private near = new Set<Car>();
  private red = new Map<Car, number>();
  private number = new Map<Car, string>();
  private refusals = 0;
  /** Broken-down cars somebody has already told about, and when the last report went out. */
  private seen = new WeakSet<Car>();
  private bumped = -9;
  private broke = -99;
  private noticed = -99;
  /** When somebody in the street last said something about the orange car or about a red light. */
  private gossiped = 0;
  private waited = 0;
  private home = 0;
  private idle = 0;

  constructor(
    private game: Game,
    private story: Story | null,
    chapter: Chapter | null,
    /** What has happened in this town before. */
    past: Text[],
    private onLine: (line: Line) => void,
    private random: () => number = Math.random,
    /** Everything the street and the control room can say. It comes a little later than the map. */
    private pack: Pack | null = null,
    /** Lines that have been heard already, in this mission or another. */
    private old: Set<string> = new Set(),
  ) {
    const talk = [...past.slice(-6), ...(chapter?.idle ?? [])];
    // What the player has done comes up more often than the washing.
    this.chats = this.shuffle(talk).map((text) => ({ channel: 'town', text }));
    this.chatted = 6 - CHAT;
  }

  bring(pack: Pack) {
    this.pack = pack;
  }

  private shuffle<T>(list: T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** One of the lines on a topic, none twice before all have been heard. */
  private say(topic: Topic, words: Record<string, string> = {}) {
    const base: readonly Text[] = (SAYS as Record<string, readonly Text[]>)[topic] ?? [];
    const more = this.pack?.[topic] ?? [];
    const own = topic === 'policeIn' || topic === 'policeSee' || topic === 'policeRed';
    const car = Math.max(0, CARS.indexOf(words.car) < 3 ? CARS.indexOf(words.car) : 2);
    const list: readonly (readonly Text[])[] = own
      ? [...[[0, 1], [2, 4], [3, 5]][car].map((i) => [base[i]]), ...(this.pack?.[topic + CARS[car]] ?? [])]
      : [...base.map((x) => [x]), ...more];
    if (!list.length) return;
    const key = own ? topic + words.car : topic;
    let left = this.used.get(key) ?? [];
    // The patrols have said it all: from here on they only drive. A new run starts a new talk.
    // And the street does not tell the same story twice in one evening.
    if ((own || topic.startsWith('town')) && this.used.has(key) && !left.length) return;
    left = left.filter((i) => i < list.length);
    if (!left.length) left = this.fresh(list);
    const talk = list[left.pop()!];
    this.used.set(key, left);
    this.old.add(short(talk[0].en));
    const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => words[k] ?? '');
    const channel = (/^(police|control|driver|crew)/.exec(topic)?.[0] ?? 'town') as Channel;
    this.push(...talk.map(({ en, ru }) => spoken(channel, { en: fill(en), ru: fill(ru) })));
  }

  /** In no order, but what has not been heard yet comes first, and so at the end of the list. */
  private fresh(list: readonly (readonly Text[])[]): number[] {
    const known = (i: number) => Number(this.old.has(short(list[i][0].en)));
    const order = this.shuffle(list.map((_, i) => i)).sort((a, b) => known(b) - known(a));
    // All of it is old: it may begin from the start.
    if (order.every(known)) for (const x of list) this.old.delete(short(x[0].en));
    return order;
  }

  private push(...talk: Line[]) {
    // Old news is no news.
    this.queue = [...this.queue.filter((l) => this.clock - l.since < 8), { talk, since: this.clock }].slice(-3);
  }

  refused(host: string) {
    if (this.refusals++ % 3 === 0) this.say('controlDoor', { host });
  }

  rerouted() {
    this.say('driverWay');
  }

  /** Has this changed since the last look? */
  private turned(key: string, value: unknown): boolean {
    const before = this.was[key];
    this.was[key] = value;
    return before !== undefined && before !== value;
  }

  update(dt: number) {
    this.clock += dt;
    const { world, mission } = this.game;
    if (!mission.case) {
      this.watchRun();
      this.watchPatrols(dt);
      this.watchGear();
      if (mission.ambush) this.watchPrey();
      this.watchBeat();
      this.watchStreet();
      if (!mission.free) {
        this.watchHeat();
        this.watchWatchers();
      }
    }
    if (this.clock - this.spoke < this.gap) return;
    if (!this.talk.length) this.talk = this.queue.shift()?.talk ?? [];
    const next = this.talk.shift();
    if (next) return this.air(next);
    if (world.running || this.clock - this.spoke < 7 || this.clock - this.chatted < CHAT) return;
    this.chatted = this.clock;
    // What the player has done, then what people say on any day, in turn.
    if (this.chats.length && this.idle++ % 3 === 0) {
      const line = this.chats.shift()!;
      // Once is enough, as long as there is something else to say.
      if (!this.pack) this.chats.push(line);
      this.air(line);
    } else this.say(this.small());
  }

  /** What they talk about when nothing happens: mostly their own town. */
  private small(): Topic {
    const { site, mission } = this.game;
    const { light } = site.look;
    const all: Topic[] = [mission.case ? 'watch' : site.id, mission.case ? 'watch' : site.id, 'any', 'any', light, 'townBus', 'townTaxi'];
    const topic = all[Math.floor(this.random() * all.length)];
    return this.pack?.[topic]?.some(([x]) => !this.old.has(short(x.en))) ? topic : 'any';
  }

  private air({ channel, text, name }: Line) {
    this.spoke = this.clock;
    this.gap = Math.max(GAP, Math.min(LONGEST, text.ru.length * LETTER));
    const line: Line = { channel, text, ...(name && { name }) };
    this.log.push(line);
    if (this.log.length > 60) this.log.shift();
    this.onLine(line);
  }

  private watchRun() {
    const { world, mission } = this.game;
    const { run } = world;
    if (!this.turned('state', run.state)) return;
    const chase = !!world.chase;
    if (run.state === 'countdown') {
      this.queue = [];
      this.talk = [];
      this.gossiped = this.clock;
      for (const key of [...this.used.keys()]) if (/^police(In|See|Red)/.test(key)) this.used.delete(key);
      this.near.clear();
      this.red.clear();
      this.number.clear();
      this.was.count = 0;
      this.was.switched = 0;
    } else if (run.state === 'luring') this.say('crewReady', { gate: mission.ambush!.from });
    else if (run.state === 'missed') this.say(world.gear.stunt ? 'driverLorry' : 'crewMissed');
    else if (run.state === 'driving') {
      this.say(mission.ambush ? 'driverLoaded' : 'driverGo');
      if (chase) this.say('policeCall', { at: this.game.route[1] });
    } else if (run.state === 'arrived') {
      this.queue = [];
      if (world.loaded) this.say('driverAboard');
      if (this.story) this.push({ channel: 'driver', text: this.story.home, name: cast[this.story.who].name });
      if (chase) this.say('policeLost', { car: CARS[0] });
      this.home = this.clock + 9;
    } else if (run.state === 'stopped') {
      this.say(mission.free ? 'driverStopPlain' : 'driverStop');
      if (run.at.startsWith('M-')) this.say('townStop', { id: run.at });
    }
    else if (run.state === 'caught') {
      this.queue = [];
      this.say('policeWon', { car: CARS[0] });
      this.say('driverCaught');
      this.say('townCaught');
    } else if (run.state === 'seen') {
      this.say('controlSeen', { id: run.at });
      this.say('driverSeen');
    } else if (run.state === 'crashed') this.say('driverCrashed');
    else if (run.state === 'late') this.say('driverLate');
    else if (run.state === 'noticed') this.say('controlNoticed');
    else if (run.state === 'traced') {
      this.queue = [];
      this.say('policeRaid');
      this.say('controlFound');
    }
  }

  private watchPrey() {
    const { prey, preyWay } = this.game.world;
    if (this.turned('prey', prey?.stage) && prey?.stage === 'taken') {
      this.say('crewTaken');
      this.say('townAmbush', { id: prey.lane.to });
    }
    if (prey?.stage !== 'coming' || !prey.cars.length) return void (this.was.ours = undefined);
    // Only a new street counts, the old way gets shorter all the time.
    if (this.turned('ours', preyWay.includes(prey.lane))) {
      this.say('crewTurn');
      this.say('townEscort');
    }
  }

  /** The police car that only drives round has seen a light change. */
  private watchBeat() {
    const { world } = this.game;
    const [note] = world.notes;
    if (!note || !this.turned('light', note.at) || note.what !== 'light' || !world.beatSees(note.id) || this.clock - this.noticed < 20) return;
    this.noticed = this.clock;
    this.say('policeBeat', { id: note.id });
  }

  /** People at their windows, at crossings and in the queue. */
  private watchStreet() {
    const { world, mission } = this.game;
    const { run, car, traffic, signals } = world;
    if (this.home && this.clock > this.home) {
      this.home = 0;
      if (run.state === 'arrived') this.say('townHome');
    }
    if (run.state === 'driving' && car && this.clock - this.gossiped > 13 && !this.queue.length) {
      this.gossiped = this.clock;
      const near = world.ahead.startsWith('M-') ? world.ahead : this.game.route[1];
      this.say(world.danger < 14 ? 'townChase' : 'townOrange', { id: near });
    }
    // A patrol on its round is something to look at, once.
    if (this.turned('beat', !!world.beat) && world.beat && !mission.free) this.say('townBeat', { id: world.beat.lane.to });
    if (this.clock - this.waited < 30 || this.queue.length) return;
    const late = traffic.cars.find((c) => c !== car && !c.inTurn && signals.has(c.lane.to) && (c.body === 'ambulance' ? c.wait > 4 : c.wait > 15));
    if (!late) return;
    this.waited = this.clock + (late.body === 'ambulance' ? 60 : 0);
    this.say(late.body === 'ambulance' ? 'townAmbulance' : 'townQueue', { id: late.lane.to });
  }

  /** What they are up to in the control room, as it can be heard on their own line. */
  private watchWatchers() {
    const { watchers, heat, running } = this.game.world;
    const { look, trace, changing, locked } = watchers;
    if (this.turned('look', look?.id ?? '') && running) {
      if (look) {
        this.say('controlLook', { id: look.id });
        if (this.random() < 0.3) this.say('driverLook', { id: look.id });
        else if (this.random() < 0.3) this.say('townLook', { id: look.id });
      } else if (this.random() < 0.5) this.say('controlLooked');
    }
    if (this.turned('trace', trace !== null) && running) {
      this.say(trace !== null ? 'controlTrace' : 'controlLost');
      this.say(trace !== null ? 'driverTrace' : 'townLost');
    } else if (trace !== null && this.turned('half', trace < 15) && trace < 15) this.say('townTrace');
    if (this.turned('changing', changing !== null) && running) {
      if (changing !== null) this.say('controlKeys');
      else this.say(locked ? 'controlChanged' : 'controlKept');
    }
    if (this.turned('locked', locked) && running) this.say(locked ? 'driverKeys' : 'controlBack');
    if (this.turned('alarm', heat >= 80) && heat >= 80) this.say('townAlarm');
  }

  private watchPatrols(dt: number) {
    const { world } = this.game;
    const { car, patrols } = world;
    if (this.turned('knocked', world.knocked) && world.knocked) this.say('driverHit');
    if (this.turned('jumps', world.jumps) && world.jumps) this.say('driverFlew');
    for (const p of patrols) {
      if (this.number.has(p)) continue;
      const name = CARS[this.number.size % CARS.length];
      this.number.set(p, name);
      if (this.number.size < 4) this.say('policeIn', { car: name, gate: p.lane.from });
    }
    if (!car) return;
    const [x, y] = Traffic.pose(car);
    for (const p of patrols) {
      const name = this.number.get(p)!;
      const [px, py] = Traffic.pose(p);
      const far = dist(px - x, py - y);
      if (far < 8 && !this.near.has(p)) {
        this.near.add(p);
        this.say('policeSee', { car: name, id: world.ahead });
      } else if (far > 20 && this.near.delete(p) && !world.decoy) this.say('policeGone', { car: name });
      const signal = world.signals.get(p.lane.to);
      const waits = p.v < 0.1 && !p.inTurn && signal?.light(p.lane.axis) === 'red';
      const since = waits ? (this.red.get(p) ?? 0) + dt : 0;
      if (since > 2 && since - dt <= 2) this.say('policeRed', { car: name, id: p.lane.to });
      this.red.set(p, since);
    }
  }

  /** The patrol that stands in front of something, if one does. */
  private stuck(): string | null {
    const p = this.game.world.patrols.find((c) => c.v < 0.1 && !c.inTurn && this.game.world.signals.get(c.lane.to)?.light(c.lane.axis) !== 'red');
    return p ? this.number.get(p)! : null;
  }

  private watchGear() {
    const { world } = this.game;
    const { gear, patrols } = world;
    const one = patrols.length ? this.number.get(patrols[patrols.length - 1])! : null;
    for (const br of gear.bridges) if (this.turned(br.id, br.stage) && br.stage === 'up') this.say(one ? 'policeBridge' : 'townBridge', { car: one ?? '', id: br.id });
    if (gear.tram && this.turned('tram', gear.tram.stage) && gear.tram.stage === 'stuck') this.say(one ? 'policeTram' : 'townTram', { car: one ?? '' });
    if (this.turned('truck', world.trucks.some((x) => x.left)) && world.trucks.some((x) => x.left)) this.say(one && this.stuck() ? 'policeTruck' : 'townTruck', { car: one ?? '' });
    if (gear.power && this.turned('power', gear.power.out > 0) && gear.power.out > 0) this.say(one ? 'policeDark' : 'townDark', { car: one ?? '' });
    if (this.turned('decoy', !!world.decoy)) {
      if (world.decoy) this.say('policeDecoy', { id: world.decoy.id });
      this.was.fooled = false;
    }
    if (world.decoy && !this.was.fooled) {
      const n = world.map.nodes.get(world.decoy.id)!;
      const there = patrols.find((p) => dist(Traffic.pose(p)[0] - n.x, Traffic.pose(p)[1] - n.y) < 3);
      if (there) {
        this.was.fooled = true;
        this.say('policeFooled', { car: this.number.get(there)!, id: world.decoy.id });
      }
    }
    for (const car of world.traffic.trouble) {
      if (this.seen.has(car)) continue;
      this.seen.add(car);
      const id = [car.lane.to, car.lane.from].find((x) => !/^[NSEW]\d/.test(x));
      // One report for two cars that have met.
      if (!id || (car.smashed && this.clock - this.bumped < 2)) continue;
      if (car.smashed) {
        this.bumped = this.clock;
        this.say('townBump', { id });
        this.say('controlBump', { id });
      } else if (this.clock - this.broke > 40) {
        this.broke = this.clock;
        this.say('townBroken', { id });
        this.say('controlBroken', { id });
      }
    }
    const { wreck, taxi } = world;
    if (this.turned('wreck', wreck?.stage ?? '') && wreck) {
      if (wreck.stage === 'open') this.say('controlClash', { id: wreck.id });
      else {
        this.say('townCrash', { id: wreck.id });
        if (one) this.say('policeCrash', { car: one, id: wreck.id });
        if (world.car) this.say('driverCrash');
      }
    }
    if (this.turned('taxi', taxi ? (taxi.by ? 'held' : 'goes') : '') && taxi) {
      if (taxi.by) this.say('policeTaxi', { car: this.number.get(taxi.by) ?? CARS[0] });
      else if (!taxi.known && world.car) this.say('driverTaxi');
    }
    for (const s of gear.signs) if (this.turned(s.id, s.left > 0) && s.left > 0) this.say('townSign');
    for (const p of gear.posts) if (this.turned(p.id, p.left > 0)) this.say(p.left > 0 ? 'townPosts' : one ? 'policePosts' : 'townPosts', { car: one ?? '' });
    for (const c of gear.cameras) if (this.turned(c.id, c.left > 0) && c.left > 0) this.say('controlTape', { id: c.id });
    if (this.turned('hidden', !!world.hidden) && world.hidden) this.say('driverInside');
    if (this.turned('lost', world.lost) && world.lost && one) this.say('policeHid', { car: one });
  }

  private watchHeat() {
    const { world, mission } = this.game;
    const line = quietLine(mission);
    const level = world.heat > 70 ? 2 : world.heat > line ? 1 : world.heat < 8 ? 0 : ((this.was.heat as number) ?? 0);
    const before = (this.was.heat as number) ?? 0;
    if (level !== before) {
      const id = [...world.signals].find(([, s]) => s.forced)?.[0];
      if (level === 2) this.say('controlHot');
      else if (level === 1 && before === 0) this.say('controlUp', { id: id ?? 'M-01' });
      else if (level === 0) this.say('controlCalm');
      this.was.heat = level;
    }
    // Three lights in a row are talked about in the street.
    const forced = [...world.signals.values()].filter((s) => s.forced).length;
    const before3 = (this.was.switched as number) ?? 0;
    if (forced >= 3 && before3 === 0 && world.run.state === 'driving' && !world.chase) {
      this.was.switched = 1;
      this.say('townGreen', { id: world.ahead.startsWith('M-') ? world.ahead : this.game.route[1] });
    }
  }
}
