import type { Level } from '../src/levels';

export const sample: Level = {
  title: 'Ночной хлеб',
  brief: 'Пекарь опаздывает, а город ещё спит. Довези тёплый хлеб до рынка.',
  town: 'veresk',
  light: 'night',
  route: ['W0', 'M-01', 'M-02', 'M-09', 'M-16', 'M-15', 'M-22', 'M-29', 'S0'],
  from: 'warehouse',
  to: 'market',
  hole: 'role',
  dice: 7,
  traffic: 11,
  patrols: [],
};
