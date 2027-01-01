import type { Text } from '../ui/i18n';

const DAY = 86400000;
/** Marks older than this are forgotten. */
const KEPT = 14;

/** Days since 1970 by Greenwich: one shift for the whole world. */
export const today = (now = Date.now()) => Math.floor(now / DAY);
export const endOf = (day: number) => (day + 1) * DAY;
export const dayId = (day: number) => `day-${day}`;
export const dayOf = (id: string) => (/^day-\d{5}$/.test(id) ? Number(id.slice(4)) : null);

/** Is this the mission of a day not long ago? */
export function isRecent(id: string, now = Date.now()): boolean {
  const day = dayOf(id);
  // A clock that runs ahead is no reason to lose a mark.
  return day !== null && day <= today(now) + 1 && day > today(now) - KEPT;
}

const date = (day: number, lang: string) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day * DAY);
export const dateOf = (day: number): Text => ({ en: date(day, 'en-GB'), ru: date(day, 'ru-RU') });
export const dayOfMonth = (day: number) => new Date(day * DAY).getUTCDate();
