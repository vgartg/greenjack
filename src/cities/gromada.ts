import { CityMap } from '../city/map';
import { beside, box, type Point, ribbon, smooth } from '../city/shapes';
import { bonus } from '../missions/gromada/g1-bonus';
import { greeting } from '../missions/gromada/g2-greeting';
import { uniform } from '../missions/gromada/g3-uniform';
import { spelling } from '../missions/gromada/g4-spelling';
import { queue } from '../missions/gromada/g5-queue';
import { guard } from '../missions/gromada/g6-guard';
import { page } from '../missions/gromada/g7-page';
import { leap } from '../missions/gromada/g8-leap';
import type { City } from './types';

const RIVER: Point[] = [[41, -3], [40.6, 4], [41, 10], [40.5, 17], [40.8, 23], [40.4, 29], [40.6, 36]];

export const gromada: City = {
  id: 'gromada',
  name: { en: 'Gromada', ru: 'Громада' },
  about: {
    en: 'A city that never goes to bed: towers, lorries, motorcycles. Four roundabouts without lights, one-way streets, and an avenue with four lanes each way, where somebody always breaks down.',
    ru: 'Город, который не ложится спать: башни, фуры, мотоциклы. Четыре кольца без светофоров, односторонние улицы и проспект по четыре полосы в каждую сторону, на котором вечно кто-то ломается.',
  },
  after: 'yasen',
  map: new CityMap({
    cols: [4.5, 11, 17.5, 24, 30.5, 37, 45.1],
    rows: [4, 10, 16.5, 22.4, 27.9],
    avenues: { W1: 2, W2: 2, W4: 2, N5: 2, N6: 4 },
    // Three bridges, and no more room between the towers on the bank.
    missing: ['M-06:M-07', 'M-13:M-14'],
    rounds: ['M-11', 'M-16', 'M-20', 'M-25'],
    lorries: true,
    oneway: ['N2:M-03', 'M-03:M-10', 'M-10:M-17', 'M-17:M-24', 'M-24:M-31', 'M-31:S2', 'S4:M-33', 'M-33:M-26', 'M-26:M-19', 'M-19:M-12', 'M-12:M-05', 'M-05:N4'],
    mishaps: true,
  }),
  look: {
    light: 'night',
    land: [205, 9, 52],
    areas: [
      { kind: 'water', shape: smooth(ribbon(RIVER, 2.8)) },
      { kind: 'park', shape: smooth([[6, 23.9], [9.5, 23.8], [9.6, 25.5], [5.9, 25.5]]) },
      { kind: 'paved', shape: box(25.5, 11.5, 29, 15) },
      { kind: 'park', shape: smooth([[48.5, 11.6], [50.8, 11.5], [50.8, 21.6], [48.4, 21.5]]) },
    ],
    style: 'towers',
    zones: [
      { box: [0, 0, 9.5, 15], style: 'offices' },
      { box: [43.5, 0, 51, 33], style: 'slabs' },
      { box: [0, 25, 16, 33], style: 'slabs' },
      { box: [32, 25, 40, 33], style: 'sheds' },
    ],
    landmarks: [
      { kind: 'skyscraper', x: 27, y: 13.3 },
      { kind: 'bank', x: 14.25, y: 6.8 },
      { kind: 'theatre', x: 20.75, y: 19.6, paint: '#7c4a86' },
      { kind: 'ferris', x: 7.75, y: 13.1 },
      { kind: 'police', x: 33.6, y: 7 },
      { kind: 'station', x: 33.9, y: 19.4 },
    ],
    ships: [
      { kind: 'boat', paint: '#e6e0c8', line: beside(RIVER, 0.6), start: 0.2 },
      { kind: 'boat', paint: '#c1483a', line: beside(RIVER, -0.6).reverse(), start: 0.7 },
    ],
    labels: [
      { x: 27.25, y: 11.9, text: { en: 'ARCHIVE', ru: 'АРХИВ' } },
      { x: 14.25, y: 8.5, text: { en: 'CITY HALL', ru: 'МЭРИЯ' } },
      { x: 7.75, y: 24.6, text: { en: 'POND PARK', ru: 'ПРУДЫ' } },
      { x: 33.75, y: 8.3, text: { en: 'POLICE', ru: 'ПОЛИЦИЯ' } },
      { x: 33.9, y: 20.9, text: { en: 'CENTRAL', ru: 'ВОКЗАЛ' } },
    ],
    seed: 23,
  },
  missions: [bonus, greeting, uniform, spelling, queue, guard, page, leap],
};
