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

  townBridge: [b('They have opened bridge {id}. I am late for work and I am enjoying it.', 'Мост {id} развели. Опаздываю на работу и не жалею.'), b('Bridge {id} is up and no ship far and wide. The children are happy.', 'Мост {id} подняли, а корабля нигде нет. Дети довольны.')],
  townDark: [b('Is it dark at your place too, or only at ours?', 'У вас тоже света нет или только у нас?'), b('The lights have gone. Neighbours, who has candles?', 'Свет погас. Соседи, у кого свечи?')],
  townTruck: [b('The rubbish truck has come! Not our day, but I am carrying everything down.', 'Мусоровоз приехал! День не наш, но я выношу всё.')],
  townTram: [b('The tram has stopped across the junction. We are all getting to know each other.', 'Трамвай встал поперёк перекрёстка. Сидим, знакомимся.')],
  townSign: [b('It says “closed” on the board. I am turning. Everybody is turning.', 'На табло «проезд закрыт». Поворачиваю. Все поворачивают.')],
  townPosts: [b('The posts have gone down by themselves. Uncle, are you leaning on the button?', 'Столбики сами опустились. Дядь, вы на кнопку облокотились?')],
  townGreen: [b('Green again! That is the third one for that orange car.', 'Опять зелёный! Той оранжевой уже третий подряд.'), b('Has anybody else been waiting at red at {id} since breakfast?', 'Кто ещё стоит на красном у {id} с самого завтрака?'), b('The lights at {id} are having a good day.', 'У светофора на {id} сегодня хорошее настроение.')],

  driverGo: [b('Moving.', 'Поехали.'), b('Out of the gate. Passenger is strapped in, so am I.', 'Выехал. Пассажир пристёгнут, я тоже.'), b('Clock is running. Which light is first? I see it.', 'Время пошло. Какой там первый? Вижу.')],
  driverLoaded: [b('Everybody is in. Doors shut. Now it is my turn.', 'Все сели, двери закрыты. Теперь моя очередь.'), b('Loaded. They are still asking each other what happened.', 'Погрузились. Они там ещё спрашивают друг друга, что это было.')],
  crewReady: [b('I see them at {gate}. We are standing where we agreed.', 'Вижу их у {gate}. Мы стоим, где договорились.'), b('They are in town, {gate}. Bring them round to us.', 'Въехали, {gate}. Веди их к нам.')],
  crewTurn: [b('They have changed their mind about the road. Good.', 'Передумали насчёт дороги. Хорошо.'), b('New way for them. Is it ours?', 'У них новая дорога. Наша?')],
  crewTaken: [b('Standing. Engine off, good evening, nobody runs. Five seconds.', 'Стоят. Мотор глушим, добрый вечер, никто не бежит. Пять секунд.'), b('We have them. Very polite people. One moment.', 'Остановили. Очень вежливые люди. Минутку.')],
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
  townCrash: [b('There is a crash at {id}. They are both right, listen to them!', 'На {id} стукнулись. Оба правы, вы только послушайте!'), b('Accident at {id}. There are warm rolls all over the road.', 'Авария на {id}. По всей дороге тёплые булочки.')],
  townBroken: [
    b('My car has died near {id}. Hazard lights on, sorry, everybody, go round.', 'Заглох возле {id}. Стою на аварийке, простите, объезжайте.'),
    b('Van with its bonnet up near {id}, right lane. The rest is squeezing past.', 'Возле {id} фургон с поднятым капотом, правый ряд. Остальные протискиваются слева.'),
    b('Anybody got a jack? Near {id}, I am the one waving.', 'Домкрат у кого-нибудь есть? Возле {id}, я тот, кто машет.'),
  ],
  townBump: [
    b('Two cars have touched near {id}. They are out already, comparing bumpers.', 'Возле {id} притёрлись двое. Уже вышли, сравнивают бамперы.'),
    b('Accident near {id}, one lane is shut. I would take another street.', 'Авария возле {id}, один ряд закрыт. Я бы ехал другой улицей.'),
  ],
  controlBump: [b('Accident near {id}, nobody to blame but the drivers. Tow truck is on its way.', 'Авария возле {id}, светофор ни при чём. Эвакуатор выехал.')],
  controlClash: [b('{id} shows green on all sides. That cannot be. Look again.', 'На {id} зелёный со всех сторон. Так не бывает. Посмотри ещё раз.')],
} as const satisfies Record<string, readonly Text[]>;

type Topic = keyof typeof SAYS;

/** Seconds between two lines, and between two that nobody has asked for. */
const GAP = 2.6;
const CHAT = 24;

export class Radio {
  /** Everything heard in this mission, the latest last. */
  readonly log: Line[] = [];
  private queue: (Line & { since: number })[] = [];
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

  constructor(
    private game: Game,
    private story: Story | null,
    chapter: Chapter | null,
    /** What has happened in this town before. */
    past: Text[],
    private onLine: (line: Line) => void,
    private random: () => number = Math.random,
  ) {
    const talk = [...past.slice(-6), ...(chapter?.idle ?? [])];
    // What the player has done comes up more often than the washing.
    this.chats = this.shuffle(talk).map((text) => ({ channel: 'town', text }));
    this.chatted = 6 - CHAT;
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
    const list: readonly Text[] = SAYS[topic];
    const own = topic === 'policeIn' || topic === 'policeSee' || topic === 'policeRed';
    const voice = own ? [[0, 1], [2, 4], [3, 5]][CARS.indexOf(words.car)] ?? [3, 5] : list.map((_, i) => i);
    const key = own ? topic + words.car : topic;
    let left = this.used.get(key) ?? [];
    // The patrols have said it all: from here on they only drive. A new run starts a new talk.
    if (own && this.used.has(key) && !left.length) return;
    if (!left.length) left = this.shuffle(voice);
    const line = list[left.pop()!];
    this.used.set(key, left);
    const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => words[k] ?? '');
    const channel = /^[a-z]+/.exec(topic)![0] as Channel;
    this.push({ channel, text: { en: fill(line.en), ru: fill(line.ru) } });
  }

  private push(line: Line) {
    // Old news is no news.
    this.queue = [...this.queue.filter((l) => this.clock - l.since < 6), { ...line, since: this.clock }].slice(-3);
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
      if (!mission.free) this.watchHeat();
    }
    const next = this.clock - this.spoke >= GAP ? this.queue.shift() : undefined;
    if (next) return this.air(next);
    if (!world.running && this.clock - this.spoke > 9 && this.clock - this.chatted > CHAT && this.chats.length) {
      this.chatted = this.clock;
      const line = this.chats.shift()!;
      this.chats.push(line);
      this.air(line);
    }
  }

  private air({ channel, text, name }: Line) {
    this.spoke = this.clock;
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
      for (const key of [...this.used.keys()]) if (/^police(In|See|Red)/.test(key)) this.used.delete(key);
      this.near.clear();
      this.red.clear();
      this.number.clear();
      this.was.count = 0;
      this.was.switched = 0;
    } else if (run.state === 'luring') this.say('crewReady', { gate: mission.ambush!.from });
    else if (run.state === 'missed') this.say('crewMissed');
    else if (run.state === 'driving') {
      this.say(mission.ambush ? 'driverLoaded' : 'driverGo');
      if (chase) this.say('policeCall', { at: this.game.route[1] });
    } else if (run.state === 'arrived') {
      this.queue = [];
      if (this.story) this.push({ channel: 'driver', text: this.story.home, name: cast[this.story.who].name });
      if (chase) this.say('policeLost', { car: CARS[0] });
    } else if (run.state === 'stopped') this.say(mission.free ? 'driverStopPlain' : 'driverStop');
    else if (run.state === 'caught') {
      this.queue = [];
      this.say('policeWon', { car: CARS[0] });
      this.say('driverCaught');
    } else if (run.state === 'seen') {
      this.say('controlSeen', { id: run.at });
      this.say('driverSeen');
    } else if (run.state === 'crashed') this.say('driverCrashed');
    else if (run.state === 'late') this.say('driverLate');
    else if (run.state === 'noticed') this.say('controlNoticed');
  }

  private watchPrey() {
    const { prey, preyWay } = this.game.world;
    if (this.turned('prey', prey?.stage) && prey?.stage === 'taken') this.say('crewTaken');
    if (prey?.stage !== 'coming' || !prey.cars.length) return void (this.was.ours = undefined);
    // Only a new street counts, the old way gets shorter all the time.
    if (this.turned('ours', preyWay.includes(prey.lane))) this.say('crewTurn');
  }

  /** The police car that only drives round has seen a light change. */
  private watchBeat() {
    const { world } = this.game;
    const [note] = world.notes;
    if (!note || !this.turned('light', note.at) || note.what !== 'light' || !world.beatSees(note.id) || this.clock - this.noticed < 20) return;
    this.noticed = this.clock;
    this.say('policeBeat', { id: note.id });
  }

  private watchPatrols(dt: number) {
    const { world } = this.game;
    const { car, patrols } = world;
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
