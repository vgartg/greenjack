import { store } from '../storage';

/** Set by `public/theme.js` before the page is drawn. Dark is the usual one and has no mark. */
export const isLight = () => document.documentElement.dataset.theme === 'light';

/** The bar of a phone's browser takes the colour of the page. */
export function paintBar() {
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = getComputedStyle(document.documentElement).getPropertyValue('--desk').trim();
}

export function switchTheme() {
  if (isLight()) delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = 'light';
  store('theme', isLight() ? 'light' : '');
  paintBar();
}
