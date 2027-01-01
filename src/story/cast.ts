import type { Text } from '../ui/i18n';

/** A few words about a person, enough to draw them. */
export interface Look {
  back: string;
  skin: 'pale' | 'warm' | 'tan' | 'brown' | 'dark';
  head: 'oval' | 'long' | 'round' | 'square' | 'thin' | 'heavy';
  hair: 'bald' | 'short' | 'part' | 'slick' | 'sides' | 'tuft' | 'curls' | 'long' | 'waves' | 'bob' | 'afro' | 'bun' | 'tail' | 'braids';
  hairColor?: string;
  eyes: 'plain' | 'wide' | 'tired' | 'closed' | 'wink' | 'lashes';
  /** Inner ends down (above 0) or up. */
  brow?: number;
  nose: 'small' | 'straight' | 'big' | 'round';
  mouth: 'flat' | 'smile' | 'smirk' | 'down' | 'open' | 'lips' | 'grin';
  beard?: 'full' | 'stubble' | 'goatee' | 'moustache' | 'curled' | 'walrus';
  glasses?: 'round' | 'square' | 'dark' | 'monocle' | 'cat';
  hat?: 'cap' | 'flat' | 'fedora' | 'top' | 'beanie' | 'scarf' | 'chef' | 'hard' | 'captain' | 'police' | 'ushanka' | 'beret' | 'straw' | 'turban' | 'veil' | 'phones' | 'goggle';
  hatColor?: string;
  wear: 'coat' | 'suit' | 'bow' | 'roll' | 'stripes' | 'hood' | 'fur' | 'dress' | 'apron' | 'uniform' | 'scarf' | 'vest' | 'robe';
  cloth: string;
  trim?: string;
  mark?: 'scar' | 'mole' | 'freckles' | 'blush' | 'flour';
  ring?: string;
  mask?: 'fox' | 'helmet' | 'ski' | 'theatre' | 'welder' | 'robot' | 'goggles' | 'bag';
}

/** Somebody who has been in the orange car. */
export interface Person {
  name: Text;
  role: Text;
  look: Look;
}

const who = (name: [string, string], role: [string, string], look: Look): Person => ({ name: { en: name[0], ru: name[1] }, role: { en: role[0], ru: role[1] }, look });

const [SAND, MOSS, SKY, BRICK, NIGHT, PLUM, TEAL, OCHRE, STONE, ROSE] = ['#d9c7a0', '#9fb08a', '#9dbcc4', '#c07a5c', '#4a5f6b', '#8b6f86', '#6d9a90', '#d0a24a', '#b4b9ae', '#d3a096'];
const [GREY, WHITE, BLACK, BROWN, RED, BLOND] = ['#8f948f', '#dcdcd2', '#22211f', '#5a3b28', '#a8502c', '#d2a552'];

/** The one client whose face nobody gets to see. Another mask in every town. */
const client = (mask: NonNullable<Look['mask']>, back: string, wear: Look['wear'], cloth: string, trim?: string): Person =>
  who(['The Client', 'Заказчик'], ['pays, and does not introduce themselves', 'платит и не представляется'], { back, skin: 'pale', head: 'oval', hair: 'bald', eyes: 'plain', nose: 'small', mouth: 'flat', wear, cloth, trim, mask });

const ROZA: Look = { back: PLUM, skin: 'pale', head: 'round', hair: 'bun', hairColor: GREY, eyes: 'plain', brow: 1, nose: 'straight', mouth: 'lips', glasses: 'cat', wear: 'dress', cloth: '#4a2f45', ring: '#f2b632' };

export const cast = {
  // The crew
  rook: who(['Rook', 'Грач'], ['driver', 'водитель'], { back: OCHRE, skin: 'warm', head: 'long', hair: 'slick', hairColor: BLACK, eyes: 'plain', brow: 1.5, nose: 'big', mouth: 'flat', beard: 'stubble', wear: 'suit', cloth: '#262d33', trim: '#15191c' }),
  lev: who(['Lev', 'Лев'], ['second driver, signals at every turn', 'второй водитель, всегда включает поворотник'], { back: SKY, skin: 'pale', head: 'round', hair: 'short', hairColor: BROWN, eyes: 'wide', brow: -1.5, nose: 'round', mouth: 'smile', hat: 'flat', hatColor: '#7d8480', wear: 'scarf', cloth: '#4d6b57', trim: '#e2a33c' }),
  gray: who(['Sergey Ilyich', 'Сергей Ильич'], ['safecracker', 'медвежатник'], { back: TEAL, skin: 'pale', head: 'thin', hair: 'sides', hairColor: WHITE, eyes: 'tired', nose: 'big', mouth: 'smirk', beard: 'moustache', glasses: 'monocle', wear: 'vest', cloth: '#5b4636' }),
  roza: who(['Roza Markovna', 'Роза Марковна'], ['bookkeeper', 'бухгалтер'], ROZA),
  vera: who(['Aunt Vera', 'Тётя Вера'], ['landlady, asks nothing', 'хозяйка, вопросов не задаёт'], { back: ROSE, skin: 'pale', head: 'round', hair: 'bun', hairColor: WHITE, eyes: 'closed', brow: -1, nose: 'round', mouth: 'smile', mark: 'blush', hat: 'scarf', hatColor: '#a8413a', wear: 'apron', cloth: '#5e7d8c' }),
  stella: who(['Stella', 'Стелла'], ['actress without a theatre', 'актриса без театра'], { back: BRICK, skin: 'tan', head: 'oval', hair: 'waves', hairColor: BLACK, eyes: 'lashes', brow: -1, nose: 'small', mouth: 'lips', mark: 'mole', hat: 'veil', hatColor: '#fbfaf2', wear: 'dress', cloth: '#f1ede0', trim: '#ffffff', ring: '#f2b632' }),
  client: who(['Roza Markovna', 'Роза Марковна'], ['the Client', 'Заказчик'], { ...ROZA, back: '#c98a3c', eyes: 'wink', mouth: 'smirk', wear: 'coat', cloth: '#2f3a38' }),

  // The Client, until then
  fox: client('fox', NIGHT, 'coat', '#3b3f4a'),
  helmet: client('helmet', STONE, 'roll', '#2c2f33'),
  skier: client('ski', SKY, 'scarf', '#a33b2c', '#f1f2e6'),
  theatre: client('theatre', '#6e2f33', 'bow', '#1f2226', '#f1f2e6'),
  welder: client('welder', OCHRE, 'vest', '#6d4a2c'),
  robot: client('robot', TEAL, 'hood', '#4a5f8c'),
  goggles: client('goggles', '#d99a55', 'robe', '#8c6a45'),

  // Veresk
  fima: who(['Fima', 'Фима'], ['buys what has fallen off a lorry', 'скупает то, что упало с грузовика'], { back: MOSS, skin: 'warm', head: 'heavy', hair: 'bald', eyes: 'wide', brow: -2, nose: 'big', mouth: 'grin', wear: 'fur', cloth: '#a33b2c', hairColor: BLACK }),
  zippo: who(['Zippo', 'Жига'], ['opens other people’s cars', 'вскрывает чужие машины'], { back: BRICK, skin: 'pale', head: 'thin', hair: 'tuft', hairColor: RED, eyes: 'wide', brow: -1, nose: 'small', mouth: 'smirk', mark: 'freckles', wear: 'hood', cloth: '#3f6a78' }),
  litera: who(['Mrs Serif', 'Литера'], ['prints genuine documents', 'печатает подлинные документы'], { back: STONE, skin: 'brown', head: 'long', hair: 'bun', hairColor: '#2c2420', eyes: 'tired', nose: 'straight', mouth: 'flat', glasses: 'round', wear: 'apron', cloth: '#26384a' }),
  hugo: who(['Hugo', 'Гуго'], ['worked there until lunch', 'до обеда там работал'], { back: SAND, skin: 'pale', head: 'oval', hair: 'part', hairColor: BROWN, eyes: 'wide', brow: -2, nose: 'straight', mouth: 'down', glasses: 'square', wear: 'suit', cloth: '#6e7a6a', trim: '#c98a2c' }),
  ace: who(['Ace', 'Туз'], ['card player', 'картёжник'], { back: '#3f6b52', skin: 'tan', head: 'square', hair: 'slick', hairColor: BLACK, eyes: 'wink', brow: 1, nose: 'straight', mouth: 'smirk', beard: 'curled', wear: 'bow', cloth: '#5a1f26', trim: '#b23a35' }),
  ferenc: who(['Uncle Ferenc', 'Дед Ференц'], ['pickpocket, retired', 'карманник на пенсии'], { back: SKY, skin: 'pale', head: 'thin', hair: 'sides', hairColor: WHITE, eyes: 'plain', brow: -2, nose: 'big', mouth: 'grin', hat: 'beret', hatColor: '#39405a', wear: 'vest', cloth: '#8c5a3a' }),
  flash: who(['Flash', 'Вспышка'], ['photographs people where they are not', 'снимает тех, кого там не было'], { back: PLUM, skin: 'dark', head: 'oval', hair: 'afro', hairColor: BLACK, eyes: 'plain', brow: 1, nose: 'small', mouth: 'smirk', wear: 'roll', cloth: '#d08a34', ring: '#dcdcd2' }),
  porter: who(['Night porter', 'Ночной портье'], ['has looked after a suitcase for eleven years', 'одиннадцать лет стережёт чемодан'], { back: NIGHT, skin: 'pale', head: 'long', hair: 'part', hairColor: GREY, eyes: 'tired', brow: -1, nose: 'straight', mouth: 'down', beard: 'moustache', wear: 'uniform', cloth: '#6e2a2e' }),

  // Solonets
  widow: who(['The widow', 'Вдова'], ['five times, always by the sea', 'пять раз, и всегда у моря'], { back: ROSE, skin: 'pale', head: 'oval', hair: 'bob', hairColor: BLACK, eyes: 'lashes', nose: 'small', mouth: 'lips', mark: 'mole', hat: 'fedora', hatColor: '#26262b', wear: 'fur', cloth: '#1f1f24', trim: '#3a3a42' }),
  ink: who(['Ink', 'Клякса'], ['works for two firms at once', 'работает на две фирмы сразу'], { back: TEAL, skin: 'warm', head: 'oval', hair: 'tail', hairColor: '#31261f', eyes: 'plain', brow: 1.5, nose: 'straight', mouth: 'flat', glasses: 'square', wear: 'coat', cloth: '#3a4f5c' }),
  saffron: who(['Saffron', 'Шафран'], ['brings spices past the customs', 'возит пряности мимо таможни'], { back: '#b5552f', skin: 'brown', head: 'long', hair: 'short', hairColor: BLACK, eyes: 'plain', brow: 1, nose: 'big', mouth: 'smile', beard: 'full', hat: 'turban', hatColor: '#e0a03c', wear: 'robe', cloth: '#7d2f2a', trim: '#e0a03c' }),
  star: who(['A very famous singer', 'Очень известная певица'], ['would like a melon', 'хочет дыню'], { back: '#d98aa0', skin: 'tan', head: 'oval', hair: 'waves', hairColor: BLOND, eyes: 'plain', nose: 'small', mouth: 'lips', glasses: 'dark', wear: 'fur', cloth: '#f1f2e6', trim: '#f6f3ea', ring: '#f2b632' }),
  cook: who(['Cook', 'Кок'], ['has taken back their own sauce', 'вернул свой соус'], { back: SAND, skin: 'warm', head: 'heavy', hair: 'short', hairColor: BROWN, eyes: 'plain', brow: 2, nose: 'round', mouth: 'flat', beard: 'walrus', hat: 'chef', hatColor: '#f7f6ec', wear: 'scarf', cloth: '#ecebdf', trim: '#b23a35' }),
  boatman: who(['Skipper', 'Шкипер'], ['sells a boat, always the same', 'продаёт лодку, всегда одну и ту же'], { back: SKY, skin: 'tan', head: 'square', hair: 'curls', hairColor: BLOND, eyes: 'wink', nose: 'straight', mouth: 'grin', beard: 'stubble', wear: 'stripes', cloth: '#f1f2e6' }),
  whistle: who(['Whistler', 'Свистун'], ['stands at the corner', 'стоит на углу'], { back: MOSS, skin: 'pale', head: 'thin', hair: 'short', hairColor: RED, eyes: 'wide', brow: -2, nose: 'small', mouth: 'open', hat: 'cap', hatColor: '#3f6a78', mark: 'freckles', wear: 'hood', cloth: '#8a8f5a' }),
  witness: who(['Witness', 'Свидетель'], ['has seen too much', 'видел лишнее'], { back: STONE, skin: 'warm', head: 'oval', hair: 'curls', hairColor: '#4a3326', eyes: 'wide', brow: -2.5, nose: 'big', mouth: 'down', glasses: 'round', wear: 'coat', cloth: '#a08a5c' }),
  brandt: who(['Captain Brandt', 'Капитан Брандт'], ['smuggler', 'контрабандист'], { back: NIGHT, skin: 'tan', head: 'heavy', hair: 'short', hairColor: WHITE, eyes: 'plain', brow: 2, nose: 'big', mouth: 'flat', beard: 'full', hat: 'captain', hatColor: '#23324a', wear: 'roll', cloth: '#23324a', mark: 'scar' }),

  // Kremen
  pick: who(['Pick', 'Кирка'], ['carries gold out of the mountain', 'выносит золото из горы'], { back: NIGHT, skin: 'warm', head: 'square', hair: 'short', hairColor: GREY, eyes: 'tired', nose: 'round', mouth: 'flat', beard: 'full', hat: 'hard', hatColor: '#e0a03c', wear: 'coat', cloth: '#6a4a34' }),
  alma: who(['Alma', 'Альма'], ['listened to the whole town', 'слушала весь город'], { back: TEAL, skin: 'pale', head: 'oval', hair: 'bob', hairColor: RED, eyes: 'closed', brow: -1, nose: 'small', mouth: 'smirk', hat: 'phones', hatColor: '#26302c', wear: 'roll', cloth: '#7d8f4e', ring: '#dcdcd2' }),
  minister: who(['Nobody', 'Никто'], ['officially in the south', 'официально на юге'], { back: PLUM, skin: 'pale', head: 'heavy', hair: 'long', hairColor: BLOND, eyes: 'wide', brow: -1, nose: 'big', mouth: 'down', beard: 'stubble', wear: 'suit', cloth: '#2f3b52', trim: '#3f6a9a' }),
  cat: who(['Cat', 'Кошка'], ['comes in at the window', 'ходит через окно'], { back: '#5b6a72', skin: 'brown', head: 'thin', hair: 'tail', hairColor: BLACK, eyes: 'lashes', brow: 2, nose: 'small', mouth: 'smirk', hat: 'beanie', hatColor: '#22262a', wear: 'roll', cloth: '#22262a' }),
  doctor: who(['The doctor', 'Доктор'], ['does not ask how it happened', 'не спрашивает, как это вышло'], { back: SKY, skin: 'dark', head: 'long', hair: 'sides', hairColor: GREY, eyes: 'tired', nose: 'big', mouth: 'flat', glasses: 'round', beard: 'goatee', wear: 'coat', cloth: '#f1f2e6' }),
  boom: who(['Boom', 'Бабах'], ['takes walls down', 'разбирает стены'], { back: BRICK, skin: 'pale', head: 'square', hair: 'tuft', hairColor: '#3a2a22', eyes: 'wide', brow: -2, nose: 'round', mouth: 'grin', hat: 'goggle', hatColor: '#8fb3bf', wear: 'vest', cloth: '#7a2f2a', mark: 'scar' }),

  // Zlatov
  rookie: who(['Dima', 'Дима'], ['first bank', 'первый банк'], { back: SKY, skin: 'pale', head: 'round', hair: 'part', hairColor: BLOND, eyes: 'wide', brow: -2, nose: 'small', mouth: 'open', mark: 'blush', wear: 'suit', cloth: '#31507a', trim: '#b23a35' }),
  heiress: who(['A niece', 'Племянница'], ['since Tuesday', 'со вторника'], { back: PLUM, skin: 'pale', head: 'thin', hair: 'waves', hairColor: RED, eyes: 'lashes', brow: -1, nose: 'small', mouth: 'lips', wear: 'dress', cloth: '#1f2226', trim: '#f1f2e6', ring: '#f1f2e6' }),
  vernissage: who(['Vernissage', 'Вернисаж'], ['collects small landscapes', 'собирает маленькие пейзажи'], { back: '#c4483a', skin: 'dark', head: 'long', hair: 'bald', eyes: 'lashes', brow: -2, nose: 'straight', mouth: 'lips', wear: 'roll', cloth: '#1f2226', ring: '#f2b632', glasses: 'round' }),
  inspector: who(['Inspector Orlov', 'Инспектор Орлов'], ['was a policeman until yesterday', 'до вчера служил в полиции'], { back: NIGHT, skin: 'warm', head: 'square', hair: 'short', hairColor: GREY, eyes: 'tired', brow: 1.5, nose: 'big', mouth: 'flat', beard: 'moustache', hat: 'police', hatColor: '#2b3f5c', wear: 'uniform', cloth: '#2b3f5c' }),

  // Zaton
  cashier: who(['Nina', 'Нина'], ['window six, nine years', 'шестое окошко, девять лет'], { back: ROSE, skin: 'warm', head: 'round', hair: 'waves', hairColor: RED, eyes: 'lashes', brow: -1, nose: 'small', mouth: 'smile', glasses: 'round', wear: 'vest', cloth: '#35594f', trim: '#e6d9b8', mark: 'freckles' }),
  deputy: who(['The deputy minister', 'Замминистра'], ['has not read it', 'подписал не читая'], { back: STONE, skin: 'pale', head: 'heavy', hair: 'tuft', hairColor: GREY, eyes: 'wide', brow: -2, nose: 'round', mouth: 'open', wear: 'suit', cloth: '#3c4358', trim: '#8d2f2f', mark: 'blush' }),
  ladder: who(['Ladder', 'Стремянка'], ['stole his own fence', 'украл собственный забор'], { back: NIGHT, skin: 'tan', head: 'long', hair: 'short', hairColor: BROWN, eyes: 'tired', brow: -1.5, nose: 'big', mouth: 'smirk', beard: 'full', wear: 'stripes', cloth: '#d8d5c8', trim: '#3a4247' }),
  jeweller: who(['The jeweller', 'Ювелир'], ['makes keys that open nothing', 'делает ключи, которые ничего не открывают'], { back: STONE, skin: 'tan', head: 'thin', hair: 'sides', hairColor: BLACK, eyes: 'plain', brow: -1, nose: 'big', mouth: 'flat', glasses: 'monocle', beard: 'goatee', wear: 'bow', cloth: '#3b4a42', trim: '#e0a03c' }),
  palette: who(['Palette', 'Палитра'], ['paints better than the original', 'пишет лучше оригинала'], { back: '#d6b04f', skin: 'brown', head: 'round', hair: 'curls', hairColor: BLACK, eyes: 'lashes', nose: 'small', mouth: 'smile', hat: 'beret', hatColor: '#b23a35', wear: 'apron', cloth: '#3f6a9a', ring: '#3d9a6a' }),
  croupier: who(['The croupier', 'Крупье'], ['has let the wheel go', 'отпустил колесо'], { back: '#3f6b52', skin: 'pale', head: 'oval', hair: 'slick', hairColor: BLOND, eyes: 'tired', brow: -1, nose: 'straight', mouth: 'smile', wear: 'bow', cloth: '#22262a', trim: '#e2503c' }),

  // Zarnitsa
  genius: who(['A genius', 'Гений'], ['wanted in two countries', 'нужен двум странам'], { back: SKY, skin: 'tan', head: 'thin', hair: 'tuft', hairColor: BLACK, eyes: 'wide', nose: 'big', mouth: 'flat', glasses: 'square', wear: 'roll', cloth: '#7a3b46' }),
  astra: who(['Madam Astra', 'Мадам Астра'], ['saw it coming', 'всё предвидела'], { back: '#3a3f66', skin: 'warm', head: 'round', hair: 'long', hairColor: '#4a2f45', eyes: 'lashes', brow: -2, nose: 'straight', mouth: 'lips', hat: 'turban', hatColor: '#7a4f8c', wear: 'robe', cloth: '#4a2f66', trim: '#f2b632', ring: '#f2b632' }),
  coil: who(['Coil', 'Катушка'], ['invents by accident', 'изобретает нечаянно'], { back: OCHRE, skin: 'pale', head: 'long', hair: 'curls', hairColor: GREY, eyes: 'wide', brow: -2, nose: 'round', mouth: 'open', glasses: 'round', wear: 'coat', cloth: '#dfe3dc' }),
  dynamo: who(['Dynamo', 'Динамо'], ['owns taxis that do not exist', 'хозяин такси, которых нет'], { back: '#cfa23a', skin: 'warm', head: 'heavy', hair: 'slick', hairColor: BLACK, eyes: 'plain', brow: -1, nose: 'big', mouth: 'smirk', glasses: 'dark', wear: 'suit', cloth: '#8c8f96', trim: '#e2a33c' }),
  ghost: who(['Zero', 'Нолик'], ['reads what others throw away', 'читает то, что выбросили'], { back: '#566a5c', skin: 'pale', head: 'oval', hair: 'bob', hairColor: '#3f7f86', eyes: 'tired', nose: 'small', mouth: 'flat', hat: 'phones', hatColor: '#e2503c', wear: 'hood', cloth: '#2c3035' }),
  professor: who(['The professor', 'Профессор'], ['made the lock', 'придумал замок'], { back: TEAL, skin: 'pale', head: 'long', hair: 'tuft', hairColor: WHITE, eyes: 'plain', brow: -2, nose: 'big', mouth: 'smile', beard: 'walrus', glasses: 'round', wear: 'scarf', cloth: '#5b4a3a', trim: '#4a6f8c' }),

  // Polyn
  melon: who(['The melon king', 'Дынный король'], ['pays for every cart', 'платит за каждую телегу'], { back: '#9fb35a', skin: 'tan', head: 'heavy', hair: 'short', hairColor: BLACK, eyes: 'plain', nose: 'round', mouth: 'smile', beard: 'moustache', hat: 'straw', hatColor: '#e6c66a', wear: 'vest', cloth: '#3f6b52' }),
  carpet: who(['Mrs Pile', 'Мадам Ворс'], ['sells carpets that hover', 'торгует коврами, которые парят'], { back: '#a33b2c', skin: 'brown', head: 'round', hair: 'braids', hairColor: BLACK, eyes: 'lashes', nose: 'straight', mouth: 'smile', wear: 'robe', cloth: '#26495c', trim: '#e0a03c', ring: '#e0a03c' }),
  changer: who(['The changer', 'Меняла'], ['a tenth of a tenth', 'десятая от десятой'], { back: SAND, skin: 'tan', head: 'thin', hair: 'short', hairColor: GREY, eyes: 'closed', nose: 'big', mouth: 'smirk', beard: 'goatee', hat: 'beanie', hatColor: '#6e2a2e', wear: 'robe', cloth: '#8a7a4a' }),
  smith: who(['Mr Smith', 'Мистер Смит'], ['sometimes Müller', 'иногда Мюллер'], { back: STONE, skin: 'pale', head: 'square', hair: 'short', hairColor: BROWN, eyes: 'plain', nose: 'straight', mouth: 'flat', glasses: 'dark', hat: 'fedora', hatColor: '#6a6f66', wear: 'coat', cloth: '#8f8a72' }),
  digger: who(['Digger', 'Лопата'], ['has grandfather’s map', 'с дедовой картой'], { back: '#d99a55', skin: 'warm', head: 'oval', hair: 'braids', hairColor: BLOND, eyes: 'plain', brow: 1, nose: 'small', mouth: 'smile', mark: 'freckles', hat: 'straw', hatColor: '#b98a4a', wear: 'vest', cloth: '#7a5a34' }),
  queen: who(['Mother Diesel', 'Мама Дизель'], ['sixty lorries listen to her', 'её слушают шестьдесят фур'], { back: '#5f8a94', skin: 'warm', head: 'heavy', hair: 'curls', hairColor: RED, eyes: 'plain', brow: 1.5, nose: 'round', mouth: 'grin', hat: 'cap', hatColor: '#e2503c', wear: 'stripes', cloth: '#f1f2e6', trim: '#b23a35', ring: '#f2b632' }),

  // Yasen
  baker: who(['The night baker', 'Ночной пекарь'], ['bakes with a filling', 'печёт с начинкой'], { back: NIGHT, skin: 'tan', head: 'round', hair: 'short', hairColor: BROWN, eyes: 'tired', nose: 'round', mouth: 'smile', mark: 'flour', hat: 'chef', hatColor: '#f7f6ec', wear: 'apron', cloth: '#8c9aa0' }),

  // Gromada
  moped: who(['Moped', 'Моторчик'], ['delivers within thirty minutes', 'привозит за полчаса'], { back: '#c8553a', skin: 'warm', head: 'thin', hair: 'short', hairColor: BLACK, eyes: 'wide', brow: -1.5, nose: 'small', mouth: 'grin', hat: 'goggle', hatColor: '#9fd0dc', wear: 'hood', cloth: '#d9a02f', mark: 'freckles' }),
  wave: who(['Medium Wave', 'Средняя Волна'], ['the voice of the morning', 'голос утреннего эфира'], { back: '#4c4a78', skin: 'brown', head: 'oval', hair: 'afro', hairColor: '#3a2230', eyes: 'lashes', brow: -1, nose: 'straight', mouth: 'lips', hat: 'phones', hatColor: '#c8553a', wear: 'roll', cloth: '#7c3f5c', ring: '#f2b632' }),
  mop: who(['Zoya', 'Зоя'], ['cleans forty-four floors', 'моет сорок четыре этажа'], { back: '#8fb0a4', skin: 'pale', head: 'square', hair: 'bun', hairColor: '#8d5a34', eyes: 'tired', brow: 1, nose: 'round', mouth: 'flat', hat: 'scarf', hatColor: '#3f6f8c', wear: 'apron', cloth: '#6a8f9c' }),
  lift: who(['The lift man', 'Лифтёр'], ['thirty years up and down', 'тридцать лет вверх и вниз'], { back: '#6b7480', skin: 'pale', head: 'long', hair: 'sides', hairColor: GREY, eyes: 'closed', brow: -1.5, nose: 'big', mouth: 'down', beard: 'curled', hat: 'captain', hatColor: '#7d2f34', wear: 'uniform', cloth: '#7d2f34', trim: '#f2b632' }),
  stander: who(['Number One', 'Первый Номер'], ['stands in queues for other people', 'стоит в очередях за других'], { back: '#a9a15f', skin: 'tan', head: 'heavy', hair: 'part', hairColor: '#4a3326', eyes: 'plain', brow: -0.5, nose: 'round', mouth: 'smile', glasses: 'square', wear: 'vest', cloth: '#4f6b4a' }),
  bag: who(['Somebody', 'Некто'], ['has paid in advance', 'заплатил вперёд'], { back: '#39485a', skin: 'pale', head: 'oval', hair: 'bald', eyes: 'plain', nose: 'straight', mouth: 'flat', mask: 'bag', wear: 'suit', cloth: '#2b2f38', trim: '#6f7f8c' }),
  lang: who(['Mr Lang', 'Господин Ланг'], ['money-lender until yesterday', 'до вчера ростовщик'], { back: '#39485a', skin: 'pale', head: 'thin', hair: 'slick', hairColor: WHITE, eyes: 'tired', brow: -1.5, nose: 'big', mouth: 'down', beard: 'goatee', glasses: 'monocle', wear: 'suit', cloth: '#2b2f38', trim: '#6f7f8c' }),

  // The people they have caught instead
  foreman: who(['Pyotr Dudka', 'Пётр Дудка'], ['foreman, was asleep', 'бригадир, спал'], { back: OCHRE, skin: 'warm', head: 'heavy', hair: 'short', hairColor: BROWN, eyes: 'tired', brow: -1, nose: 'round', mouth: 'flat', beard: 'walrus', hat: 'hard', hatColor: '#e2703c', wear: 'vest', cloth: '#e08a2c' }),
  vale: who(['Operator Vale', 'Оператор Вейл'], ['woke up guilty', 'проснулась виноватой'], { back: ROSE, skin: 'dark', head: 'oval', hair: 'bun', hairColor: BLACK, eyes: 'wide', brow: -2.5, nose: 'small', mouth: 'down', wear: 'uniform', cloth: '#3b5a6a' }),
  conor: who(['Conor O’Brien', 'Конор О’Брайен'], ['was looking for his aunt', 'искал тётю'], { back: MOSS, skin: 'pale', head: 'square', hair: 'curls', hairColor: RED, eyes: 'plain', brow: -1.5, nose: 'straight', mouth: 'flat', mark: 'freckles', wear: 'roll', cloth: '#2f6b4a' }),
  mira: who(['Mira', 'Мира'], ['dispatcher, the one with the tea', 'диспетчер, та, что с чаем'], { back: TEAL, skin: 'tan', head: 'round', hair: 'bob', hairColor: '#31261f', eyes: 'plain', brow: -1, nose: 'small', mouth: 'flat', wear: 'scarf', cloth: '#a8624a', trim: '#e6c66a' }),
  lind: who(['Lind', 'Линд'], ['trainee, for one more hour', 'стажёр, ещё на час'], { back: SAND, skin: 'pale', head: 'thin', hair: 'part', hairColor: BLOND, eyes: 'wide', brow: -2.5, nose: 'small', mouth: 'down', glasses: 'round', wear: 'suit', cloth: '#5c6f86', trim: '#3d7a5a' }),
} satisfies Record<string, Person>;

export type Cast = keyof typeof cast;
