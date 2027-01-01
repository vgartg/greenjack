import { cityOf, gradeOf, missions } from './cities';
import { dayOf, isRecent, today, thisWeek, weekIn } from './daily/days';
import { lamps, type Mark, type Marks } from './marks';
import type { Mission } from './missions/types';
import type { Text } from './ui/i18n';

/** Where on the car or in the garage something goes. One thing in each place. */
export const SLOTS = ['paint', 'stripe', 'roof', 'glow', 'trail', 'wheels', 'horn', 'wall', 'corner', 'floor'] as const;
export type Slot = (typeof SLOTS)[number];

export interface Item {
  id: string;
  slot: Slot;
  price: number;
  name: Text;
  about: Text;
}

const item = (slot: Slot, id: string, price: number, en: [string, string], ru: [string, string]): Item => ({ id, slot, price, name: { en: en[0], ru: ru[0] }, about: { en: en[1], ru: ru[1] } });

/** Nothing in here changes how the car drives. */
export const ITEMS: Item[] = [
  item('paint', 'lemon', 600, ['Lemon', 'The next best thing after orange.'], ['Лимон', 'Ближе всего к оранжевому. Грач согласился сразу.']),
  item('paint', 'mint', 600, ['Mint', 'The colour of the hospital corridor. The doctor was touched.'], ['Мята', 'Цвет больничного коридора. Доктор растрогался.']),
  item('paint', 'cherry', 900, ['Cherry', 'Aunt Vera checked it against her jam.'], ['Вишня', 'Тётя Вера сверила цвет со своим вареньем.']),
  item('paint', 'odd', 1200, ['One door from another car', 'The door is from a scrapyard. It closes better than the old one.'], ['Дверь от другой машины', 'Дверь со свалки. Закрывается лучше родной.']),
  item('paint', 'ivory', 1500, ['Wedding ivory', 'Stella still has some rice in her pockets.'], ['Свадебная', 'У Стеллы до сих пор рис в карманах.']),
  item('paint', 'ink', 2200, ['Night shift', 'Almost black. On the radio they still call it orange.'], ['Ночная смена', 'Почти чёрная. В эфире её всё равно называют оранжевой.']),
  item('paint', 'chrome', 11000, ['Mirror', 'The operators see themselves in it.'], ['Зеркало', 'Операторы видят в ней себя.']),
  item('paint', 'chameleon', 16000, ['Chameleon', 'Changes its colour while it drives. The witnesses argue.'], ['Хамелеон', 'Меняет цвет на ходу. Свидетели спорят.']),
  item('paint', 'gold', 24000, ['Lang’s gold', 'Three layers. Lang asked for the receipt.'], ['Золото Ланга', 'В три слоя. Ланг попросил чек.']),

  item('stripe', 'twin', 500, ['Two stripes', 'Makes any car faster, says Zippo.'], ['Две полосы', 'Жига уверяет, что с ними быстрее.']),
  item('stripe', 'checks', 900, ['Checks', 'Somebody will try to get in and name an address.'], ['Шашечки', 'Кто-нибудь обязательно сядет и назовёт адрес.']),
  item('stripe', 'number', 1200, ['Number 44', 'Like the room in the archive.'], ['Номер 44', 'Как та самая комната в архиве.']),
  item('stripe', 'lights', 1800, ['Three lamps', 'Red, yellow and green along the door.'], ['Три лампы', 'Красная, жёлтая и зелёная вдоль двери.']),
  item('stripe', 'wave', 2600, ['Green wave', 'From the headlamp to the boot.'], ['Зелёная волна', 'От фары до багажника.']),
  item('stripe', 'flames', 3800, ['Flames', 'Boom painted them, from memory.'], ['Языки пламени', 'Рисовал Бабах, по памяти.']),

  item('roof', 'case', 700, ['A suitcase', 'Nobody knows whose. The night porter is looking for one.'], ['Чемодан', 'Чей он, никто не знает. Ночной портье как раз ищет.']),
  item('roof', 'ladder', 900, ['A ladder', 'With greetings from Ladder and his brothers.'], ['Стремянка', 'Привет от Стремянки и его братьев.']),
  item('roof', 'duck', 1100, ['A rubber duck', 'Large. It looks straight ahead.'], ['Резиновая утка', 'Большая. Смотрит строго вперёд.']),
  item('roof', 'melon', 1400, ['A melon', 'From the melon king, strapped down by hand.'], ['Дыня', 'От Дынного короля, привязана лично.']),
  item('roof', 'pizza', 1700, ['“Pizza”', 'Moped’s old sign. Opens any gate.'], ['«Пицца»', 'Старая вывеска Моторчика. С ней открывают любые ворота.']),
  item('roof', 'boat', 5200, ['The boat', 'Skipper has finally sold it.'], ['Лодка', 'Шкипер всё-таки её продал.']),
  item('roof', 'ball', 7000, ['A mirror ball', 'Turns while the car drives. Ace dances.'], ['Зеркальный шар', 'Крутится на ходу. Туз танцует.']),
  item('roof', 'crown', 14000, ['A crown', 'Gilded. Found behind the stage of Stella’s theatre.'], ['Корона', 'Позолоченная. Лежала за сценой в театре Стеллы.']),

  item('glow', 'green', 2400, ['Green light below', 'The street is green before the lights are.'], ['Зелёный свет под днищем', 'Улица зеленеет раньше светофоров.']),
  item('glow', 'blue', 2400, ['Blue light below', 'The patrol took it for one of theirs, once.'], ['Синий свет под днищем', 'Патруль один раз принял за своих.']),
  item('glow', 'pink', 2400, ['Pink light below', 'The star asked for it in her contract.'], ['Розовый свет под днищем', 'Певица внесла его в свой договор.']),
  item('glow', 'cycle', 8000, ['Traffic light below', 'Red, yellow, green, in the right order.'], ['Светофор под днищем', 'Красный, жёлтый, зелёный, строго по порядку.']),

  item('trail', 'smoke', 1500, ['Smoke', 'A little oil where no oil should be.'], ['Дымок', 'Немного масла там, где ему не место.']),
  item('trail', 'petals', 2200, ['Petals', 'The widow paid for the first bag.'], ['Лепестки', 'Первый мешок оплатила Вдова.']),
  item('trail', 'bubbles', 2600, ['Soap bubbles', 'Zoya gave the soap.'], ['Мыльные пузыри', 'Мыло дала Зоя.']),
  item('trail', 'sparks', 4200, ['Sparks', 'Something hangs low on purpose.'], ['Искры', 'Что-то нарочно подвешено пониже.']),
  item('trail', 'bills', 18000, ['Banknotes', 'The bag has a hole. Nobody mends it.'], ['Купюры', 'В мешке дырка. Зашивать никто не стал.']),

  item('wheels', 'white', 900, ['White walls', 'Lev washes them with a toothbrush.'], ['Белые бока', 'Лев моет их зубной щёткой.']),
  item('wheels', 'spokes', 1600, ['Spokes', 'They ring at forty.'], ['Спицы', 'На сорока начинают звенеть.']),
  item('wheels', 'records', 3000, ['Gramophone records', 'The left one plays a tango.'], ['Пластинки', 'Левая играет танго.']),
  item('wheels', 'cart', 3400, ['Cart wheels', 'Oak. Digger found them under a cellar.'], ['От телеги', 'Дубовые. Лопата откопала под подвалом.']),
  item('wheels', 'gold', 9500, ['Golden rims', 'Pick carried them out one by one.'], ['Золотые диски', 'Кирка выносил их по одному.']),

  item('horn', 'double', 300, ['Beep-beep', 'Polite, and heard two streets away.'], ['Бип-бип', 'Вежливо, и слышно за две улицы.']),
  item('horn', 'duck', 700, ['Quack', 'Goes with the duck, and without it.'], ['Кряк', 'Подходит к утке. И без утки тоже.']),
  item('horn', 'tram', 1000, ['Tram bell', 'Everybody steps aside by habit.'], ['Звонок трамвая', 'Все отходят по привычке.']),
  item('horn', 'ship', 1600, ['Ship’s horn', 'Captain Brandt salutes.'], ['Пароходный гудок', 'Капитан Брандт отдаёт честь.']),
  item('horn', 'fanfare', 3600, ['Fanfare', 'Six notes. The whole quarter knows who has come.'], ['Фанфары', 'Шесть нот. Весь квартал знает, кто приехал.']),

  item('wall', 'map', 800, ['A map with pins', 'Every pin is a junction that has been green.'], ['Карта с булавками', 'Каждая булавка — перекрёсток, где горел зелёный.']),
  item('wall', 'guitar', 1300, ['A guitar', 'Two strings. Ferenc says that is enough.'], ['Гитара', 'Две струны. Дед Ференц говорит, хватает.']),
  item('wall', 'landscape', 2800, ['A small landscape', 'Palette swears it is a copy. Vernissage keeps coming to look.'], ['Маленький пейзаж', 'Палитра клянётся, что копия. Вернисаж всё ходит смотреть.']),
  item('wall', 'sign', 5600, ['Neon “OPEN”', 'The garage is closed. The sign looks good.'], ['Неон «OPEN»', 'Гараж закрыт. Просто вывеска красивая.']),

  item('corner', 'cactus', 400, ['A cactus', 'Needs water twice a year. Lev has a calendar for it.'], ['Кактус', 'Поливать два раза в год. У Льва для этого календарь.']),
  item('corner', 'samovar', 1500, ['A samovar', 'Aunt Vera lent it, for ever.'], ['Самовар', 'Тётя Вера одолжила. Навсегда.']),
  item('corner', 'jukebox', 6400, ['A jukebox', 'Takes only coins with a hole.'], ['Музыкальный автомат', 'Берёт только монеты с дыркой.']),
  item('corner', 'bandit', 12000, ['A one-armed bandit', 'The croupier says goodbye to it every time.'], ['Однорукий бандит', 'Крупье каждый раз с ним прощается.']),

  item('floor', 'rug', 900, ['A carpet', 'From Mrs Pile. It hovers a little, if nobody is looking.'], ['Ковёр', 'От мадам Ворс. Немного парит, когда никто не смотрит.']),
  item('floor', 'cat', 2000, ['A cat', 'Came by itself. The money is for the fish.'], ['Кот', 'Пришёл сам. Деньги ушли на рыбу.']),
  item('floor', 'safe', 7500, ['An empty safe', 'Gray opens it in the evenings to relax.'], ['Пустой сейф', 'Сергей Ильич вскрывает его по вечерам, чтобы отдохнуть.']),
];

const byId = new Map(ITEMS.map((x) => [x.id + ':' + x.slot, x]));
/** Two things may have one name in two places, so the slot belongs to the key. */
export const keyOf = (x: Item) => `${x.slot}:${x.id}`;
export const itemOf = (key: string): Item | undefined => {
  const [slot, id] = key.split(':');
  return byId.get(`${id}:${slot}`);
};

export type Wear = Partial<Record<Slot, string>>;

/** What a player has bought, what is on the car, and which shifts and weeks have been paid. The balance is worked out from this and from the lamps. */
export interface Garage {
  owned: string[];
  wear: Wear;
  /** When something was last put on or taken off, in seconds: of two devices the later one is right. */
  at: number;
  days: number[];
  weeks: number[];
}

export const emptyGarage = (): Garage => ({ owned: [], wear: {}, at: 0, days: [], weeks: [] });

const whole = (raw: unknown, from: number, to: number): number[] => (Array.isArray(raw) ? [...new Set(raw.filter((n): n is number => Number.isInteger(n) && n >= from && n <= to))].sort((a, b) => a - b).slice(-3000) : []);
/** The first shift there has ever been was later than this. */
const FIRST_DAY = 20800;

/** Reads what is stored or has arrived, where anything may stand. */
export function cleanGarage(raw: unknown): Garage {
  const g = emptyGarage();
  if (!raw || typeof raw !== 'object') return g;
  const r = raw as Record<string, unknown>;
  if (Array.isArray(r.owned)) g.owned = [...new Set(r.owned.filter((x): x is string => typeof x === 'string' && !!itemOf(x)))].sort();
  if (r.wear && typeof r.wear === 'object') {
    for (const slot of SLOTS) {
      const id = (r.wear as Record<string, unknown>)[slot];
      if (typeof id === 'string' && g.owned.includes(`${slot}:${id}`)) g.wear[slot] = id;
    }
  }
  if (typeof r.at === 'number' && Number.isFinite(r.at)) g.at = Math.max(0, Math.min(Math.floor(r.at), Math.floor(Date.now() / 1000) + 86400));
  g.days = whole(r.days, FIRST_DAY, today() + 1);
  g.weeks = whole(r.weeks, Math.floor(FIRST_DAY / 7) - 1, thisWeek() + 1);
  return g;
}

/** Two devices: nothing bought and nothing earned is lost. */
export function joinGarages(a: Garage, b: Garage): Garage {
  const both = <T>(x: T[], y: T[]) => [...new Set([...x, ...y])].sort((p, q) => (p < q ? -1 : p > q ? 1 : 0));
  return { owned: both(a.owned, b.owned), wear: { ...(b.at > a.at ? b : a).wear }, at: Math.max(a.at, b.at), days: both(a.days, b.days), weeks: both(a.weeks, b.weeks) };
}

/** What a passenger pays, by how hard the town is. On the other side the firms pay by the level of the case. */
const FARES = [400, 700, 1100, 1600];
const FEES = [0, 500, 900, 1400, 2000];
export const BIG_PAY = 8000;
/** From the first town to the last, with one lamp and with three. */
export const FARE_RANGE = [FARES[0], FARES[3] * 2];
export const SHIFT_PAY = 400;
export const WEEK_PAY = 2000;

export const fareOf = (m: Mission): number => (m.big ? BIG_PAY : m.case ? FEES[m.case.level] : FARES[gradeOf(cityOf(m))]);

/** The whole fare for the first lamp and half of it for each of the others. */
export function payOf(m: Mission, mark: Mark): number {
  const [driven, second, alone] = lamps(mark, m);
  return driven ? fareOf(m) * (1 + (second ? 0.5 : 0) + (alone ? 0.5 : 0)) : 0;
}

export const earned = (marks: Marks, g: Garage): number =>
  missions.reduce((n, m) => n + (Object.hasOwn(marks, m.id) ? payOf(m, marks[m.id]) : 0), 0) + g.days.length * SHIFT_PAY + g.weeks.length * WEEK_PAY;

export const spent = (g: Garage): number => g.owned.reduce((n, key) => n + (itemOf(key)?.price ?? 0), 0);

/** Bought on two devices at once it may cost more than there was: then it is nothing, and never less. */
export const balance = (marks: Marks, g: Garage): number => Math.max(0, earned(marks, g) - spent(g));

/** Shifts and weeks that are over in the marks and not yet paid. */
export function paid(marks: Marks, g: Garage): Garage {
  const days = [...g.days];
  const weeks = [...g.weeks];
  for (const [id, mark] of Object.entries(marks)) {
    if (!mark.solved || !isRecent(id)) continue;
    const [day, week] = [dayOf(id), weekIn(id)];
    if (day !== null && !days.includes(day)) days.push(day);
    if (week !== null && !weeks.includes(week)) weeks.push(week);
  }
  return days.length === g.days.length && weeks.length === g.weeks.length ? g : { ...g, days: days.sort((a, b) => a - b), weeks: weeks.sort((a, b) => a - b) };
}

/** The same on every screen: $12,400. */
export const dollars = (n: number) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',')}`;

/** Everything a player can earn without the shifts, for the tests and the prices. */
export const mostOf = () => missions.reduce((n, m) => n + fareOf(m) * 2, 0);
