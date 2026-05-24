import { load, store } from '../storage';

export type Lang = 'en' | 'ru';
export type Text = Record<Lang, string>;

const saved = load('lang');
let lang: Lang = saved === 'en' || saved === 'ru' ? saved : /^(ru|be|uk|kk)/i.test(navigator.language) ? 'ru' : 'en';

export const getLang = () => lang;

export function setLang(next: Lang) {
  lang = next;
  store('lang', next);
}

export const t = (text: Text) => text[lang];
