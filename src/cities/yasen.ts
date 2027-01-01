import { CityMap } from '../city/map';
import { smooth } from '../city/shapes';
import { badge } from '../missions/yasen/y7-badge';
import { blind } from '../missions/yasen/y6-blind';
import { bread } from '../missions/yasen/y5-bread';
import { eyes } from '../missions/yasen/y2-eyes';
import { list } from '../missions/yasen/y4-list';
import { points } from '../missions/yasen/y3-points';
import { posts } from '../missions/yasen/y1-posts';
import type { City } from './types';

export const yasen: City = {
  id: 'yasen',
  name: { en: 'Yasen', ru: 'Ясень' },
  about: {
    en: 'An old town with streets for people on foot, a tram on the grass and a camera on every second corner. What is forbidden here is done with things: posts, points, lenses. And every thing has an address.',
    ru: 'Старый город: пешеходные улицы, трамвай по траве и камера на каждом втором углу. Запрещают здесь не знаки, а вещи: столбики, стрелки, объективы. И у каждой вещи есть адрес в сети.',
  },
  after: 'polyn',
  map: new CityMap({
    cols: [5, 13, 21, 30, 38, 46],
    rows: [4, 10.5, 16.5, 23, 29],
    // The town hall square and the park.
    missing: ['M-09:M-10', 'M-19:M-25'],
  }),
  walks: [
    { id: 'K1', street: 'M-08:M-09' },
    { id: 'K2', street: 'M-21:M-22' },
    { id: 'K3', street: 'M-05:M-11' },
  ],
  rails: {
    line: ['W2', 'M-13', 'M-14', 'M-15', 'M-16', 'M-17', 'M-18', 'E2'],
    points: [
      { id: 'Y1', at: 'M-15', to: 'M-21' },
      { id: 'Y2', at: 'M-16', to: 'M-10' },
      { id: 'Y3', at: 'M-17', to: 'M-23' },
    ],
  },
  look: {
    light: 'dusk',
    land: [88, 20, 60],
    areas: [
      { kind: 'paved', shape: smooth([[22.4, 5.5], [28.6, 5.4], [28.7, 15], [22.3, 15.1]]) },
      { kind: 'park', shape: smooth([[6.5, 24.5], [11.5, 24.4], [11.6, 27.6], [6.4, 27.6]]) },
      { kind: 'park', shape: smooth([[0.4, 24.4], [3.5, 24.5], [3.5, 31.8], [0.3, 32]]) },
      { kind: 'park', shape: smooth([[39.6, 18.2], [44.4, 18.1], [44.5, 21.3], [39.5, 21.4]]) },
    ],
    style: 'old',
    zones: [
      { box: [40, 0, 51, 15], style: 'houses' },
      { box: [32, 25, 51, 33], style: 'slabs' },
      { box: [0, 0, 11, 9], style: 'houses' },
    ],
    landmarks: [
      { kind: 'fountain', x: 25.5, y: 12.6 },
      { kind: 'theatre', x: 25.5, y: 7.6, paint: '#9b5a4a' },
      { kind: 'church', x: 17, y: 20 },
      { kind: 'station', x: 9, y: 19.8 },
      { kind: 'bank', x: 34, y: 13.4 },
    ],
    ships: [],
    labels: [
      { x: 25.5, y: 10.2, text: { en: 'TOWN HALL', ru: 'РАТУША' } },
      { x: 9, y: 26, text: { en: 'ASH PARK', ru: 'ЯСЕНЕВЫЙ ПАРК' } },
      { x: 42, y: 19.8, text: { en: 'BOTANIC', ru: 'БОТАНИКА' } },
      { x: 34, y: 20.6, text: { en: 'TANNERS', ru: 'КОЖЕВНИКИ' } },
    ],
    seed: 71,
  },
  missions: [posts, eyes, points, list, bread, blind, badge],
};
