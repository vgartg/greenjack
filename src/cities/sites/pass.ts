import { CityMap } from '../../city/map';
import { smooth } from '../../city/shapes';
import type { Site } from '../types';

/** The mountain pass above Kremen, snowed in. */
export const pass: Site = {
  id: 'pass',
  name: { en: 'The pass', ru: 'Перевал' },
  map: new CityMap({
    cols: [5, 13, 21, 30, 38, 46],
    rows: [4, 10, 16, 22, 29],
    gone: ['M-09', 'M-28'],
    missing: ['M-08:M-10', 'M-03:M-15', 'M-27:M-29', 'M-22:S3'],
  }),
  look: {
    light: 'night',
    snow: true,
    land: [208, 26, 78],
    areas: [
      { kind: 'mountain', shape: smooth([[15, 6], [21, 5.4], [28.4, 6], [28.6, 10], [28, 14.4], [21, 14.7], [14.8, 14.2], [14.6, 10]]) },
      { kind: 'mountain', shape: smooth([[23, 24], [30, 23.6], [36.4, 24.2], [36.8, 29], [36, 35], [30, 36], [23.4, 35], [22.6, 29]]) },
      { kind: 'water', shape: smooth([[40, 12], [43.6, 11.6], [44.4, 13.4], [42, 14.6], [39.8, 13.8]]) },
      { kind: 'park', shape: smooth([[6.6, 17.6], [11.6, 17.6], [11.7, 20.6], [6.5, 20.6]]) },
      { kind: 'park', shape: smooth([[39.6, 23.8], [44.6, 23.8], [44.6, 27.4], [39.5, 27.4]]) },
    ],
    style: 'houses',
    landmarks: [
      { kind: 'church', x: 34, y: 13 },
      { kind: 'station', x: 9, y: 25.4 },
    ],
    labels: [
      { x: 21.5, y: 13.4, text: { en: 'BIG KREMEN', ru: 'БОЛЬШОЙ КРЕМЕНЬ' } },
      { x: 30, y: 31.4, text: { en: 'LITTLE KREMEN', ru: 'МАЛЫЙ КРЕМЕНЬ' } },
      { x: 9, y: 27.5, text: { en: 'CABLE CAR', ru: 'КАНАТКА' } },
      { x: 17, y: 19, text: { en: 'SPRUCES', ru: 'ЕЛЬНИК' } },
    ],
    seed: 55,
  },
};
