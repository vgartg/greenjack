import { CityMap } from '../../city/map';
import { box } from '../../city/shapes';
import type { Site } from '../types';

/** The container terminal of Solonets. */
export const terminal: Site = {
  id: 'terminal',
  name: { en: 'Container terminal', ru: 'Контейнерный терминал' },
  map: new CityMap({
    cols: [5, 14, 23, 32, 40, 47],
    rows: [4, 10, 16, 23],
    gone: ['M-15', 'M-21'],
    missing: ['M-14:M-16'],
    closed: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'],
  }),
  look: {
    light: 'day',
    land: [38, 14, 62],
    areas: [
      { kind: 'paved', shape: box(-1, 11.2, 52, 26.4) },
      { kind: 'water', shape: [[-2, 26.4], [18, 26.4], [18, 29], [28, 29], [28, 26.4], [53, 26.4], [53, 35], [-2, 35]] },
    ],
    style: 'sheds',
    zones: [
      { box: [15, 11, 31, 22], style: 'boxes' },
      { box: [33, 17, 46, 22], style: 'boxes' },
      { box: [0, 17, 13, 22], style: 'boxes' },
      { box: [0, 0, 22, 9], style: 'old' },
      { box: [41, 0, 51, 15], style: 'houses' },
    ],
    landmarks: [
      { kind: 'crane', x: 9.4, y: 25.8, turn: 1 },
      { kind: 'crane', x: 34, y: 25.8, turn: 1 },
      { kind: 'crane', x: 37, y: 25.8, turn: 1 },
      { kind: 'ship', x: 8, y: 28.4, paint: '#2f5a6d' },
      { kind: 'ship', x: 35, y: 28.6, turn: 2, paint: '#b4432f' },
      { kind: 'tanks', x: 36, y: 13 },
    ],
    ships: [
      { kind: 'ship', paint: '#3e4a42', line: [[-5, 31.4], [56, 31.4]], start: 0.8 },
      { kind: 'boat', paint: '#c9a13b', line: [[-5, 31.4], [56, 31.4]], start: 0.4 },
    ],
    labels: [
      { x: 20.4, y: 21, text: { en: 'YARD A', ru: 'ПЛОЩАДКА А' } },
      { x: 9.5, y: 7, text: { en: 'CANTEEN', ru: 'СТОЛОВАЯ' } },
      { x: 43.4, y: 24.8, text: { en: 'BERTH 4', ru: 'ПРИЧАЛ 4' } },
    ],
    seed: 31,
  },
};
