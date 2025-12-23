import { dayShift } from './m0-day-shift';
import { cabinet } from './m1-cabinet';
import { neighbour } from './m2-neighbour';
import { promotion } from './m3-promotion';
import type { Mission } from './types';

export const missions: Mission[] = [
  dayShift,
  cabinet,
  neighbour,
  promotion,
];
