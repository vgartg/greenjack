import { CityMap } from '../city/map';
import { beside, type Point, ribbon, smooth } from '../city/shapes';
import { ambulance } from '../missions/veresk/m6-ambulance';
import { badge } from '../missions/veresk/m5-badge';
import { cabinet } from '../missions/veresk/m1-cabinet';
import { camera } from '../missions/veresk/m7-camera';
import { dayShift } from '../missions/veresk/m0-day-shift';
import { folder } from '../missions/veresk/m9-folder';
import { login } from '../missions/veresk/m4-login';
import { neighbour } from '../missions/veresk/m2-neighbour';
import { night } from '../missions/veresk/m8-night';
import { promotion } from '../missions/veresk/m3-promotion';
import type { City } from './types';

const RIVER: Point[] = [[28.6, -3], [29.2, 3], [28.4, 9], [27.6, 14], [28.6, 19], [29.6, 24], [28.8, 30], [28.4, 36]];

export const veresk: City = {
  id: 'veresk',
  name: { en: 'Veresk', ru: 'Вереск' },
  about: {
    en: 'A town on a river with the most common holes, one per mission.',
    ru: 'Город на реке. Здесь самые частые дыры, по одной на миссию.',
  },
  map: new CityMap({
    lorries: true,
    cols: [5, 12, 18, 25, 33, 39, 46],
    rows: [4, 11, 16, 23, 29],
    // Two river crossings, the park, two dead ends.
    missing: ['M-11:M-12', 'M-25:M-26', 'M-23:M-24', 'M-27:M-34', 'M-03:M-10'],
  }),
  look: {
    light: 'day',
    land: [88, 22, 63],
    areas: [
      {
        kind: 'water',
        shape: smooth(ribbon(RIVER, 3.6)),
      },
      { kind: 'park', shape: smooth([[13.2, 17.4], [16.6, 17.2], [16.9, 22], [16.7, 27.6], [13.4, 27.7], [13.1, 22]]) },
      { kind: 'park', shape: smooth([[34.4, 24.4], [38, 24.3], [44.7, 24.6], [44.6, 27.6], [38, 27.7], [34.3, 27.5]]) },
    ],
    style: 'old',
    zones: [
      { box: [19, 0, 27, 10.5], style: 'slabs' },
      { box: [31, 0, 51, 10.5], style: 'offices' },
      { box: [31, 12, 51, 22.5], style: 'houses' },
      { box: [0, 17, 12, 33], style: 'houses' },
      { box: [33, 28, 51, 33], style: 'sheds' },
    ],
    landmarks: [
      { kind: 'church', x: 8.5, y: 7.4 },
      { kind: 'theatre', x: 42.5, y: 7.4, paint: '#b98b5e' },
      { kind: 'stadium', x: 21.5, y: 26 },
      { kind: 'fountain', x: 15, y: 20.5 },
      { kind: 'hospital', x: 36, y: 13.6 },
      { kind: 'ferris', x: 36.6, y: 26 },
    ],
    ships: [
      { kind: 'boat', line: beside(RIVER, 0.8), start: 0.42 },
      { kind: 'boat', paint: '#d8a93b', line: beside(RIVER, 0.8), start: 0.9 },
      { kind: 'boat', paint: '#b4432f', line: beside(RIVER, -0.8).reverse(), start: 0.3 },
    ],
    labels: [
      { x: 21.5, y: 9.6, text: { en: 'NORTH GATE', ru: 'СЕВЕРНЫЕ ВОРОТА' } },
      { x: 8.5, y: 14.6, text: { en: 'OLD TOWN', ru: 'СТАРЫЙ ГОРОД' } },
      { x: 15, y: 26.4, text: { en: 'HEATHER PARK', ru: 'ПАРК' } },
      { x: 42.5, y: 9.7, text: { en: 'MUSEUM', ru: 'МУЗЕЙ' } },
      { x: 42.5, y: 14.6, text: { en: 'HARBOUR ST', ru: 'ПОРТОВАЯ' } },
      { x: 42, y: 26.9, text: { en: 'FAIRGROUND', ru: 'ЯРМАРКА' } },
    ],
    seed: 12,
  },
  missions: [dayShift, cabinet, neighbour, folder, promotion, login, badge, ambulance, camera, night],
};
