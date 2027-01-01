import { CityMap } from '../city/map';
import { type Point, smooth } from '../city/shapes';
import { baggage } from '../missions/polyn/p6-baggage';
import { change } from '../missions/polyn/p3-change';
import { customs } from '../missions/polyn/p7-customs';
import { guest } from '../missions/polyn/p4-guest';
import { plan } from '../missions/polyn/p5-plan';
import { signboard } from '../missions/polyn/p2-sign';
import { windows } from '../missions/polyn/p1-windows';
import { rolling } from '../missions/polyn/p8-rolling';
import type { City } from './types';

const POND: Point[] = [[14.2, 13.6], [17, 12.9], [19.8, 13.9], [20.3, 16.4], [18.7, 18.4], [15.7, 18.6], [13.8, 16.6]];

export const polyn: City = {
  id: 'polyn',
  name: { en: 'Polyn', ru: 'Полынь' },
  about: {
    en: 'A trading town in the steppe where every road costs money. Shops upload pictures, purses count hundredths, sites trust each other. The holes here hide in ordinary features.',
    ru: 'Торговый город в степи, где за каждую дорогу берут плату. Лавки загружают фото, кошельки считают сотые, сайты верят друг другу. Дыры здесь прячутся в самых обычных функциях.',
  },
  after: 'zarnitsa',
  map: new CityMap({
    cols: [5, 12, 22, 30, 39, 46],
    rows: [4, 11, 17, 24, 29],
    mishaps: true,
    avenues: { W1: 2, W2: 2, N0: 2, N1: 2, N2: 3, N3: 3, N4: 2, N5: 2 },
    // The bazaar, the pond and the container yard.
    missing: ['M-09:M-10', 'M-14:M-15', 'M-20:M-26'],
  }),
  look: {
    light: 'day',
    land: [44, 42, 64],
    areas: [
      { kind: 'water', shape: smooth(POND) },
      { kind: 'paved', shape: smooth([[23.5, 5.6], [28.6, 5.5], [28.7, 15.5], [23.4, 15.6]]) },
      { kind: 'field', shape: smooth([[31.5, 18.4], [37.6, 18.3], [37.7, 22.6], [31.4, 22.7]]) },
      { kind: 'sand', shape: smooth([[40.4, 12.4], [44.7, 12.3], [44.7, 15.7], [40.3, 15.7]]) },
    ],
    style: 'old',
    zones: [
      { box: [0, 25, 21, 33], style: 'boxes' },
      { box: [31, 0, 51, 10], style: 'houses' },
      { box: [40, 18, 51, 33], style: 'sheds' },
      { box: [23, 18, 29, 23], style: 'houses' },
    ],
    landmarks: [
      { kind: 'fountain', x: 26, y: 10.4 },
      { kind: 'theatre', x: 26, y: 7.3, paint: '#3f8f8a' },
      { kind: 'bank', x: 34.5, y: 7.4 },
      { kind: 'church', x: 8.5, y: 20.6 },
      { kind: 'tanks', x: 42.5, y: 20.5 },
      { kind: 'station', x: 34.5, y: 26.5 },
    ],
    ships: [],
    labels: [
      { x: 26, y: 13.6, text: { en: 'BAZAAR', ru: 'БАЗАР' } },
      { x: 17, y: 21.2, text: { en: 'POND', ru: 'ПРУД' } },
      { x: 34.5, y: 14, text: { en: 'TEA ROW', ru: 'ЧАЙНЫЙ РЯД' } },
      { x: 34.5, y: 20.5, text: { en: 'WORMWOOD FIELD', ru: 'ПОЛЫННОЕ ПОЛЕ' } },
      { x: 42.5, y: 14, text: { en: 'DUNES', ru: 'ДЮНЫ' } },
    ],
    seed: 57,
  },
  missions: [windows, signboard, change, guest, plan, baggage, customs, rolling],
};
