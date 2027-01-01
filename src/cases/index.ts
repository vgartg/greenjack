import { veresk } from '../cities/veresk';
import type { City } from '../cities/types';
import { clocks } from './c4-clocks';
import { forged } from './c6-forged';
import { loud } from './c1-loud';
import { sprayed } from './c2-spray';
import { surname } from './c3-surname';
import { twins } from './c5-twins';
import { nightOf } from './people';

/** The other side of the board: the night after, and you work for the city. */
export const watch: City = {
  ...nightOf(veresk),
  id: 'watch',
  name: { en: 'The other side', ru: 'Обратная сторона' },
  about: {
    en: 'The city has hired you. The orange car has already got through, and all that is left is logs. Find out how it was done, close the hole, and let the attacker come back to try it.',
    ru: 'Теперь город нанял тебя. Оранжевая машина уже проехала, остались только журналы. Выясни, как это сделали, закрой дыру и дай взломщику прийти ещё раз, чтобы проверить.',
  },
  after: 'veresk',
  missions: [loud, sprayed, surname, clocks, twins, forged],
};
