import { CityMap } from '../city/map';
import { smooth } from '../city/shapes';
import { detour } from '../missions/kremen/k1-detour';
import { directory } from '../missions/kremen/k2-directory';
import { timetable } from '../missions/kremen/k3-timetable';
import { reset } from '../missions/kremen/k4-reset';
import { diagnostics } from '../missions/kremen/k5-diagnostics';
import { keystream } from '../missions/kremen/k6-keystream';
import { transfer } from '../missions/kremen/k8-transfer';
import { mainBoard } from '../missions/kremen/k7-main-board';
import type { City } from './types';

export const kremen: City = {
  id: 'kremen',
  name: { en: 'Kremen', ru: 'Кремень' },
  about: {
    en: 'A mining town around a mountain, at night. No single hole is enough here: each mission is a chain.',
    ru: 'Горняцкий город вокруг горы, ночь. Одной дыры здесь мало: каждая миссия — цепочка.',
  },
  after: 'solonets',
  map: new CityMap({
    lorries: true,
    cols: [6, 14, 21, 30, 37, 45],
    rows: [4, 9, 15, 21, 28],
    mishaps: true,
    avenues: { W3: 2, W4: 2, N0: 2, N1: 2, N2: 3, N3: 2, N4: 2, N5: 2 },
    gone: ['M-09', 'M-15'],
    missing: ['M-08:M-10', 'M-14:M-16', 'M-03:M-21', 'M-19:M-25', 'M-23:M-29'],
  }),
  look: {
    light: 'night',
    land: [150, 14, 44],
    areas: [
      { kind: 'mountain', shape: smooth([[16, 6], [21, 5.2], [27.6, 6], [28.4, 12], [27.8, 18.6], [21, 19.4], [15.8, 18.4], [15.4, 12]]) },
      { kind: 'water', shape: smooth([[38.8, 23], [42, 22.6], [43.5, 24.4], [42.4, 26.4], [39.4, 26.2], [38.4, 24.6]]) },
      { kind: 'park', shape: smooth([[7.4, 22.6], [12.7, 22.5], [12.8, 26.6], [7.5, 26.7]]) },
    ],
    style: 'slabs',
    zones: [
      { box: [7, 5, 13, 8], style: 'empty' },
      { box: [38, 10, 45, 14], style: 'sheds' },
      { box: [22, 22, 29, 27], style: 'offices' },
      { box: [0, 10, 13, 21], style: 'houses' },
      { box: [31, 0, 51, 8], style: 'old' },
      { box: [38, 22, 51, 33], style: 'houses' },
    ],
    landmarks: [
      { kind: 'shaft', x: 9.6, y: 6.5 },
      { kind: 'chimney', x: 42.4, y: 11 },
      { kind: 'tanks', x: 40.3, y: 13 },
      { kind: 'station', x: 25.5, y: 23.6 },
      { kind: 'church', x: 33.5, y: 12.2 },
    ],
    labels: [
      { x: 11.6, y: 7.4, text: { en: 'MINE 2', ru: 'ШАХТА 2' } },
      { x: 21.5, y: 17.6, text: { en: 'MT KREMEN', ru: 'ГОРА КРЕМЕНЬ' } },
      { x: 41.6, y: 13.4, text: { en: 'SMELTER', ru: 'ПЛАВИЛЬНЯ' } },
      { x: 25.5, y: 26.2, text: { en: 'CENTRE', ru: 'ЦЕНТР' } },
      { x: 41, y: 24.5, text: { en: 'POND', ru: 'ПРУД' } },
    ],
    seed: 77,
  },
  missions: [detour, directory, timetable, reset, diagnostics, transfer, keystream, mainBoard],
};
