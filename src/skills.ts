import { missions } from './cities';
import type { Mission } from './missions/types';
import type { Text } from './ui/i18n';

export interface Skill {
  id: string;
  name: Text;
  /** In one line: what to look for. */
  about: Text;
  cwe: number[];
}

/** Kinds of holes, by what goes wrong and not by the letter of the catalogue. */
export const skills: Skill[] = [
  {
    id: 'rights',
    name: { en: 'Whose is it', ru: 'Чужие права' },
    about: { en: 'The server does not ask who may do this', ru: 'Сервер не спрашивает, кому это можно' },
    cwe: [639, 862, 915, 650, 602, 41, 693, 841, 636, 178, 647, 287],
  },
  {
    id: 'sql',
    name: { en: 'Database queries', ru: 'Запросы к базе' },
    about: { en: 'A value becomes a part of the query', ru: 'Значение становится частью запроса' },
    cwe: [89, 943, 90, 643],
  },
  {
    id: 'text',
    name: { en: 'Text that gets run', ru: 'Текст вместо команды' },
    about: { en: 'Shells, templates, XML, uploads, pages and logs take data for orders', ru: 'Шелл, шаблоны, XML, загрузки, страницы и журналы принимают данные за приказ' },
    cwe: [78, 95, 1336, 611, 79, 117, 1321, 434, 502, 93],
  },
  {
    id: 'trust',
    name: { en: 'Taking your word', ru: 'Вера на слово' },
    about: { en: 'Headers, cookies and links are written by the visitor', ru: 'Заголовки, cookie и ссылки пишет сам гость' },
    cwe: [290, 565, 352, 235, 436, 601, 293, 1025, 1284, 1339, 942, 807, 384, 472, 444],
  },
  {
    id: 'guess',
    name: { en: 'Passwords and codes', ru: 'Пароли и коды' },
    about: { en: 'What can be guessed or counted through', ru: 'То, что можно угадать или перебрать' },
    cwe: [307, 1391, 1392, 308, 340, 640, 203, 836, 613, 208],
  },
  {
    id: 'sign',
    name: { en: 'Signatures and keys', ru: 'Подписи и ключи' },
    about: { en: 'A seal nobody checks, or checks badly', ru: 'Печать, которую не проверяют или проверяют плохо' },
    cwe: [347, 345, 323, 294, 326, 441, 494],
  },
  {
    id: 'leaks',
    name: { en: 'Things left lying about', ru: 'Забытое на виду' },
    about: { en: 'Backups, logs, old versions and talkative errors', ru: 'Копии, журналы, старые версии и болтливые ошибки' },
    cwe: [530, 532, 598, 209, 215, 256, 522, 1059, 548, 527, 201, 497],
  },
  {
    id: 'inside',
    name: { en: 'The server as a guide', ru: 'Сервер-проводник' },
    about: { en: 'It fetches an address or a file for you', ru: 'Он сам приносит адрес или файл по просьбе' },
    cwe: [918, 22],
  },
  {
    id: 'limits',
    name: { en: 'Past the edge', ru: 'За краем' },
    about: { en: 'A number runs out, a check runs out of time', ru: 'У числа кончается место, у проверки — время' },
    cwe: [191, 1333],
  },
  {
    id: 'modern',
    name: { en: 'New kinds of trouble', ru: 'Свежие беды' },
    about: { en: 'AI helpers, batches, races, caches and packages', ru: 'ИИ-помощники, пачки запросов, гонки, кэши и пакеты' },
    cwe: [1427, 799, 362, 524, 349, 427],
  },
];

/** Every hole of a mission: all links of a chain and all ways. */
export const holesOf = (m: Mission): number[] => [
  ...new Set([...(m.chain ?? (m.weakness ? [m.weakness] : [])), ...(m.ways?.map((w) => w.weakness) ?? [])].map((w) => w.cwe)),
];

export const missionsOf = (skill: Skill, list = missions): Mission[] => list.filter((m) => holesOf(m).some((id) => skill.cwe.includes(id)));
