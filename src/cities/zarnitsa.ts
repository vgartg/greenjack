import { CityMap } from '../city/map';
import { type Point, smooth } from '../city/shapes';
import { aliases } from '../missions/zarnitsa/n3-aliases';
import { digest } from '../missions/zarnitsa/n2-digest';
import { helper } from '../missions/zarnitsa/n1-helper';
import { parcel } from '../missions/zarnitsa/n6-parcel';
import { shelf } from '../missions/zarnitsa/n5-shelf';
import { tower } from '../missions/zarnitsa/n7-tower';
import { twice } from '../missions/zarnitsa/n4-twice';
import { towline } from '../missions/zarnitsa/n8-towline';
import type { City } from './types';

const LAKE: Point[] = [[25.4, 11.7], [27.6, 12.6], [28.4, 15.4], [28.1, 18.6], [26.9, 21], [24.6, 21.4], [22.9, 19.6], [22.6, 16.4], [23.3, 13.2]];

export const zarnitsa: City = {
  id: 'zarnitsa',
  name: { en: 'Zarnitsa', ru: 'Зарница' },
  about: {
    en: 'A science town around a lake, a few years ahead of the others. AI helpers, GraphQL, caches and build servers: the holes here are recent ones.',
    ru: 'Наукоград вокруг озера, на несколько лет впереди остальных. ИИ-помощники, GraphQL, кэши и серверы сборки: дыры здесь появились недавно.',
  },
  map: new CityMap({
    cols: [6, 14, 21, 30, 38, 45],
    rows: [4, 10, 17, 23, 29],
    mishaps: true,
    avenues: { W1: 2, W2: 2, N0: 3, N1: 2, N2: 2, N3: 2, N5: 3 },
    // The lake, and two quiet corners.
    missing: ['M-15:M-16', 'M-02:M-08', 'M-23:M-29'],
  }),
  look: {
    light: 'dusk',
    land: [96, 18, 58],
    areas: [
      { kind: 'water', shape: smooth(LAKE) },
      { kind: 'park', shape: smooth([[7.6, 11.6], [12.5, 11.5], [12.6, 15.5], [7.5, 15.6]]) },
      { kind: 'park', shape: smooth([[31.6, 24.6], [43.4, 24.5], [43.5, 27.5], [31.5, 27.6]]) },
      { kind: 'paved', shape: smooth([[39.5, 11.5], [43.6, 11.5], [43.6, 15.6], [39.5, 15.6]]) },
    ],
    style: 'slabs',
    zones: [
      { box: [0, 0, 20, 9], style: 'offices' },
      { box: [31, 0, 51, 9], style: 'offices' },
      { box: [0, 18, 20, 33], style: 'houses' },
      { box: [31, 11, 37, 22], style: 'old' },
    ],
    landmarks: [
      { kind: 'fountain', x: 41.5, y: 13.5 },
      { kind: 'tanks', x: 17.5, y: 13.4 },
      { kind: 'station', x: 34, y: 20 },
      { kind: 'theatre', x: 10, y: 20, paint: '#8f9bb0' },
      { kind: 'stadium', x: 37.5, y: 26 },
    ],
    ships: [],
    labels: [
      { x: 10.4, y: 13.6, text: { en: 'GARDENS', ru: 'БОТСАД' } },
      { x: 25.5, y: 7.2, text: { en: 'INSTITUTES', ru: 'ИНСТИТУТЫ' } },
      { x: 17.5, y: 26, text: { en: 'ACADEMY', ru: 'АКАДЕМИЯ' } },
      { x: 41.5, y: 20, text: { en: 'TECHNOPARK', ru: 'ТЕХНОПАРК' } },
    ],
    seed: 41,
  },
  missions: [helper, digest, aliases, twice, shelf, parcel, tower, towline],
};
