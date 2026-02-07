import type { Game } from '../game';
import { crc16, fromHex, toHex } from '../net/crc';
import { makeReq, reason, type Res } from '../net/http';
import { decodeJwt, signJwt } from '../net/jwt';
import { t, type Text } from '../ui/i18n';
import { words } from './words';

const HELP: Text = {
  en: `curl [-X METHOD] [-H 'Name: value'] [-d BODY] [-b COOKIE] [-i] URL
    cookies are kept between requests, -i shows response headers
route                          junctions on the way and the green they need
jwt decode TOKEN               show header and payload
jwt sign HEADER PAYLOAD [KEY]  build a token from two JSON strings
url encode|decode TEXT
sniff                          listen to the radio bus
bus send HEX                   put a frame on the radio bus
crc HEX                        CRC-16/CCITT of the bytes
NAME=value                     save a value, use it as $NAME
clear

Everything runs inside this page. Nothing is sent anywhere.`,
  ru: `curl [-X МЕТОД] [-H 'Имя: значение'] [-d ТЕЛО] [-b COOKIE] [-i] URL
    cookie сохраняются между запросами, -i показывает заголовки ответа
route                          перекрёстки на пути и нужный зелёный
jwt decode ТОКЕН               показать заголовок и содержимое
jwt sign ЗАГОЛОВОК ДАННЫЕ [КЛЮЧ]  собрать токен из двух строк JSON
url encode|decode ТЕКСТ
sniff                          слушать радиошину
bus send HEX                   отправить кадр в радиошину
crc HEX                        CRC-16/CCITT от байтов
ИМЯ=значение                   запомнить значение, дальше $ИМЯ
clear

Всё работает внутри этой страницы. Наружу ничего не уходит.`,
};

const NO_BUS: Text = {
  en: 'no radio adapter in this mission',
  ru: 'в этой миссии радиоадаптера нет',
};

export function formatRes(res: Res, headers = false): string {
  let out = `HTTP ${res.status} ${reason(res.status)}`;
  if (headers) for (const [k, v] of Object.entries(res.headers)) out += `\n${k}: ${v}`;
  return out + (res.body ? `\n\n${res.body}` : '');
}

function curl(game: Game, args: string[]): string {
  let method = '';
  let url = '';
  let body: string | null = null;
  let show = false;
  const headers: Record<string, string> = {};
  const rest = [...args];
  while (rest.length) {
    const a = rest.shift()!;
    const value = () => {
      const v = rest.shift();
      if (v === undefined) throw new Error(`curl: option ${a} needs a value`);
      return v;
    };
    if (a === '-X' || a === '--request') method = value();
    else if (a === '-H' || a === '--header') {
      const h = value();
      const i = h.indexOf(':');
      if (i < 1) throw new Error(`curl: bad header: ${h}`);
      headers[h.slice(0, i).trim()] = h.slice(i + 1).trim();
    } else if (a === '-d' || a === '--data' || a === '--data-raw') body = (body === null ? '' : `${body}&`) + value();
    else if (a === '-b' || a === '--cookie') headers.cookie = value();
    else if (a === '-i') show = true;
    else if (a === '-s') continue;
    else if (a.startsWith('-') && a.length > 1) throw new Error(`curl: unknown option ${a}`);
    else if (url) throw new Error(`curl: one URL at a time, got "${a}". Quote values with spaces.`);
    else url = a;
  }
  if (!url) throw new Error('curl: no URL');
  const res = game.request(makeReq(method || (body === null ? 'GET' : 'POST'), url, headers, body ?? ''));
  return res ? formatRes(res, show) : `curl: could not resolve host: ${makeReq('GET', url).host}`;
}

function parseJson(s: string): object {
  try {
    const v = JSON.parse(s);
    if (v && typeof v === 'object') return v;
  } catch {
    /* reported below */
  }
  throw new Error(`jwt: not a JSON object: ${s}\nwrap it in single quotes: '{"alg":"HS256"}'`);
}

function jwt(args: string[]): string {
  if (args[0] === 'decode' && args[1]) {
    const token = decodeJwt(args[1].replace(/^Bearer\s+/i, ''));
    if (!token) throw new Error('jwt: this is not a token');
    const { header, payload, signature } = token;
    return `header    ${JSON.stringify(header)}\npayload   ${JSON.stringify(payload)}\nsignature ${signature || '(empty)'}`;
  }
  if (args[0] === 'sign' && args[2]) return signJwt(parseJson(args[1]), parseJson(args[2]), args[3]);
  throw new Error("usage: jwt decode TOKEN | jwt sign '{\"alg\":...}' '{...}' [KEY]");
}

function bytes(args: string[]): number[] {
  const b = fromHex(args.join(''));
  if (!b) throw new Error('expected bytes in hex, for example: a5 0c 01');
  return b;
}

/** Runs one line and returns what to print. Throws Error with a readable message. */
export function run(game: Game, line: string): string {
  const assign = /^\s*([A-Za-z_]\w*)=(.*)$/.exec(line);
  if (assign) {
    game.vars[assign[1]] = words(assign[2], game.vars).join(' ');
    return '';
  }
  const [cmd, ...args] = words(line, game.vars);
  switch (cmd) {
    case undefined:
      return '';
    case 'help':
      return t(HELP);
    case 'curl':
      return curl(game, args);
    case 'jwt':
      return jwt(args);
    case 'route':
      return game.needs.map((n) => `${n.id}  ${n.axis}`).join('\n');
    case 'echo':
      return args.join(' ');
    case 'url':
      if (args[0] === 'encode') return encodeURIComponent(args.slice(1).join(' '));
      if (args[0] === 'decode') return decodeURIComponent(args.slice(1).join(' '));
      throw new Error('usage: url encode|decode TEXT');
    case 'crc':
      return toHex([crc16(bytes(args)) >> 8, crc16(bytes(args)) & 0xff]);
    case 'sniff':
      return game.sniff() ?? t(NO_BUS);
    case 'bus':
      if (args[0] !== 'send') throw new Error('usage: bus send HEX');
      return game.sendFrame(bytes(args.slice(1))) ?? t(NO_BUS);
    default:
      throw new Error(`${cmd}: unknown command, try help`);
  }
}
