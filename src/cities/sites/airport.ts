import { CityMap } from '../../city/map';
import { box, smooth } from '../../city/shapes';
import type { Site } from '../types';

/** The road to Zlatov airport after dark. */
export const airport: Site = {
  id: 'airport',
  name: { en: 'Airport road', ru: 'Дорога в аэропорт' },
  map: new CityMap({
    cols: [6, 14, 22, 30, 38, 46],
    rows: [4, 10, 16, 23, 30],
    gone: ['M-10', 'M-22', 'M-23'],
    missing: ['M-21:M-24', 'M-16:M-28', 'M-17:M-29', 'M-04:M-16'],
  }),
  look: {
    light: 'night',
    land: [96, 16, 46],
    areas: [
      { kind: 'field', shape: box(23.3, 17.3, 44.7, 28.7) },
      { kind: 'paved', shape: box(24, 17.6, 40, 22.4) },
      { kind: 'park', shape: smooth([[7.4, 17.6], [12.6, 17.4], [12.7, 21.6], [7.3, 21.7]]) },
    ],
    style: 'offices',
    zones: [
      { box: [23, 17, 45, 29], style: 'empty' },
      { box: [0, 11, 13, 33], style: 'houses' },
      { box: [15, 17, 21, 29], style: 'sheds' },
      { box: [39, 0, 51, 15], style: 'slabs' },
    ],
    landmarks: [
      { kind: 'bank', x: 18, y: 12.8 },
      { kind: 'terminal', x: 29.6, y: 18.7 },
      { kind: 'plane', x: 27, y: 21.3, turn: 3 },
      { kind: 'plane', x: 32, y: 21.3, turn: 3, paint: '#c9574a' },
      { kind: 'plane', x: 37.4, y: 20.6 },
      { kind: 'runway', x: 34, y: 26 },
      { kind: 'fountain', x: 26.4, y: 7 },
    ],
    labels: [
      { x: 18, y: 14.7, text: { en: 'CASINO', ru: 'КАЗИНО' } },
      { x: 41.8, y: 18.7, text: { en: 'AIRPORT', ru: 'АЭРОПОРТ' } },
    ],
    seed: 63,
  },
};
