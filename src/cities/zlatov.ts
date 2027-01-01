import { CityMap } from '../city/map';
import { beside, box, type Point, ribbon, smooth } from '../city/shapes';
import { alarm } from '../missions/zlatov/z1-alarm';
import { postcard } from '../missions/zlatov/z3-postcard';
import { receipt } from '../missions/zlatov/z2-receipt';
import { vault } from '../missions/zlatov/z4-vault';
import { asterisk } from '../missions/zlatov/z5-asterisk';
import { cashvan } from '../missions/zlatov/z9-cashvan';
import { convoy } from '../missions/zlatov/z8-convoy';
import { double } from '../missions/zlatov/z7-double';
import { pileup } from '../missions/zlatov/z6-pileup';
import type { City } from './types';

const CANAL: Point[] = [[32.4, -3], [32.4, 5], [32, 11], [33, 17], [34.4, 23], [33.6, 29], [33.2, 36]];

export const zlatov: City = {
  id: 'zlatov',
  name: { en: 'Zlatov', ru: 'Златов' },
  about: {
    en: 'The capital at sunset, banks on every corner. The car is followed: open the road ahead and shut it behind.',
    ru: 'Столица на закате, банки на каждом углу. За машиной погоня: открывай дорогу впереди и закрывай позади.',
  },
  after: 'solonets',
  map: new CityMap({
    cols: [6, 15, 22, 27, 38, 45],
    rows: [4, 10, 17, 24, 29],
    mishaps: true,
    avenues: { W1: 2, W2: 2, N0: 3, N1: 2, N5: 2 },
    // Three bridges over the canal and no more.
    missing: ['M-19:M-25', 'M-21:M-27', 'M-04:M-05', 'M-28:M-29'],
  }),
  look: {
    light: 'dusk',
    land: [48, 20, 58],
    areas: [
      { kind: 'water', shape: smooth(ribbon(CANAL, 3)) },
      { kind: 'park', shape: smooth([[7.5, 18.5], [13.6, 18.4], [13.8, 23.6], [7.4, 23.7]]) },
      { kind: 'paved', shape: box(23.3, 5.4, 25.7, 8.6) },
    ],
    style: 'offices',
    zones: [
      { box: [0, 11, 21, 16], style: 'old' },
      { box: [0, 26, 51, 33], style: 'old' },
      { box: [39, 18, 51, 24], style: 'slabs' },
      { box: [16, 18, 26, 24], style: 'slabs' },
    ],
    landmarks: [
      { kind: 'bank', x: 10.5, y: 6.8 },
      { kind: 'theatre', x: 10.5, y: 12.9, paint: '#a5583f' },
      { kind: 'police', x: 41.5, y: 12.8 },
      { kind: 'station', x: 41.2, y: 20 },
      { kind: 'fountain', x: 24.5, y: 7 },
      { kind: 'ferris', x: 10.5, y: 20.4 },
    ],
    ships: [
      { kind: 'boat', paint: '#d8c069', line: beside(CANAL, 0.65), start: 0.35 },
      { kind: 'boat', paint: '#8d5b73', line: beside(CANAL, -0.65).reverse(), start: 0.6 },
    ],
    labels: [
      { x: 10.5, y: 8.6, text: { en: 'EXCHANGE', ru: 'БИРЖА' } },
      { x: 10.5, y: 15.3, text: { en: 'OPERA', ru: 'ОПЕРА' } },
      { x: 41.5, y: 14.8, text: { en: 'POLICE', ru: 'ПОЛИЦИЯ' } },
      { x: 10.5, y: 23, text: { en: 'FUNFAIR', ru: 'АТТРАКЦИОНЫ' } },
      { x: 41.5, y: 22.9, text: { en: 'STATION', ru: 'ВОКЗАЛ' } },
    ],
    seed: 9,
  },
  missions: [alarm, asterisk, pileup, receipt, double, postcard, cashvan, convoy, vault],
};
