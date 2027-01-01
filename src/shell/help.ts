import { t, type Text } from '../ui/i18n';

interface Entry {
  /** What it is for. */
  about: Text;
  /** Ready to be put on the prompt. {url} is an address of the mission. */
  line: string;
  /** More that can be added. */
  extra?: [code: string, about: Text][];
}

export interface Topic {
  id: string;
  name: Text;
  entries: Entry[];
}

export const TOPICS: Topic[] = [
  {
    id: 'requests',
    name: { en: 'Requests', ru: 'Запросы' },
    entries: [
      {
        about: { en: 'Open an address', ru: 'Открыть адрес' },
        line: 'curl {url}',
        extra: [
          ['-i', { en: 'show the headers of the answer', ru: 'показать заголовки ответа' }],
          ['-L', { en: 'follow redirects', ru: 'идти по редиректам' }],
        ],
      },
      {
        about: { en: 'Send data', ru: 'Отправить данные' },
        line: `curl -X POST -d '{"name":"value"}' {url}`,
        extra: [
          ['-X', { en: 'method: GET, POST, PUT, DELETE', ru: 'метод: GET, POST, PUT, DELETE' }],
          ['-d', { en: 'body of the request', ru: 'тело запроса' }],
        ],
      },
      {
        about: { en: 'Add a header, a cookie or a password', ru: 'Добавить заголовок, cookie или пароль' },
        line: "curl -H 'Name: value' {url}",
        extra: [
          ["-b 'sid=1'", { en: 'cookie. Those you were given are kept, see /cookies', ru: 'cookie. Полученные сохраняются сами, посмотреть: /cookies' }],
          ['-u user:pass', { en: 'name and password', ru: 'имя и пароль' }],
        ],
      },
    ],
  },
  {
    id: 'many',
    name: { en: 'Trying many', ru: 'Перебор' },
    entries: [
      { about: { en: 'Repeat a command with every number in place of FUZZ', ru: 'Повторить команду с каждым числом вместо FUZZ' }, line: 'fuzz 0000..9999 curl {url}?pin=FUZZ' },
      {
        about: { en: 'The same with words', ru: 'То же самое со словами' },
        line: 'fuzz admin,test,backup curl {url}/FUZZ',
        extra: [
          ['@paths', { en: 'a ready list of common paths', ru: 'готовый список частых путей' }],
          ['@words', { en: 'a ready list of common words', ru: 'готовый список частых слов' }],
        ],
      },
      { about: { en: 'Send one request several times in the same instant', ru: 'Отправить один запрос несколько раз в одно мгновение' }, line: 'together 5 curl {url}' },
      { about: { en: 'Repeat a text with numbers, to put it into a request', ru: 'Повторить текст с числами, чтобы вставить его в запрос' }, line: 'each 00..99 id=FUZZ' },
    ],
  },
  {
    id: 'text',
    name: { en: 'Text and tokens', ru: 'Текст и токены' },
    entries: [
      { about: { en: 'Base64: read it or make it', ru: 'Base64: прочитать или сделать' }, line: 'b64 decode aGVsbG8=', extra: [['b64 encode', { en: 'the other way round', ru: 'обратно' }]] },
      { about: { en: 'Signs in an address: %20 and the like', ru: 'Знаки в адресе: %20 и подобные' }, line: 'url decode a%20b', extra: [['url encode', { en: 'the other way round', ru: 'обратно' }]] },
      { about: { en: 'Look inside a JWT', ru: 'Заглянуть внутрь JWT' }, line: 'jwt decode TOKEN' },
      { about: { en: 'Try common keys on a JWT', ru: 'Подобрать к JWT частые ключи' }, line: 'jwt crack TOKEN' },
      { about: { en: 'Make a JWT: header, contents, key', ru: 'Сделать JWT: заголовок, содержимое, ключ' }, line: `jwt sign '{"alg":"HS256"}' '{"user":"me"}' KEY` },
    ],
  },
  {
    id: 'radio',
    name: { en: 'Radio', ru: 'Радио' },
    entries: [
      { about: { en: 'Listen to the air', ru: 'Слушать эфир' }, line: 'sniff' },
      { about: { en: 'Transmit bytes', ru: 'Передать байты' }, line: 'bus send 01 02 03' },
      { about: { en: 'Checksum of bytes, CRC-16/CCITT', ru: 'Контрольная сумма байтов, CRC-16/CCITT' }, line: 'crc 01 02 03' },
      { about: { en: 'XOR of two rows of bytes', ru: 'XOR двух рядов байтов' }, line: 'xor "a5 0c" "ce e0"' },
    ],
  },
  {
    id: 'shell',
    name: { en: 'Variables', ru: 'Переменные' },
    entries: [
      { about: { en: 'Keep a value under a name. Later write $NAME', ru: 'Сохранить значение под именем. Дальше писать $NAME' }, line: 'NAME=value' },
      { about: { en: 'Put the output of one command into another', ru: 'Подставить вывод одной команды в другую' }, line: 'NAME=$(b64 decode aGVsbG8=)' },
    ],
  },
  {
    id: 'console',
    name: { en: 'This console', ru: 'Консоль' },
    entries: [
      { about: { en: 'Junctions ahead and the green they need', ru: 'Перекрёстки на пути и нужный им зелёный' }, line: '/route' },
      { about: { en: 'When they are looking for you: free machines and a way out', ru: 'Когда тебя ищут: свободные машины и выход через них' }, line: '/vpn' },
      { about: { en: 'Cookies you have been given', ru: 'Полученные cookie' }, line: '/cookies' },
      { about: { en: 'Your variables', ru: 'Твои переменные' }, line: '/vars' },
      { about: { en: 'Empty the screen', ru: 'Очистить экран' }, line: '/clear' },
    ],
  },
];

/** For a pipe or a variable, where no card can be shown. */
export const helpText = () => TOPICS.map((x) => [t(x.name), ...x.entries.map((e) => `${e.line.replace('{url}', 'URL')}\n  ${t(e.about)}`)].join('\n')).join('\n\n');
