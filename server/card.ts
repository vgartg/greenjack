import { cityOf, missions } from '../src/cities';
import { lamps } from '../src/marks';
import type { StoredLevel, User } from './store';

/** What a messenger shows under a link. */
export interface CardText {
  title?: string;
  about?: string;
  /** A picture in `public/og`. */
  picture?: string;
  /** The address of the page itself. */
  address: string;
}

/** Nobody says which language the reader of a link speaks. The words on the card go by the words of the player. */
const isRussian = (s: string) => /[а-яё]/i.test(s);

export function levelCard({ slug, level, author, wins }: StoredLevel): CardText {
  const ru = isRussian(level.title + level.brief);
  const by = author ? (ru ? `Миссия игрока ${author}.` : `A mission by ${author}.`) : '';
  const won = wins ? (ru ? ` Прошли: ${wins}.` : ` Got through: ${wins}.`) : '';
  return { title: `${level.title} · Greenjack`, about: `${level.brief} ${by}${won}`.trim(), picture: level.town, address: `/m/${slug}` };
}

const PICTURES = new Set(['kremen', 'polyn', 'solonets', 'veresk', 'yasen', 'zarnitsa', 'zaton', 'zlatov']);

/** A mission of the game. Its weakness stays a secret here as well. */
export function missionCard(id: string): CardText {
  const m = missions.find((x) => x.id === id)!;
  const city = cityOf(m);
  return { title: `${m.title.en} · Greenjack`, about: m.brief.en, picture: PICTURES.has(city.id) ? city.id : undefined, address: `/go/${id}` };
}

export function playerCard({ name, handle, proofs, awards }: User): CardText {
  const lit = missions.filter((m) => Object.hasOwn(proofs, m.id)).flatMap((m) => lamps(proofs[m.id], m)).filter(Boolean).length;
  const all = missions.length * 3;
  const n = Object.keys(awards).length;
  return {
    title: `${name} · Greenjack`,
    about: isRussian(name) ? `Ламп: ${lit} из ${all}, достижений: ${n}. Тренажёр по веб-безопасности: взломай светофоры и проведи машину.` : `${lit} of ${all} lamps, awards: ${n}. A web security training game: hack the lights and bring the car home.`,
    address: `/p/${handle}`,
  };
}

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Puts other words into the head of the page. Everything from outside is escaped, and nothing else is touched. */
export function cardPage(index: string) {
  // The page is one folder deeper than its files think.
  const page = index.replace(/(src|href)="\.\//g, '$1="/');
  const set = (html: string, name: string, value?: string) => (value ? html.replace(new RegExp(`(<meta (?:property|name)="${name}" content=")[^"]*`), (_, head: string) => head + safe(value)) : html);
  const site = /property="og:url" content="(https?:\/\/[^/"]+)/.exec(index)?.[1] ?? '';
  return ({ title, about, picture, address }: CardText) => {
    let html = set(page, 'og:title', title);
    html = set(html, 'og:description', about);
    html = set(html, 'og:image', picture && `${site}/og/${picture}.jpg`);
    return set(html, 'og:url', site + address);
  };
}
