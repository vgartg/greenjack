import { CityMap } from '../city/map';
import { ribbon, smooth } from '../city/shapes';
import { blackout } from '../missions/zaton/d4-blackout';
import { boards } from '../missions/zaton/d1-boards';
import { crossing } from '../missions/zaton/d3-crossing';
import { doors } from '../missions/zaton/d6-doors';
import { everything } from '../missions/zaton/d10-everything';
import { factory } from '../missions/zaton/d7-factory';
import { radio } from '../missions/zaton/d2-radio';
import { rubbish } from '../missions/zaton/d5-rubbish';
import { shift } from '../missions/zaton/d8-shift';
import { threeWays } from '../missions/zaton/d9-three-ways';
import type { City } from './types';

export const zaton: City = {
  id: 'zaton',
  name: { en: 'Zaton', ru: 'Затон' },
  about: {
    en: 'A river port in autumn. Not only the lights are online here: road boards, bridges, a substation, even the rubbish trucks.',
    ru: 'Речной порт осенью. К сети здесь подключены не только светофоры: табло, мосты, подстанция и даже мусоровозы.',
  },
  after: 'zlatov',
  map: new CityMap({
    cols: [5, 13, 20, 29, 37, 46],
    rows: [4, 10, 19, 24, 29],
    // Three drawbridges over the river.
    missing: ['J07-J13', 'J09-J15', 'J11-J17'],
  }),
  look: {
    light: 'day',
    land: [58, 26, 58],
    areas: [
      { kind: 'water', shape: smooth(ribbon([[-4, 14.9], [4, 14.6], [13, 14.5], [21, 14.8], [29, 14.5], [38, 14.3], [46, 14.5], [55, 14.8]], 3)) },
      { kind: 'park', shape: smooth([[21.5, 5.6], [27.6, 5.5], [27.7, 8.4], [21.4, 8.5]]) },
      { kind: 'park', shape: smooth([[38.6, 25.5], [44.6, 25.4], [44.6, 27.6], [38.5, 27.6]]) },
    ],
    style: 'old',
    zones: [
      { box: [30, 0, 51, 9], style: 'offices' },
      { box: [0, 20, 19, 33], style: 'houses' },
      { box: [30, 16, 51, 33], style: 'slabs' },
      { box: [0, 11, 51, 18], style: 'sheds' },
    ],
    landmarks: [
      { kind: 'ship', x: 21, y: 14.8, paint: '#2f5a6d' },
      { kind: 'boat', x: 8.6, y: 14.2, turn: 2, paint: '#c9a13b' },
      { kind: 'boat', x: 39.5, y: 14.8, paint: '#b4432f' },
      { kind: 'church', x: 9, y: 7 },
      { kind: 'fountain', x: 26, y: 7 },
      { kind: 'police', x: 33, y: 7 },
      { kind: 'theatre', x: 24.5, y: 21.4, paint: '#8d5b73' },
    ],
    labels: [
      { x: 23.4, y: 7, text: { en: 'BIRCHES', ru: 'БЕРЁЗКИ' } },
      { x: 33, y: 8.4, text: { en: 'POLICE', ru: 'ПОЛИЦИЯ' } },
      { x: 24.5, y: 22.8, text: { en: 'CIRCUS', ru: 'ЦИРК' } },
      { x: 41.5, y: 26.5, text: { en: 'ORCHARD', ru: 'САД' } },
    ],
    seed: 23,
  },
  missions: [boards, radio, crossing, blackout, rubbish, doors, factory, shift, threeWays, everything],
};
