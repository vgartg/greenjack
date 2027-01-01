import { CityMap } from '../city/map';
import { box, smooth } from '../city/shapes';
import { backup } from '../missions/solonets/s1-backup';
import { header } from '../missions/solonets/s2-header';
import { cookie } from '../missions/solonets/s3-cookie';
import { pin } from '../missions/solonets/s4-pin';
import { operatorQuery } from '../missions/solonets/s5-operator';
import { ping } from '../missions/solonets/s6-ping';
import { letter } from '../missions/solonets/s7-letter';
import { weakKey } from '../missions/solonets/s8-weak-key';
import { prototype } from '../missions/solonets/s9-prototype';
import { referer } from '../missions/solonets/s10-referer';
import type { City } from './types';

export const solonets: City = {
  id: 'solonets',
  name: { en: 'Solonets', ru: 'Солонец' },
  about: {
    en: 'A port by the salt lakes. Still one hole at a time, but quieter ones: you will need new tools.',
    ru: 'Порт у солёных озёр. Дыра по-прежнему одна, но не на виду: понадобятся новые инструменты.',
  },
  after: 'veresk',
  map: new CityMap({
    lorries: true,
    cols: [4, 10, 17, 24, 31, 38, 46],
    rows: [5, 12, 18, 25],
    gone: ['M-04'],
    missing: ['M-13:M-20'],
    closed: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'N3'],
  }),
  look: {
    light: 'day',
    land: [46, 34, 71],
    areas: [
      { kind: 'sand', shape: smooth([[-3, 26.9], [8, 27.2], [19, 27.4], [30, 26.9], [42, 27.3], [54, 26.8], [54, 36], [-3, 36]]) },
      {
        kind: 'water',
        shape: smooth([[-4, 28.6], [6, 28.1], [14, 29], [22, 28.4], [32.2, 28], [32.8, 21.6], [36.4, 21.4], [36.9, 27.8], [44, 28.7], [56, 28], [56, 38], [-4, 38]]),
      },
      { kind: 'park', shape: smooth([[18.6, 6.8], [24, 6.5], [29.4, 6.8], [29.6, 10.2], [24, 10.5], [18.5, 10.3]]) },
      { kind: 'paved', shape: box(39.2, 19.3, 44.8, 23.7) },
    ],
    style: 'old',
    zones: [
      { box: [39, 19, 45, 24], style: 'boxes' },
      { box: [39, 0, 51, 18], style: 'houses' },
      { box: [0, 0, 9, 11], style: 'empty' },
      { box: [32, 13, 38, 18], style: 'sheds' },
      { box: [18, 13, 30, 17], style: 'offices' },
    ],
    landmarks: [
      { kind: 'salt', x: 7, y: 7.6 },
      { kind: 'fountain', x: 21, y: 8.4 },
      { kind: 'lighthouse', x: 15.6, y: 28.3 },
      { kind: 'crane', x: 36.3, y: 23, turn: 2 },
      { kind: 'boat', x: 33.8, y: 22.3, turn: 3, paint: '#b4432f' },
      { kind: 'boat', x: 35.2, y: 22.5, turn: 3, paint: '#2f5a6d' },
      { kind: 'church', x: 13.5, y: 15 },
    ],
    ships: [
      { kind: 'ship', paint: '#2f5a6d', line: [[-5, 31.6], [56, 31.6]], start: 0.2 },
      { kind: 'ship', paint: '#3e4a42', line: [[-5, 31.6], [56, 31.6]], start: 0.75 },
      { kind: 'boat', line: [[55, 29.9], [-4, 29.9]], start: 0.5 },
      { kind: 'boat', paint: '#c9a13b', line: [[55, 29.9], [-4, 29.9]], start: 0.85 },
    ],
    labels: [
      { x: 7, y: 10.2, text: { en: 'SALT WORKS', ru: 'СОЛЕВАРНЯ' } },
      { x: 26, y: 8.4, text: { en: 'GARDEN', ru: 'ДЕНДРАРИЙ' } },
      { x: 42, y: 8.6, text: { en: 'HILL', ru: 'ГОРКА' } },
      { x: 13.5, y: 21.6, text: { en: 'FISH MARKET', ru: 'РЫБНЫЙ РЫНОК' } },
      { x: 42, y: 24, text: { en: 'CONTAINERS', ru: 'КОНТЕЙНЕРЫ' } },
    ],
    seed: 41,
  },
  missions: [backup, header, referer, cookie, pin, operatorQuery, ping, letter, weakKey, prototype],
};
