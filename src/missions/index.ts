import { dayShift } from './m0-day-shift';
import { cabinet } from './m1-cabinet';
import { neighbour } from './m2-neighbour';
import { promotion } from './m3-promotion';
import { login } from './m4-login';
import { badge } from './m5-badge';
import type { Mission } from './types';

export const missions: Mission[] = [
  dayShift,
  cabinet,
  neighbour,
  promotion,
  login,
  badge,
];
