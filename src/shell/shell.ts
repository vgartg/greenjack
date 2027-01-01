import { NODES, startOf } from '../city/nodes';
import { TRACE } from '../city/watchers';
import type { Game } from '../game';
import { b64decode, b64encode } from '../net/b64';
import { crc16, fromHex, toHex, xor } from '../net/crc';
import { makeReq, reason, type Res } from '../net/http';
import { decodeJwt, hs256, signJwt } from '../net/jwt';
import { PATHS, WORDS } from '../net/lists';
import { t, type Text } from '../ui/i18n';
import { fill, S } from '../ui/strings';
import { parseCurl } from './curl';
import { words } from './words';

const HELP: Text = {
  en: `Requests
  curl [-X METHOD] [-H 'Name: value'] [-d BODY] [-b COOKIE] URL
       -i headers of the answer   -L follow redirects   -u user:pass
       cookies are kept between requests, see: /cookies
  fuzz 0000..9999 COMMAND        repeat with every number in place of FUZZ
  fuzz a,b,c|@paths|@words COMMAND       the same with words
  together 5 curl ...            the same request 5 times in one instant
  each 00..99 TEXT               TEXT again and again with numbers in place of FUZZ, for $( )

Text and tokens
  b64 encode|decode TEXT         url encode|decode TEXT
  jwt decode TOKEN
  jwt sign HEADER PAYLOAD [KEY]  two JSON strings make a token
  jwt crack TOKEN                try common keys

Radio
  sniff                          listen
  bus send HEX                   transmit
  crc HEX                        CRC-16/CCITT of the bytes
  xor "HEX" "HEX"

Shell
  NAME=value, then $NAME         /vars shows all of them
  $(command)                     puts the output in place

This console
  /route                         junctions ahead and the green they need
  /vpn   /vpn NODE               when they look for you: free machines, and out through one
  /cookies   /vars   /clear   /help

Shift+Enter starts a new line, Tab completes, arrows walk the history.
Everything runs inside this page. Nothing is sent anywhere.`,
  ru: `Запросы
  curl [-X МЕТОД] [-H 'Имя: значение'] [-d ТЕЛО] [-b COOKIE] URL
       -i заголовки ответа   -L идти по редиректам   -u имя:пароль
       cookie сохраняются между запросами, посмотреть: /cookies
  fuzz 0000..9999 КОМАНДА        повторить с каждым числом вместо FUZZ
  fuzz a,b,c|@paths|@words КОМАНДА       то же со словами
  together 5 curl ...            тот же запрос 5 раз в одно мгновение
  each 00..99 ТЕКСТ              текст раз за разом с числами вместо FUZZ, для $( )

Текст и токены
  b64 encode|decode ТЕКСТ        url encode|decode ТЕКСТ
  jwt decode ТОКЕН
  jwt sign ЗАГОЛОВОК ДАННЫЕ [КЛЮЧ]  токен из двух строк JSON
  jwt crack ТОКЕН                попробовать частые ключи

Радио
  sniff                          слушать
  bus send HEX                   передать
  crc HEX                        CRC-16/CCITT от байтов
  xor "HEX" "HEX"

Шелл
  ИМЯ=значение, дальше $ИМЯ      /vars покажет все
  $(команда)                     подставить вывод команды

Сама консоль
  /route                         перекрёстки на пути и нужный зелёный
  /vpn   /vpn УЗЕЛ               когда тебя ищут: свободные машины и выход через одну из них
  /cookies   /vars   /clear   /help

Shift+Enter — новая строка, Tab дополняет, стрелки листают историю.
Всё работает внутри этой страницы. Наружу ничего не уходит.`,
};

const NO_COOKIES: Text = { en: 'no cookies yet', ru: 'cookie пока нет' };
const NO_VARS: Text = { en: 'no variables yet, set one: NAME=value', ru: 'переменных пока нет, задать: ИМЯ=значение' };
const NO_BUS: Text = {
  en: 'no radio adapter in this mission',
  ru: 'в этой миссии радиоадаптера нет',
};

export function formatRes(res: Res, headers = false): string {
  let out = `HTTP ${res.status} ${reason(res.status)}`;
  if (headers) for (const [k, v] of Object.entries(res.headers)) out += `\n${k}: ${v}`;
  return out + (res.body ? `\n\n${res.body}` : '');
}

function curl(game: Game, args: string[], bodyOnly: boolean): string {
  const { req, show, follow } = parseCurl(args);
  let res = game.request(req);
  let host = req.host;
  for (let hop = 0; follow && res && res.status === 302 && hop < 5; hop++) {
    const next = makeReq('GET', res.headers.location);
    host = next.host;
    res = game.request(next);
  }
  if (!res) throw new Error(`curl: could not resolve host: ${host}`);
  return bodyOnly && !show ? res.body : formatRes(res, show);
}

const MAX_TRIES = 10000;

function tries(what: string): string[] {
  if (what === '@paths') return PATHS;
  if (what === '@words') return WORDS;
  const range = /^(\d+)\.\.(\d+)$/.exec(what);
  if (!range) return what.split(',');
  const [from, to] = [Number(range[1]), Number(range[2])];
  if (to < from || to - from >= MAX_TRIES) throw new Error(`fuzz: a range holds 1 to ${MAX_TRIES} values`);
  return Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(range[1].length, '0'));
}

/** Repeats a command and groups the answers, so that the odd one out is easy to see. */
function fuzz(game: Game, line: string): string {
  const m = /^\s*fuzz\s+(\S+)\s+([\s\S]+)$/.exec(line);
  if (!m || !m[2].includes('FUZZ')) throw new Error('usage: fuzz 0000..9999|a,b,c|@paths|@words COMMAND with the word FUZZ');
  if (/^fuzz\b/.test(m[2])) throw new Error('fuzz: one at a time');
  const list = tries(m[1]);
  const groups = new Map<string, { sample: string; values: string[] }>();
  game.quiet = true;
  try {
    for (const value of list) {
      let out: string;
      try {
        out = run(game, m[2].replaceAll('FUZZ', value));
      } catch (e) {
        out = (e as Error).message;
        if (list.length > 1 && value === list[0] && !out.startsWith('curl: could not')) throw e;
      }
      // Answers that differ only in the tried value belong together.
      const key = out.replaceAll(value, '*');
      const group = groups.get(key);
      if (group) group.values.push(value);
      else groups.set(key, { sample: out, values: [value] });
    }
  } finally {
    game.quiet = false;
  }
  const rows = [...groups.values()].sort((a, b) => b.values.length - a.values.length);
  const width = String(list.length).length;
  const shown = rows.slice(0, 12).map(({ sample, values }) => {
    const names = values.length > 6 ? `${values.slice(0, 5).join(', ')}, ...` : values.join(', ');
    const first = sample.split('\n')[0] || '(empty)';
    return `${String(values.length).padStart(width)} x  ${first}, ${sample.length} bytes\n${' '.repeat(width + 4)}${names}`;
  });
  if (rows.length > 12) shown.push(`and ${rows.length - 12} more kinds of answers`);
  return shown.join('\n');
}

/** Everything arrives before anything is written down. */
function together(game: Game, args: string[]): string {
  const [n, cmd, ...rest] = args;
  const times = Number(n);
  if (cmd !== 'curl' || !Number.isInteger(times) || times < 2 || times > 20) throw new Error('usage: together 2..20 curl ...');
  const { req, show } = parseCurl(rest);
  return game
    .together(req, times)
    .map((res, i) => {
      if (!res) throw new Error(`curl: could not resolve host: ${req.host}`);
      return `#${i + 1}  ${formatRes(res, show).replace('\n\n', '\n')}`;
    })
    .join('\n');
}

/** The line of the player: where it goes, where it could go and what the operators are searching. */
function vpn(game: Game, wanted?: string): string {
  const { watchers } = game.world;
  const line = () => `${[...watchers.line.map((id) => t(NODES[id])), t(S.wireYou)].join(' → ')}`;
  if (watchers.trace === null) return `${fill(t(S.vpnLine), { line: line() })}\n${t(S.vpnQuiet)}`;
  if (!wanted) {
    const width = Math.max(...watchers.nodes.map((n) => n.id.length));
    const rows = watchers.nodes.map((n, i) => `${i + 1}  ${n.id.padEnd(width)}  ${n.ip.padEnd(14)}${n.burnt ? `  ${t(S.vpnBurnt)}` : ''}`);
    const nets = watchers.nets.map((net) => fill(t(S.vpnNet), { net, start: startOf(net) }));
    return [t(S.vpnSearch), ...nets, '', t(S.vpnFree), ...rows, '', t(S.vpnHow)].join('\n');
  }
  const node = watchers.nodes[Number(wanted) - 1] ?? watchers.nodes.find((n) => n.id === wanted.toLowerCase());
  if (!node) throw new Error(fill(t(S.vpnUnknown), { id: wanted }));
  if (game.relay(node.id) === 'watched') throw new Error(fill(t(S.vpnWatched), { id: node.id, ip: node.ip, n: TRACE.wrong }));
  return `${fill(t(S.vpnDone), { id: node.id, ip: node.ip })}\n${fill(t(S.vpnLine), { line: line() })}`;
}

function each(args: string[]): string {
  const [list, ...rest] = args;
  const text = rest.join(' ');
  if (!list || !text.includes('FUZZ')) throw new Error('usage: each 00..99 TEXT with the word FUZZ');
  const values = tries(list);
  if (values.length * text.length > 60000) throw new Error('each: that would be too long');
  return values.map((v) => text.replaceAll('FUZZ', v)).join(' ');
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
  if (args[0] === 'crack' && args[1]) {
    const token = decodeJwt(args[1].replace(/^Bearer\s+/i, ''));
    if (!token) throw new Error('jwt: this is not a token');
    if (token.header.alg !== 'HS256') throw new Error('jwt: only HS256 can be cracked with a word list');
    const key = WORDS.find((w) => hs256(token.signed, w) === token.signature);
    if (key === undefined) throw new Error(`jwt: none of ${WORDS.length} common keys fits`);
    return `key found: ${key}`;
  }
  throw new Error("usage: jwt decode TOKEN | jwt crack TOKEN | jwt sign '{\"alg\":...}' '{...}' [KEY]");
}

function bytes(args: string[]): number[] {
  const b = fromHex(args.join(''));
  if (!b) throw new Error('expected bytes in hex, for example: a5 0c 01');
  return b;
}

/** Runs one line and returns what to print. Throws Error with a readable message. */
/** A Russian keyboard has a letter that looks just like the M in M-16. */
export const latinM = (s: string) => s.replace(/\u041c(?=-\d\d)/g, 'M');

export function run(game: Game, line: string, nested = false): string {
  // Commands of the console itself may start with a slash, as in a chat.
  const plain = latinM(line).replace(/^\s*\/(?=[a-z])/, '');
  const out = exec(game, plain, nested);
  if (!game.quiet) game.note({ sent: plain.trim(), got: out });
  return out;
}

function exec(game: Game, line: string, nested: boolean): string {
  if (/^\s*fuzz\b/.test(line)) return fuzz(game, line);
  const sub = (inner: string) => run(game, inner, true).trim();
  const assign = /^\s*([A-Za-z_]\w*)=([\s\S]*)$/.exec(line);
  if (assign) {
    game.vars[assign[1]] = words(assign[2], game.vars, sub).join(' ');
    return '';
  }
  const [cmd, ...args] = words(line, game.vars, sub);
  switch (cmd) {
    case undefined:
      return '';
    case 'help':
      return t(HELP);
    case 'curl':
      return curl(game, args, nested);
    case 'together':
      return together(game, args);
    case 'each':
      return each(args);
    case 'jwt':
      return jwt(args);
    case 'route':
      return game.needs.map((n) => `${n.id}  ${n.axis}`).join('\n');
    case 'vpn':
      return vpn(game, args[0]);
    case 'cookies':
      return Object.entries(game.jar).map(([k, v]) => `${k}=${v}`).join('\n') || t(NO_COOKIES);
    case 'vars':
      return Object.entries(game.vars).map(([k, v]) => `${k}=${v}`).join('\n') || t(NO_VARS);
    case 'echo':
      return args.join(' ');
    case 'url':
      if (args[0] === 'encode') return encodeURIComponent(args.slice(1).join(' '));
      if (args[0] === 'decode') return decodeURIComponent(args.slice(1).join(' '));
      throw new Error('usage: url encode|decode TEXT');
    case 'b64': {
      const text = args.slice(1).join(' ');
      if (args[0] === 'encode') return b64encode(text);
      if (args[0] !== 'decode') throw new Error('usage: b64 encode|decode TEXT');
      const plain = b64decode(text);
      if (plain === null) throw new Error('b64: this is not base64');
      return plain;
    }
    case 'crc': {
      const sum = crc16(bytes(args));
      return toHex([sum >> 8, sum & 0xff]);
    }
    case 'xor': {
      if (args.length !== 2) throw new Error('usage: xor "a5 0c" "ce e0", each row in quotes');
      const [a, b] = [bytes([args[0]]), bytes([args[1]])];
      if (a.length !== b.length) throw new Error(`xor: ${a.length} bytes and ${b.length} bytes, need the same`);
      return toHex(xor(a, b));
    }
    case 'sniff':
      return game.sniff() ?? t(NO_BUS);
    case 'bus':
      if (args[0] !== 'send') throw new Error('usage: bus send HEX');
      return game.sendFrame(bytes(args.slice(1))) ?? t(NO_BUS);
    default:
      throw new Error(`${cmd}: unknown command, try /help`);
  }
}
