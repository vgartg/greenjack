import type { Text } from './i18n';

const s = <T extends Record<string, Text>>(x: T) => x;

export const S = s({
  title: { en: 'Green Wave', ru: 'Зелёная волна' },
  subtitle: { en: 'Veresk traffic control, training board', ru: 'Дорожный центр города Вереск, учебный щит' },
  mission: { en: 'Mission', ru: 'Миссия' },
  task: { en: 'Task', ru: 'Задание' },
  console: { en: 'Console', ru: 'Консоль' },
  request: { en: 'Request', ru: 'Запрос' },
  fix: { en: 'Fix', ru: 'Починка' },
  launch: { en: 'Send the car', ru: 'Пустить машину' },
  again: { en: 'Try again', ru: 'Ещё раз' },
  slow: { en: 'Half speed', ru: 'Вполовину медленнее' },
  attention: { en: 'Operators', ru: 'Операторы' },
  calm: { en: 'calm', ru: 'спокойны' },
  wary: { en: 'watching', ru: 'настороже' },
  alarm: { en: 'about to step in', ru: 'сейчас вмешаются' },
  locked: { en: 'No control over the lights yet', ru: 'Светофоры пока не слушаются' },
  open: { en: 'You control the lights: click the street that needs green', ru: 'Светофоры твои: нажимай на улицу, которой нужен зелёный' },
  countdown: { en: 'The car leaves in {n}', ru: 'Машина выезжает через {n}' },
  driving: { en: 'On the way, next is {id}', ru: 'В пути, впереди {id}' },
  noAccess: {
    en: 'The board does not obey you yet. Switch one light on the route through the console first.',
    ru: 'Щит тебя пока не слушается. Сначала переключи через консоль один светофор на маршруте.',
  },
  gotAccess: {
    en: '{id} obeyed. From now on a click on the map repeats your command for any junction.\nClick the street that needs green. A light stays for 12 seconds and needs 2 to change.',
    ru: '{id} послушался. Теперь щелчок по карте повторяет твою команду для любого перекрёстка.\nНажимай на улицу, которой нужен зелёный. Свет держится 12 секунд, на переключение уходит 2.',
  },
  arrived: { en: 'Green all the way', ru: 'Доехали на зелёный' },
  arrivedText: { en: '{t} s without a stop. Attention peaked at {p}%.', ru: '{t} с без остановок. Внимание операторов: не выше {p}%.' },
  lucky: { en: 'Lucky, but it does not count', ru: 'Повезло, но не считается' },
  luckyText: { en: 'The car got through by chance. Get control of the lights first.', ru: 'Машина проскочила случайно. Сначала получи управление светофорами.' },
  stopped: { en: 'Stopped before {id}', ru: 'Остановка перед {id}' },
  stoppedText: {
    en: 'Switch earlier: cars already waiting there need a moment to leave.',
    ru: 'Переключай раньше: машинам, которые там уже стоят, нужно время разъехаться.',
  },
  stoppedLocked: {
    en: 'By itself the city does not let it through. Find a way to the lights.',
    ru: 'Сам город её не пропустит. Найди способ добраться до светофоров.',
  },
  noticed: { en: 'The operators stepped in', ru: 'Операторы вмешались' },
  noticedText: {
    en: 'Too many changes, too many drivers waiting. Switch only what the car is about to reach.',
    ru: 'Слишком много переключений, слишком много водителей ждут. Переключай только то, к чему машина подъезжает.',
  },
  toFix: { en: 'Fix the hole', ru: 'Закрыть дыру' },
  next: { en: 'Next mission', ru: 'Следующая миссия' },
  close: { en: 'Close', ru: 'Закрыть' },
  known: { en: 'What you have', ru: 'Что известно' },
  hint: { en: 'Show a hint ({n} left)', ru: 'Показать подсказку (ещё {n})' },
  hints: { en: 'Hints', ru: 'Подсказки' },
  goal: {
    en: 'Goal: the orange car drives from A to B and never stops.',
    ru: 'Цель: оранжевая машина едет от А до Б и ни разу не останавливается.',
  },
  greet: { en: 'Type help for the list of commands.', ru: 'Набери help, чтобы увидеть список команд.' },
  input: { en: 'Command', ru: 'Команда' },
  run: { en: 'Run', ru: 'Ввод' },
  method: { en: 'Method', ru: 'Метод' },
  url: { en: 'Address', ru: 'Адрес' },
  headers: { en: 'Headers, one per line', ru: 'Заголовки, по одному в строке' },
  body: { en: 'Body', ru: 'Тело' },
  send: { en: 'Send', ru: 'Отправить' },
  recent: { en: 'Recent requests', ru: 'Недавние запросы' },
  pick: { en: 'Load a recent request', ru: 'Взять недавний запрос' },
  answer: { en: 'Answer', ru: 'Ответ' },
  noAnswer: { en: 'Nothing sent yet', ru: 'Пока ничего не отправлено' },
  noHost: { en: 'Could not resolve host {id}', ru: 'Узел {id} не найден' },
  badUrl: { en: 'This is not an address', ru: 'Это не похоже на адрес' },
  fixLocked: {
    en: 'First drive the car through. Then you will see what the hole is called and pick the right fix.',
    ru: 'Сначала проведи машину. Потом узнаешь, как называется дыра, и выберешь правильную починку.',
  },
  fixRight: { en: 'Closed.', ru: 'Закрыто.' },
  fixWrong: { en: 'Still open.', ru: 'Всё ещё открыто.' },
  allDone: {
    en: 'That was the last mission. All holes in Veresk are closed.',
    ru: 'Это была последняя миссия. Все дыры в Вереске закрыты.',
  },
  board: {
    en: 'Map of the city with traffic lights. The same commands work in the console.',
    ru: 'Карта города со светофорами. Те же команды работают в консоли.',
  },
  solved: { en: 'solved', ru: 'пройдена' },
  fixed: { en: 'fixed', ru: 'починена' },
});

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
