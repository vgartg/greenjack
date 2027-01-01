import { load, store } from '../storage';

export type Lang = 'en' | 'ru';
export type Text = Record<Lang, string>;

/** English for everybody who has not asked for Russian. */
let lang: Lang = load('lang') === 'ru' ? 'ru' : 'en';

export const getLang = () => lang;

export function setLang(next: Lang) {
  lang = next;
  store('lang', next);
}

export const t = (text: Text) => text[lang];
