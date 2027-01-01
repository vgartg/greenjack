import type { Mission } from '../missions/types';
import { dayOf, weekIn } from './days';
import { shiftOf } from './shift';
import { weeklyOf } from './weekly';

/** A mission that was made for a date, by its id. */
export function datedMission(id: string): Mission | undefined {
  const day = dayOf(id);
  const week = weekIn(id);
  return day !== null ? shiftOf(day) : week !== null ? weeklyOf(week) : undefined;
}
