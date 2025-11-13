export type Lang = 'en' | 'ru';
export type Text = Record<Lang, string>;

const KEY = 'green-wave.lang';

let lang: Lang = 'en';
try {
  const saved = localStorage.getItem(KEY);
  if (saved === 'en' || saved === 'ru') lang = saved;
  else if (/^(ru|be|uk|kk)/i.test(navigator.language)) lang = 'ru';
} catch {
  /* no storage: stay with the default */
}

export const getLang = () => lang;

export function setLang(next: Lang) {
  lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* private mode */
  }
}

export const t = (text: Text) => text[lang];
