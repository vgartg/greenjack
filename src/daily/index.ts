import type { City } from '../cities/types';
import { today } from './days';
import { shiftOf } from './shift';

/** Days that can still be played. Only today's counts for the table. */
const SHOWN = 7;

let made: { day: number; city: City } | null = null;

/** The last days as if they were a city, the newest at the end. */
export function daily(day = today()): City {
  if (made?.day !== day) {
    const missions = Array.from({ length: SHOWN }, (_, i) => shiftOf(day - SHOWN + 1 + i));
    made = {
      day,
      city: {
        ...missions[SHOWN - 1].site!,
        id: 'daily',
        name: { en: 'Shift of the day', ru: 'Смена дня' },
        about: {
          en: 'Every day there is a new town, a new route and a new hole, the same for everybody. The clock starts when you open the shift and stops when the car arrives. Every hint costs five minutes.',
          ru: 'Каждый день новый город, новый маршрут и новая дыра, одни на всех. Часы пойдут, когда ты откроешь смену, и остановятся, когда машина доедет. Каждая подсказка стоит пять минут.',
        },
        missions,
      },
    };
  }
  return made.city;
}
