/** What is wrong with a text that others are going to read. */
export type Fault = 'chars' | 'link' | 'contact' | 'rude';

/** Letters of two alphabets, digits and plain punctuation. No braces: in a mission they mark commands. */
const PLAIN = /^[A-Za-zА-Яа-яЁё0-9 .,!?:;'"«»„“”’()\-–—…%№+/&]*$/u;
const LINK = /:\/\/|\bwww\b|\b[a-zа-я0-9-]{2,}\s*(?:\.|\(dot\)|\bточка\b)\s*(?:ru|com|net|org|io|me|su|info|biz|shop|site|online|xyz|top|club|gg|cc|dev|app|link|рф|рус)\b|\bt\.me\b|\bbit\.ly\b/iu;
const CONTACT = /@|(?:\d[\s().-]*){7,}|\b(?:telegram|whatsapp|viber|discord|skype)\b|телеграм|вотсап|ватсап|вайбер|дискорд|\bтг\b/iu;

/** Roots, looked for after the disguise is off. Each stands where a word can begin. */
const RUDE = [
  // Russian
  '(?:на|по|о|а|ни|до|за|от)?ху[йеяию](?!д)',
  '(?:[а-я]{0,4})пизд',
  '(?:за|на|до|вы|у|от|по|про|разъ|объ|подъ|съ|въ|долбо|мозго)?еб[аеиулнщ]',
  'бля(?:д|т|$)',
  'муд(?:ак|ил|озв)',
  'пид[оа]р',
  'педик(?!юр)',
  'гандон',
  'залуп',
  'шлюх',
  'сук(?:а|и|у|ин)(?:$|[^а-я])',
  'дроч',
  'жид(?:ы|ов|а|$)',
  'чурк[аи]',
  'хач[аи]?(?:$|[^а-я])',
  'нигер(?!и)',
  'гитлер',
  'зиг хайл',
  // English
  'f+u+c*k',
  'sh[i1]t',
  'cunt',
  'bitch',
  'whore',
  'slut',
  'nigg',
  'fag(?:g|$|[^a-z])',
  'kike',
  'rap(?:e|ist)(?:$|[^a-z])',
  'dick(?:$|[^a-z])',
  'heil',
  'hitler',
];
const WORD = new RegExp(`(?:^|[^a-zа-я])(?:${RUDE.join('|')})`, 'u');

const TO_CYRILLIC: Record<string, string> = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', u: 'и', n: 'п', g: 'д', '0': 'о', '3': 'з', '4': 'ч', '6': 'б', '@': 'а' };
const TO_LATIN: Record<string, string> = { а: 'a', в: 'b', с: 'c', е: 'e', н: 'h', к: 'k', м: 'm', о: 'o', р: 'p', т: 't', х: 'x', у: 'y', и: 'u', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '@': 'a', $: 's' };
/** Russian words written with Latin letters by their sound. */
const SOUNDS = /\b(?:na|po)?(?:hu[yijeia]|xu[yijeia])(?![a-z]*(?:ma|ge|nt))|\b\w{0,4}pi[sz]d|\b(?:za|na|vy|u|ot|po)?[yj]?eba[tlnk]|\bbl[iy]?a[dt]\b|\bsu[kc]h?ka?\b(?=.*\b(?:ty|vse)\b)|\bmudak|\bpid[oa]r/;

function isRude(text: string): boolean {
  const low = text.normalize('NFKC').toLowerCase().replaceAll('ё', 'е');
  const swap = (table: Record<string, string>) => [...low].map((c) => table[c] ?? c).join('');
  return [low, swap(TO_CYRILLIC), swap(TO_LATIN)].some((s) => {
    // «х у й» and «х.у.й» are one word, «хууууй» is a short one.
    const joined = s.replace(/(?<=(?:^|[^a-zа-я])[a-zа-я])[\s._*-]+(?=[a-zа-я](?:[^a-zа-я]|$))/gu, '');
    return [s, joined, joined.replace(/(.)\1+/gu, '$1'), s.replace(/[._*-]/g, '')].some((x) => WORD.test(x) || SOUNDS.test(x));
  });
}

export function faultOf(text: string): Fault | null {
  if (!PLAIN.test(text)) return CONTACT.test(text) ? 'contact' : 'chars';
  if (LINK.test(text)) return 'link';
  if (CONTACT.test(text)) return 'contact';
  return isRude(text) ? 'rude' : null;
}

/** A name others will see. Which letters it may have is checked elsewhere. */
export const isRudeName = (name: string) => isRude(name.replace(/[_.\-\d]+/g, ' ')) || isRude(name);
