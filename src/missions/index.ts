import { dayShift } from './m0-day-shift';
import { cabinet } from './m1-cabinet';
import { neighbour } from './m2-neighbour';
import { promotion } from './m3-promotion';
import { login } from './m4-login';
import { badge } from './m5-badge';
import { ambulance } from './m6-ambulance';
import { camera } from './m7-camera';
import { night } from './m8-night';
import type { Mission } from './types';

export const missions: Mission[] = [
  dayShift,
  cabinet,
  neighbour,
  promotion,
  login,
  badge,
  ambulance,
  camera,
  night,
];
